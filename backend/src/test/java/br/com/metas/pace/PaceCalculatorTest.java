package br.com.metas.pace;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PaceCalculatorTest {

    private static final LocalDate START = LocalDate.of(2027, 1, 1);
    private static final LocalDate DEADLINE = LocalDate.of(2027, 12, 31);
    private static final LocalDate TODAY = LocalDate.of(2027, 6, 15);
    private static final MeasurePlan BENCH_PRESS = plan("30", "40");

    /** Mesmos exemplos da seção 3 do documento do projeto. */
    @ParameterizedTest
    @CsvSource({
        "30, 40, 33,   34.5, 36.6, 1.1,  -8,  BEHIND",
        "30, 40, 34,   34.5, 38.8, 0.9,  -3,  BEHIND",
        "30, 40, 34.5, 34.5, 39.9, 0.8,  0,   ON_PACE",
        "30, 40, 36,   34.5, 43.2, 0.6,  8,   AHEAD",
        "60, 80, 64,   69.1, 68.8, 2.4,  -13, BEHIND",
        "50, 80, 64,   63.6, 80.9, 2.4,  1,   ON_PACE",
        "55, 80, 68,   66.3, 83.7, 1.8,  3,   AHEAD",
        "90, 80, 86,   85.5, 81.2, -0.9, -3,  BEHIND"
    })
    void matchesSpecTable(BigDecimal start, BigDecimal target, BigDecimal current, double expected,
            double projection, double perMonth, long weeks, Situation situation) {
        List<Reading> readings = List.of(
                new Reading(LocalDate.of(2027, 1, 11), start),
                new Reading(LocalDate.of(2027, 6, 12), current));

        Pace pace = PaceCalculator.calculate(new MeasurePlan(START, DEADLINE, start, target), readings, TODAY);

        assertThat(pace.current()).isEqualByComparingTo(current);
        assertThat(oneDecimal(pace.expected())).isEqualTo(expected);
        assertThat(oneDecimal(pace.projection())).isEqualTo(projection);
        assertThat(oneDecimal(pace.perMonth())).isEqualTo(perMonth);
        assertThat(Math.round(pace.weeksDifference())).isEqualTo(weeks);
        assertThat(pace.situation()).isEqualTo(situation);
    }

    @Test
    void differenceIsPositiveWhenAheadEvenInDescendingGoals() {
        Pace behind = PaceCalculator.calculate(plan("90", "80"), List.of(on(6, 12, "86")), TODAY);
        Pace ahead = PaceCalculator.calculate(plan("90", "80"), List.of(on(6, 12, "84")), TODAY);

        assertThat(oneDecimal(behind.difference())).isEqualTo(-0.5);
        assertThat(oneDecimal(ahead.difference())).isEqualTo(1.5);
    }

    @Test
    void noEntriesUsesStartValue() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(), TODAY);

        assertThat(pace.current()).isEqualByComparingTo("30");
        assertThat(pace.progress()).isZero();
    }

    @Test
    void firstDay() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(), START);

        assertThat(pace.elapsed()).isZero();
        assertThat(pace.situation()).isEqualTo(Situation.ON_PACE);
        assertThat(pace.projection()).isNull();
    }

    @Test
    void beforeStart() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(), LocalDate.of(2026, 12, 18));

        assertThat(pace.situation()).isEqualTo(Situation.NOT_STARTED);
        assertThat(pace.perMonth()).isNull();
        assertThat(pace.notice()).isEqualTo(Notice.NONE);
    }

    @Test
    void afterDeadline() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 1, "35"), on(12, 20, "36")),
                LocalDate.of(2028, 1, 1));

        assertThat(pace.situation()).isEqualTo(Situation.ENDED);
        assertThat(pace.best()).isEqualByComparingTo("36");
        assertThat(pace.perMonth()).isNull();
        assertThat(pace.projection()).isNull();
        assertThat(pace.notice()).isEqualTo(Notice.NONE);
    }

    @Test
    void oneBadDayKeepsRecentBest() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 12, "33"), on(6, 15, "30")), TODAY);

        assertThat(pace.current()).isEqualByComparingTo("33");
        assertThat(pace.notice()).isEqualTo(Notice.NONE);
    }

    @Test
    void oldEntriesFallBackToLatest() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(4, 14, "35"), on(5, 15, "32")), TODAY);

        assertThat(pace.current()).isEqualByComparingTo("32");
    }

    @Test
    void reachedStaysReached() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 1, "40"), on(6, 15, "35")), TODAY);

        assertThat(pace.situation()).isEqualTo(Situation.REACHED);
        assertThat(pace.reachedOn()).isEqualTo(LocalDate.of(2027, 6, 1));
        assertThat(pace.best()).isEqualByComparingTo("40");
        assertThat(pace.notice()).isEqualTo(Notice.NONE);
    }

    @Test
    void descendingGoalPicksLowest() {
        Pace pace = PaceCalculator.calculate(plan("90", "80"), List.of(on(6, 10, "86"), on(6, 14, "88")), TODAY);

        assertThat(pace.current()).isEqualByComparingTo("86");
        assertThat(pace.reachedOn()).isNull();
    }

    @Test
    void projectionNeedsTimeAndEntries() {
        Pace tooEarly = PaceCalculator.calculate(BENCH_PRESS, List.of(on(1, 5, "30.5"), on(1, 12, "31")),
                LocalDate.of(2027, 1, 20));
        Pace tooFewEntries = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 12, "33")), TODAY);

        assertThat(tooEarly.projection()).isNull();
        assertThat(tooFewEntries.projection()).isNull();
    }

    @Test
    void perMonthHiddenNearDeadline() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(12, 1, "38")), LocalDate.of(2027, 12, 5));

        assertThat(pace.perMonth()).isNull();
    }

    @Test
    void equivalentDateInApril() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 12, "33")), TODAY);

        assertThat(pace.equivalentDate()).isEqualTo(LocalDate.of(2027, 4, 20));
    }

    @Test
    void absurdValuesKeepEquivalentDateInsideTheGoal() {
        Pace tooHigh = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 12, "9999999999")), TODAY);
        Pace tooLow = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 12, "-9999999999")), TODAY);

        assertThat(tooHigh.equivalentDate()).isEqualTo(DEADLINE);
        assertThat(tooLow.equivalentDate()).isEqualTo(START);
    }

    /** A coluna do ano mostra o que foi alcançado, mesmo que os últimos registros sejam piores. */
    @Test
    void reachedGoalKeepsTheFullYear() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 1, "40"), on(7, 10, "35")),
                LocalDate.of(2027, 7, 15));

        assertThat(pace.current()).isEqualByComparingTo("35");
        assertThat(pace.equivalentDate()).isEqualTo(DEADLINE);
    }

    @Test
    void endedGoalStopsAtItsBest() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(6, 1, "36"), on(12, 20, "33")),
                LocalDate.of(2028, 1, 15));

        assertThat(pace.current()).isEqualByComparingTo("33");
        assertThat(pace.equivalentDate()).isEqualTo(LocalDate.of(2027, 8, 7));
    }

    @Test
    void noticesMissingEntries() {
        List<Reading> readings = List.of(on(5, 15, "33"));

        Pace after29Days = PaceCalculator.calculate(BENCH_PRESS, readings, LocalDate.of(2027, 6, 13));
        Pace after30Days = PaceCalculator.calculate(BENCH_PRESS, readings, LocalDate.of(2027, 6, 14));

        assertThat(after29Days.notice()).isEqualTo(Notice.NONE);
        assertThat(after30Days.notice()).isEqualTo(Notice.NO_ENTRIES);
        assertThat(after30Days.noticeSince()).isEqualTo(LocalDate.of(2027, 5, 15));
    }

    @Test
    void noticesLastingDrop() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS,
                List.of(on(5, 10, "33"), on(5, 25, "31"), on(6, 1, "31"), on(6, 12, "32")), TODAY);

        assertThat(pace.notice()).isEqualTo(Notice.LASTING_DROP);
        assertThat(pace.noticeSince()).isEqualTo(LocalDate.of(2027, 5, 25));
        assertThat(pace.best()).isEqualByComparingTo("33");
    }

    @Test
    void twoLowEntriesAreNotADrop() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS,
                List.of(on(5, 10, "33"), on(5, 25, "31"), on(6, 12, "32")), TODAY);

        assertThat(pace.notice()).isEqualTo(Notice.NONE);
    }

    @Test
    void noticesStall() {
        Pace pace = PaceCalculator.calculate(plan("60", "80"),
                List.of(on(2, 1, "62"), on(4, 14, "64"), on(6, 12, "64")), TODAY);

        assertThat(pace.notice()).isEqualTo(Notice.STALLED);
        assertThat(pace.noticeSince()).isEqualTo(LocalDate.of(2027, 4, 14));
    }

    @Test
    void acceptsReadingsInAnyOrder() {
        Pace pace = PaceCalculator.calculate(BENCH_PRESS, List.of(on(5, 15, "32"), on(4, 14, "35")), TODAY);

        assertThat(pace.current()).isEqualByComparingTo("32");
    }

    private static MeasurePlan plan(String start, String target) {
        return new MeasurePlan(START, DEADLINE, new BigDecimal(start), new BigDecimal(target));
    }

    private static Reading on(int month, int day, String value) {
        return new Reading(LocalDate.of(2027, month, day), new BigDecimal(value));
    }

    private static double oneDecimal(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }
}
