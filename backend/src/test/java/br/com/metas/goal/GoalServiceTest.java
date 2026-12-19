package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class GoalServiceTest {

    @ParameterizedTest
    @CsvSource({
        // No meio do ano, vale 1º de janeiro; no começo, valem os 90 dias.
        "2027-06-15, 2027-01-01",
        "2027-03-31, 2026-12-31",
        "2028-01-01, 2027-10-03"
    })
    void showsGoalsOfThisYearAndOfTheLast90Days(LocalDate today, LocalDate oldest) {
        assertThat(GoalService.oldestVisibleDeadline(today)).isEqualTo(oldest);
    }
}
