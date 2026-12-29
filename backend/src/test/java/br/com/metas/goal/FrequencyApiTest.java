package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

class FrequencyApiTest extends GoalApiTestBase {

    private static final String TODAY = "2027-06-15";
    private static final String YESTERDAY = "2027-06-14";

    @Autowired
    JdbcTemplate jdbc;

    private String ana;
    private String reading;
    private long readingId;

    @BeforeEach
    void createReading() throws Exception {
        ana = newUser();
        reading = createGoal(ana, stepGoal("Leitura", "2027-01-01", "2027-12-31", "Livro 1", "Livro 2"));
        readingId = read(reading, "$.id");
    }

    @Test
    void marksADayOnlyOnce() throws Exception {
        mark(ana, readingId, TODAY).andExpect(status().isNoContent());
        mark(ana, readingId, YESTERDAY).andExpect(status().isNoContent());
        mark(ana, readingId, TODAY).andExpect(status().isNoContent());

        frequency(ana)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(readingId))
                .andExpect(jsonPath("$[0].name").value("Leitura"))
                .andExpect(jsonPath("$[0].startDate").value("2027-01-01"))
                .andExpect(jsonPath("$[0].today").value(TODAY))
                .andExpect(jsonPath("$[0].markedDays", contains(YESTERDAY, TODAY)))
                .andExpect(jsonPath("$[0].registeredDays", empty()));
    }

    @Test
    void unmarkingAgainIsFine() throws Exception {
        mark(ana, readingId, YESTERDAY);
        mark(ana, readingId, TODAY);

        unmark(ana, readingId, TODAY).andExpect(status().isNoContent());
        unmark(ana, readingId, TODAY).andExpect(status().isNoContent());

        frequency(ana).andExpect(jsonPath("$[0].markedDays", contains(YESTERDAY)));
    }

    @Test
    void completedStepsCountAsRegisteredDays() throws Exception {
        mvc.perform(put("/api/steps/{id}/completion", read(reading, "$.steps[1].id")).with(user(ana)).with(csrf()));

        frequency(ana)
                .andExpect(jsonPath("$[0].registeredDays", contains(TODAY)))
                .andExpect(jsonPath("$[0].markedDays", empty()));
    }

    @Test
    void entriesOfAllMeasuresCountOncePerDay() throws Exception {
        String english = createGoal(ana, goal("Inglês", "2027-01-01", "2027-12-31",
                measure("Gramática", 60, 80), measure("Vocabulário", 50, 80)));
        register(read(english, "$.measures[0].id"), TODAY);
        register(read(english, "$.measures[1].id"), TODAY);
        register(read(english, "$.measures[1].id"), "2027-06-01");

        frequency(ana)
                .andExpect(jsonPath("$[*].name", contains("Leitura", "Inglês")))
                .andExpect(jsonPath("$[0].registeredDays", empty()))
                .andExpect(jsonPath("$[1].registeredDays", contains("2027-06-01", TODAY)));
    }

    @Test
    void showsOnlyGoalsInProgress() throws Exception {
        createGoal(ana, stepGoal("Encerrada", "2027-01-01", "2027-06-14", "Etapa"));
        createGoal(ana, stepGoal("Último dia", "2027-01-01", TODAY, "Etapa"));
        createGoal(ana, stepGoal("Primeiro dia", TODAY, "2027-12-31", "Etapa"));
        createGoal(ana, stepGoal("Futura", "2027-06-16", "2027-12-31", "Etapa"));

        frequency(ana).andExpect(jsonPath("$[*].name", contains("Leitura", "Último dia", "Primeiro dia")));
    }

    @Test
    void rejectsDaysOutsideTheGoal() throws Exception {
        mark(ana, readingId, "2027-06-16")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A data não pode ser no futuro."));
        mark(ana, readingId, "2026-12-31")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A data não pode ser antes do início da meta."));

        frequency(ana).andExpect(jsonPath("$[0].markedDays", empty()));
    }

    @Test
    void cannotSeeOrTouchOtherPeoplesDays() throws Exception {
        String bia = newUser();
        mark(ana, readingId, YESTERDAY);

        mark(bia, readingId, TODAY)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Meta não encontrada."));
        unmark(bia, readingId, YESTERDAY).andExpect(status().isNotFound());

        frequency(bia).andExpect(jsonPath("$", empty()));
        frequency(ana).andExpect(jsonPath("$[0].markedDays", contains(YESTERDAY)));
    }

    @Test
    void deletingTheGoalDeletesItsDays() throws Exception {
        mark(ana, readingId, TODAY);

        mvc.perform(delete("/api/goals/{id}", readingId).with(user(ana)).with(csrf()))
                .andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("select count(*) from marked_day where goal_id = ?", Long.class, readingId))
                .isZero();
    }

    private ResultActions frequency(String email) throws Exception {
        return mvc.perform(get("/api/frequency").with(user(email)));
    }

    private ResultActions mark(String email, long goalId, String date) throws Exception {
        return mvc.perform(put("/api/goals/{id}/marked-days/{date}", goalId, date).with(user(email)).with(csrf()));
    }

    private ResultActions unmark(String email, long goalId, String date) throws Exception {
        return mvc.perform(delete("/api/goals/{id}/marked-days/{date}", goalId, date).with(user(email)).with(csrf()));
    }

    private void register(long measureId, String date) throws Exception {
        mvc.perform(put("/api/measures/{id}/entries/{date}", measureId, date).with(user(ana)).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"value\": 70}"))
                .andExpect(status().isOk());
    }
}
