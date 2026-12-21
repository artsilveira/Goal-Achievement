package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.metas.goal.GoalDtos.EditedGoal;
import br.com.metas.goal.GoalDtos.NewGoal;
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
}
