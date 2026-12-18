package br.com.metas.user;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Bloqueia o login de um email por 15 minutos depois de 5 senhas erradas seguidas. */
@Component
public class LoginAttemptLimiter {

    private static final int MAX_FAILURES = 5;
    private static final Duration WINDOW = Duration.ofMinutes(15);

    private final Map<String, Failures> failuresByEmail = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    public boolean isBlocked(String email) {
        Failures failures = failuresByEmail.get(email);
        return failures != null && failures.count() >= MAX_FAILURES && !hasExpired(failures);
    }

    public void recordFailure(String email) {
        failuresByEmail.values().removeIf(this::hasExpired);
        failuresByEmail.merge(email, new Failures(1, clock.instant()),
                (previous, latest) -> new Failures(previous.count() + 1, latest.last()));
    }

    public void recordSuccess(String email) {
        failuresByEmail.remove(email);
    }

    private boolean hasExpired(Failures failures) {
        return !clock.instant().isBefore(failures.last().plus(WINDOW));
    }

    private record Failures(int count, Instant last) {}
}
