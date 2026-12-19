package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

class DeleteApiTest extends GoalApiTestBase {

    private static final String TODAY = "2027-06-15";

    @Autowired
    JdbcTemplate jdbc;

    private String ana;
    private long goalId;
    private long measureId;

    @BeforeEach
    void benchPressAt33() throws Exception {
        ana = newUser();
        String created = createGoal(ana, BENCH_PRESS);
        goalId = read(created, "$.id");
        measureId = read(created, "$.measures[0].id");
        register("2027-06-12", "33").andExpect(status().isOk());
    }

    @Test
    void deletesAGoalWithItsHistory() throws Exception {
        String dev = createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", "Curso", "Docker"));
        long devId = read(dev, "$.id");

        deleteGoal(ana, goalId).andExpect(status().isNoContent());

        getGoal(ana, goalId).andExpect(status().isNotFound());
        getGoal(ana, devId).andExpect(status().isOk()).andExpect(jsonPath("$.steps", hasSize(2)));
        assertThat(count("measure where goal_id = " + goalId)).isZero();
        assertThat(count("entry where measure_id = " + measureId)).isZero();

        deleteGoal(ana, devId).andExpect(status().isNoContent());
        assertThat(count("step where goal_id = " + devId)).isZero();
    }

    @Test
    void deletingAgainIsFine() throws Exception {
        deleteGoal(ana, goalId).andExpect(status().isNoContent());
        deleteGoal(ana, goalId).andExpect(status().isNoContent());
    }

    @Test
    void cannotDeleteOtherPeoplesGoals() throws Exception {
        deleteGoal(newUser(), goalId).andExpect(status().isNoContent());

        getGoal(ana, goalId).andExpect(status().isOk());
    }

    @Test
    void deletesAnEntry() throws Exception {
        register(TODAY, "34");

        deleteEntry(ana, TODAY)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.measures[0].pace.current").value(33))
                .andExpect(jsonPath("$.measures[0].entries[*].date", contains("2027-06-12")));
    }

    @Test
    void deletingTheLastEntryGoesBackToTheStart() throws Exception {
        deleteEntry(ana, "2027-06-12")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.measures[0].pace.current").value(30))
                .andExpect(jsonPath("$.measures[0].entries", empty()));
    }

    @Test
    void deletingAnEntryAgainIsFine() throws Exception {
        deleteEntry(ana, "2027-06-12").andExpect(status().isOk());
        deleteEntry(ana, "2027-06-12").andExpect(status().isOk());
    }

    @Test
    void deletingTheBestEntryUndoesTheGoal() throws Exception {
        register(TODAY, "40").andExpect(jsonPath("$.goal.situation").value("REACHED"));

        deleteEntry(ana, TODAY).andExpect(jsonPath("$.situation").value("BEHIND"));
    }

    @Test
    void cannotDeleteOtherPeoplesEntries() throws Exception {
        deleteEntry(newUser(), "2027-06-12")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Medida não encontrada."));

        getGoal(ana, goalId).andExpect(jsonPath("$.measures[0].entries", hasSize(1)));
    }

    private long count(String tableAndFilter) {
        return jdbc.queryForObject("select count(*) from " + tableAndFilter, Long.class);
    }

    private ResultActions register(String date, String value) throws Exception {
        return mvc.perform(put("/api/measures/{id}/entries/{date}", measureId, date).with(user(ana)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"value\": " + value + "}"));
    }

    private ResultActions deleteGoal(String email, long id) throws Exception {
        return mvc.perform(delete("/api/goals/{id}", id).with(user(email)).with(csrf()));
    }

    private ResultActions deleteEntry(String email, String date) throws Exception {
        return mvc.perform(delete("/api/measures/{id}/entries/{date}", measureId, date).with(user(email)).with(csrf()));
    }
}
