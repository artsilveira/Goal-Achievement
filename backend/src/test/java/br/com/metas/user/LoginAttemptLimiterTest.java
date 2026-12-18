package br.com.metas.user;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class LoginAttemptLimiterTest {

    private static final String EMAIL = "ana@exemplo.com";

    private final AdjustableClock clock = new AdjustableClock();
    private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(clock);

    @Test
    void blocksOnlyAfterFiveFailures() {
        fail(4);
        assertThat(limiter.isBlocked(EMAIL)).isFalse();

        fail(1);
        assertThat(limiter.isBlocked(EMAIL)).isTrue();
        assertThat(limiter.isBlocked("bia@exemplo.com")).isFalse();
    }

    @Test
    void unblocksAfterFifteenMinutes() {
        fail(5);

        clock.advance(Duration.ofMinutes(14));
        assertThat(limiter.isBlocked(EMAIL)).isTrue();

        clock.advance(Duration.ofMinutes(1));
        assertThat(limiter.isBlocked(EMAIL)).isFalse();
    }

    @Test
    void startsCountingAgainAfterBlockExpires() {
        fail(5);
        clock.advance(Duration.ofMinutes(15));

        fail(1);

        assertThat(limiter.isBlocked(EMAIL)).isFalse();
    }

    @Test
    void successClearsFailures() {
        fail(4);
        limiter.recordSuccess(EMAIL);

        fail(1);

        assertThat(limiter.isBlocked(EMAIL)).isFalse();
    }

    private void fail(int times) {
        for (int i = 0; i < times; i++) {
            limiter.recordFailure(EMAIL);
        }
    }

    private static class AdjustableClock extends Clock {
        private Instant now = Instant.parse("2027-06-15T12:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            throw new UnsupportedOperationException();
        }
    }
}
