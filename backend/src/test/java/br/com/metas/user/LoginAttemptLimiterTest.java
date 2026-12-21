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
    void blocksAfterFiveAttempts() {
        attempt(5);

        assertThat(limiter.allowAttempt(EMAIL)).isFalse();
        assertThat(limiter.allowAttempt("bia@exemplo.com")).isTrue();
    }

    @Test
    void insistingDoesNotExtendTheBlock() {
        attempt(5);

        clock.advance(Duration.ofMinutes(14));
        assertThat(limiter.allowAttempt(EMAIL)).isFalse();
        assertThat(limiter.allowAttempt(EMAIL)).isFalse();

        clock.advance(Duration.ofMinutes(1));
        assertThat(limiter.allowAttempt(EMAIL)).isTrue();
    }

    @Test
    void startsCountingAgainAfterBlockExpires() {
        attempt(5);
        clock.advance(Duration.ofMinutes(15));

        attempt(5);

        assertThat(limiter.allowAttempt(EMAIL)).isFalse();
    }

    @Test
    void clearingStartsOver() {
        attempt(5);
        limiter.clear(EMAIL);

        attempt(5);

        assertThat(limiter.allowAttempt(EMAIL)).isFalse();
    }

    @Test
    void refundGivesBackOnlyOneAttempt() {
        attempt(4);
        limiter.refund(EMAIL);

        attempt(2);

        assertThat(limiter.allowAttempt(EMAIL)).isFalse();
    }

    @Test
    void refundWithoutAttemptsChangesNothing() {
        limiter.refund(EMAIL);

        attempt(5);

        assertThat(limiter.allowAttempt(EMAIL)).isFalse();
    }

    private void attempt(int times) {
        for (int i = 0; i < times; i++) {
            assertThat(limiter.allowAttempt(EMAIL)).isTrue();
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
