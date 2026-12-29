package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.metas.goal.GoalDtos.EditedGoal;
import br.com.metas.goal.GoalDtos.EditedStep;
import br.com.metas.goal.GoalDtos.EntryRequest;
import br.com.metas.goal.GoalDtos.NewGoal;
import br.com.metas.goal.GoalDtos.NewMeasure;
import java.util.Collections;
import org.junit.jupiter.api.Test;

class GoalDtosTest {

    @Test
    void keepsOnlyOneItemOverTheLimitToValidate() {
        NewGoal newGoal = new NewGoal("Dev", null, null,
                Collections.nCopies(10_000, null), Collections.nCopies(10_000, ""));
        EditedGoal edited = new EditedGoal("Dev", null,
                Collections.nCopies(10_000, null), Collections.nCopies(10_000, null), null);

        assertThat(newGoal.measures()).hasSize(6);
        assertThat(newGoal.steps()).hasSize(51);
        assertThat(edited.measures()).hasSize(6);
        assertThat(edited.steps()).hasSize(51);
    }

    /** O PostgreSQL recusa o caractere nulo, e o pedido terminaria em erro 500. */
    @Test
    void removesNullCharacters() {
        assertThat(new EditedStep(1L, "Su\0pino").name()).isEqualTo("Supino");
        assertThat(new NewMeasure("Carga", "k\0g", null, null).unit()).isEqualTo("kg");
        assertThat(new EntryRequest(null, "\0").note()).isNull();
    }
}
