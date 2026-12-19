package br.com.metas.pace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class StepsPaceCalculatorTest {

    private static final LocalDate START = LocalDate.of(2027, 1, 1);
    private static final LocalDate DEADLINE = LocalDate.of(2027, 12, 31);
    private static final int DURATION = 364;

    @ParameterizedTest
    @CsvSource({
        "2027-06-15, 6,  12, AHEAD,       5,  2027-08-01, 2027-07-02",
        "2027-06-15, 5,  12, ON_PACE,     5,  2027-07-02, 2027-06-15",
        "2027-06-15, 3,  12, BEHIND,      5,  2027-05-02, 2027-05-02",
        "2027-07-02, 5,  12, ON_PACE,     5,  2027-07-02, 2027-07-02",
        "2027-07-03, 5,  12, BEHIND,      6,  2027-07-02, 2027-07-02",
        "2027-01-01, 0,  12, ON_PACE,     0,  2027-01-31, 2027-01-01",
        "2027-12-31, 0,  1,  ON_PACE,     0,  2027-12-31, 2027-12-31",
        "2026-12-31, 0,  12, NOT_STARTED, 0,  ,           2027-01-01",
        "2028-01-01, 9,  12, ENDED,       12, ,           2027-10-01",
        "2027-06-15, 12, 12, REACHED,     5,  ,           2027-12-31"
    })
    void comparesWithTheDueDateOfTheNextStep(LocalDate today, int completed, int total, Situation situation,
            int expected, LocalDate nextStepDue, LocalDate equivalentDate) {
        StepsPace pace = calculate(total, completed, today);

        assertThat(pace.situation()).isEqualTo(situation);
        assertThat(pace.completed()).isEqualTo(completed);
        assertThat(pace.total()).isEqualTo(total);
        assertThat(pace.expected()).isEqualTo(expected);
        assertThat(pace.nextStepDue()).isEqualTo(nextStepDue);
        assertThat(pace.equivalentDate()).isEqualTo(equivalentDate);
    }

    @ParameterizedTest
    @CsvSource({"2027-06-15, 6, 2.43", "2027-06-15, 5, 0", "2027-06-15, 3, -6.29", "2027-07-03, 5, -0.14"})
    void measuresTheDistanceInWeeks(LocalDate today, int completed, double weeks) {
        assertThat(calculate(12, completed, today).weeksDifference()).isCloseTo(weeks, within(0.005));
    }

    @Test
    void reachedOnIsTheLastCompletion() {
        List<LocalDate> outOfOrder = List.of(
                LocalDate.of(2027, 5, 10), LocalDate.of(2028, 1, 5), LocalDate.of(2027, 3, 1));

        StepsPace pace = StepsPaceCalculator.calculate(START, DEADLINE, 3, outOfOrder, LocalDate.of(2028, 1, 10));

        assertThat(pace.situation()).isEqualTo(Situation.REACHED);
        assertThat(pace.reachedOn()).isEqualTo("2028-01-05");
        assertThat(calculate(12, 11, LocalDate.of(2027, 6, 15)).reachedOn()).isNull();
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 4, 12, 50})
    void finishingEachStepOnTimeIsNeverBehind(int total) {
        for (int day = 0; day <= DURATION; day++) {
            int completed = 0;
            while (completed < total && Math.round((completed + 1.0) / total * DURATION) <= day) {
                completed++;
            }
            assertThat(calculate(total, completed, START.plusDays(day)).situation())
                    .as("dia %d, %d etapas feitas", day, completed)
                    .isNotEqualTo(Situation.BEHIND);
        }
    }

    private static StepsPace calculate(int total, int completed, LocalDate today) {
        return StepsPaceCalculator.calculate(START, DEADLINE, total, Collections.nCopies(completed, START), today);
    }
}
