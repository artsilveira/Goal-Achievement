package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

class EntryApiTest extends GoalApiTestBase {

    private static final String TODAY = "2027-06-15";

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
    void registersTodayLateAtNight() throws Exception {
        register(TODAY, "34")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.change.kind").value("IMPROVED"))
                .andExpect(jsonPath("$.change.amount").value(1))
                .andExpect(jsonPath("$.change.previousSituation").value("BEHIND"))
                .andExpect(jsonPath("$.goal.measures[0].pace.current").value(34))
                .andExpect(jsonPath("$.goal.measures[0].entries[*].date", contains("2027-06-12", TODAY)));
    }

    @Test
    void rejectsFutureDate() throws Exception {
        register("2027-06-16", "34")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A data não pode ser no futuro."));
    }

    @Test
    void rejectsDateBeforeStart() throws Exception {
        register("2026-12-31", "34")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A data não pode ser antes do início da meta."));
    }

    @Test
    void worseDayKeepsCurrent() throws Exception {
        register(TODAY, "30")
                .andExpect(jsonPath("$.change.kind").value("WORSE"))
                .andExpect(jsonPath("$.change.amount").value(3))
                .andExpect(jsonPath("$.change.previousCurrent").value(33))
                .andExpect(jsonPath("$.goal.measures[0].pace.current").value(33));
    }

    @Test
    void lowerIsBetterInDescendingGoals() throws Exception {
        String created = createGoal(ana, goal("Peso", "2027-01-01", "2027-12-31", measure("Peso", 90, 80)));
        long weight = read(created, "$.measures[0].id");
        putEntry(ana, weight, "2027-06-12", "87", null).andExpect(status().isOk());

        putEntry(ana, weight, TODAY, "86", null)
                .andExpect(jsonPath("$.change.kind").value("IMPROVED"))
                .andExpect(jsonPath("$.change.amount").value(1));
    }

    @Test
    void repeatingSameDayReplaces() throws Exception {
        putEntry(ana, measureId, TODAY, "34", "dormi mal");

        putEntry(ana, measureId, TODAY, "35", " ")
                .andExpect(jsonPath("$.goal.measures[0].entries", hasSize(2)))
                .andExpect(jsonPath("$.goal.measures[0].entries[1].value").value(35))
                .andExpect(jsonPath("$.goal.measures[0].entries[1].note").isEmpty());
    }

    @Test
    void simultaneousRequestsCreateOneEntry() throws Exception {
        Callable<Integer> request = () -> register(TODAY, "34").andReturn().getResponse().getStatus();
        try (var executor = Executors.newFixedThreadPool(8)) {
            for (Future<Integer> response : executor.invokeAll(Collections.nCopies(8, request))) {
                assertThat(response.get()).isEqualTo(200);
            }
        }

        getGoal(ana, goalId).andExpect(jsonPath("$.measures[0].entries", hasSize(2)));
    }

    @Test
    void fixingATypoIsNotADrop() throws Exception {
        register(TODAY, "330").andExpect(jsonPath("$.goal.situation").value("REACHED"));

        register(TODAY, "33")
                .andExpect(jsonPath("$.change.kind").value("SAME"))
                .andExpect(jsonPath("$.goal.situation").value("BEHIND"));
    }

    @Test
    void pastDateHasNoChange() throws Exception {
        register("2027-05-15", "32")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.change").isEmpty())
                .andExpect(jsonPath("$.goal.measures[0].entries[*].date", contains("2027-05-15", "2027-06-12")));
    }

    @Test
    void acceptsTwoDecimalsOnly() throws Exception {
        register(TODAY, "31.25")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.goal.measures[0].entries[1].value").value(31.25));
        register(TODAY, "31.255")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Use valores com até 2 casas decimais."));
    }

    @Test
    void rejectsInvalidEntry() throws Exception {
        register(TODAY, "null").andExpect(status().isBadRequest());
        register("2027-02-30", "34").andExpect(status().isBadRequest());
        putEntry(ana, measureId, TODAY, "34", "a".repeat(81))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A observação pode ter até 80 caracteres."));
    }

    @Test
    void cannotWriteToOtherPeoplesMeasure() throws Exception {
        putEntry(newUser(), measureId, TODAY, "34", null).andExpect(status().isNotFound());

        getGoal(ana, goalId).andExpect(jsonPath("$.measures[0].entries", hasSize(1)));
    }

    @Test
    void goalFollowsTheMostBehindMeasure() throws Exception {
        String created = createGoal(ana, goal("Inglês", "2027-01-01", "2027-12-31",
                measure("Listening", 55, 80), measure("Gramática", 60, 80)));
        putEntry(ana, read(created, "$.measures[0].id"), TODAY, "68", null)
                .andExpect(jsonPath("$.goal.measures[0].pace.situation").value("AHEAD"));

        putEntry(ana, read(created, "$.measures[1].id"), TODAY, "64", null)
                .andExpect(jsonPath("$.goal.measures[0].name").value("Listening"))
                .andExpect(jsonPath("$.goal.measures[1].pace.situation").value("BEHIND"))
                .andExpect(jsonPath("$.goal.situation").value("BEHIND"));
    }

    private ResultActions register(String date, String value) throws Exception {
        return putEntry(ana, measureId, date, value, null);
    }

    private ResultActions putEntry(String email, long measure, String date, String value, String note) throws Exception {
        String noteJson = note == null ? "null" : "\"" + note + "\"";
        return mvc.perform(put("/api/measures/{id}/entries/{date}", measure, date)
                .with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"value\": %s, \"note\": %s}".formatted(value, noteJson)));
    }
}
