package br.com.metas.goal;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

class StepApiTest extends GoalApiTestBase {

    private static final String TODAY = "2027-06-15";

    @Autowired
    JdbcTemplate jdbc;

    private String ana;
    private String dev;

    @BeforeEach
    void createDev() throws Exception {
        ana = newUser();
        String[] steps = IntStream.rangeClosed(1, 12).mapToObj(i -> "Etapa " + i).toArray(String[]::new);
        dev = createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", steps));
    }

    @Test
    void completesAStepToday() throws Exception {
        complete(ana, stepId(dev, 0))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Dev"))
                .andExpect(jsonPath("$.steps[0].completedOn").value(TODAY))
                .andExpect(jsonPath("$.stepsPace.completed").value(1));

        getGoal(ana, read(dev, "$.id")).andExpect(jsonPath("$.steps[0].completedOn").value(TODAY));
    }

    @Test
    void anyStepCanBeCompleted() throws Exception {
        complete(ana, stepId(dev, 4))
                .andExpect(jsonPath("$.steps[4].completedOn").value(TODAY))
                .andExpect(jsonPath("$.steps[0].completedOn").value(nullValue()))
                .andExpect(jsonPath("$.stepsPace.completed").value(1));
    }

    @Test
    void completingAgainKeepsTheFirstDate() throws Exception {
        jdbc.update("update step set completed_on = date '2027-06-10' where id = ?", stepId(dev, 0));

        complete(ana, stepId(dev, 0))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.steps[0].completedOn").value("2027-06-10"));
    }

    @Test
    void reopensAStep() throws Exception {
        complete(ana, stepId(dev, 0));

        for (int i = 0; i < 2; i++) {
            reopen(ana, stepId(dev, 0))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.steps[0].completedOn").value(nullValue()))
                    .andExpect(jsonPath("$.stepsPace.completed").value(0));
        }
    }

    @Test
    void completingTheLastStepReachesTheGoal() throws Exception {
        String goal = createGoal(ana, stepGoal("Casa", "2027-01-01", "2027-12-31", "Orçamento", "Pintura"));
        complete(ana, stepId(goal, 0));

        complete(ana, stepId(goal, 1))
                .andExpect(jsonPath("$.situation").value("REACHED"))
                .andExpect(jsonPath("$.stepsPace.reachedOn").value(TODAY));

        reopen(ana, stepId(goal, 0))
                .andExpect(jsonPath("$.situation").value("ON_PACE"))
                .andExpect(jsonPath("$.stepsPace.reachedOn").value(nullValue()));
    }

    @Test
    void rejectsBeforeTheStart() throws Exception {
        String upcoming = createGoal(ana, stepGoal("Casa", "2027-07-01", "2027-12-31", "Orçamento"));

        complete(ana, stepId(upcoming, 0))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A meta ainda não começou."));
    }

    @Test
    void acceptsAfterTheDeadline() throws Exception {
        String ended = createGoal(ana, stepGoal("Casa", "2027-01-01", "2027-05-31", "Orçamento", "Pintura"));

        complete(ana, stepId(ended, 0))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.steps[0].completedOn").value(TODAY));
    }

    @Test
    void cannotTouchOtherPeoplesSteps() throws Exception {
        String bia = newUser();
        complete(ana, stepId(dev, 0));

        complete(bia, stepId(dev, 1))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Etapa não encontrada."));
        reopen(bia, stepId(dev, 0)).andExpect(status().isNotFound());

        getGoal(ana, read(dev, "$.id"))
                .andExpect(jsonPath("$.steps[0].completedOn").value(TODAY))
                .andExpect(jsonPath("$.steps[1].completedOn").value(nullValue()));
    }

    private static long stepId(String goal, int index) {
        return read(goal, "$.steps[" + index + "].id");
    }

    private ResultActions complete(String email, long stepId) throws Exception {
        return mvc.perform(put("/api/steps/{id}/completion", stepId).with(user(email)).with(csrf()));
    }

    private ResultActions reopen(String email, long stepId) throws Exception {
        return mvc.perform(delete("/api/steps/{id}/completion", stepId).with(user(email)).with(csrf()));
    }
}
