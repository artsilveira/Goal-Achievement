package br.com.metas.user;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Bloqueia o login de um email por 15 minutos depois de 5 tentativas seguidas sem acertar a senha. */
@Component
public class LoginAttemptLimiter {

    private static final int MAX_ATTEMPTS = 5;
    private static final Duration WINDOW = Duration.ofMinutes(15);

    private final Map<String, Attempts> attemptsByEmail = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    /**
     * Conta a tentativa e diz se ela pode seguir. Conta antes de conferir a senha, e de uma vez só (merge),
     * para que várias tentativas ao mesmo tempo não passem todas pelo limite.
     */
    public boolean allowAttempt(String email) {
        attemptsByEmail.values().removeIf(this::hasExpired);
        Attempts attempts = attemptsByEmail.merge(email, new Attempts(1, clock.instant()),
                (previous, latest) -> previous.count() < MAX_ATTEMPTS
                        ? new Attempts(previous.count() + 1, latest.last())
                        : new Attempts(MAX_ATTEMPTS + 1, previous.last()));
        return attempts.count() <= MAX_ATTEMPTS;
    }

    /** Devolve uma tentativa que não chegou a conferir a senha, como quando o banco está fora do ar. */
    public void refund(String email) {
        attemptsByEmail.computeIfPresent(email, (key, attempts) ->
                attempts.count() > 1 ? new Attempts(attempts.count() - 1, attempts.last()) : null);
    }

    public void clear(String email) {
        attemptsByEmail.remove(email);
    }

    private boolean hasExpired(Attempts attempts) {
        return !clock.instant().isBefore(attempts.last().plus(WINDOW));
    }

    /** A data é a da última tentativa permitida: insistir durante o bloqueio não o prolonga. */
    private record Attempts(int count, Instant last) {}
}
