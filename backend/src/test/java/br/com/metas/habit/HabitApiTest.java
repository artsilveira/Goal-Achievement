package br.com.metas.habit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

class HabitApiTest extends HabitApiTestBase {

    private String ana;

    @BeforeEach
    void createAna() {
        ana = newUser();
    }

    @Test
    void createsWithOrWithoutAGoal() throws Exception {
        long goalId = createGoal(ana);

        send("POST", ana, "/api/habits", newHabit("  Ler ", "2027-06-01", goalId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Ler"))
                .andExpect(jsonPath("$.goalId").value(goalId))
                .andExpect(jsonPath("$.startDate").value("2027-06-01"))
                .andExpect(jsonPath("$.endDate").value(nullValue()))
                .andExpect(jsonPath("$.today").value(TODAY))
                .andExpect(jsonPath("$.days", empty()));
        createHabit(ana, "Beber água", TODAY);

        habits(ana)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains("Ler", "Beber água")))
                .andExpect(jsonPath("$[1].goalId").value(nullValue()));
    }

    @Test
    void sendingTheSameHabitAgainDoesNotDuplicateIt() throws Exception {
        long first = createHabit(ana, "Ler", TODAY);
        long again = createHabit(ana, "Ler", TODAY);

        habits(ana).andExpect(jsonPath("$", hasSize(1)));
        assertThat(again).isEqualTo(first);
    }

    @Test
    void sameNameWithAnotherGoalOrAfterStoppingIsANewHabit() throws Exception {
        long first = createHabit(ana, "Ler", TODAY);
        long withGoal = createHabit(ana, "Ler", TODAY, createGoal(ana));
        edit(ana, first, "Ler", null, TODAY).andExpect(status().isOk());
        long afterStopping = createHabit(ana, "Ler", TODAY);

        assertThat(withGoal).isNotEqualTo(first);
        assertThat(afterStopping).isNotIn(first, withGoal);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            {"name": " ", "startDate": "2027-06-15"}                | Dê um nome para o hábito.
            {"startDate": "2027-06-15"}                             | Dê um nome para o hábito.
            {"name": "Ler"}                                         | Escolha a data de início.
            {"name": "Ler", "startDate": "0027-06-15"}              | Confira as datas.
            {"name": "Ler", "startDate": "9999-06-15"}              | Confira as datas.
            {"name": "Um nome que passa bem dos quarenta caracteres", "startDate": "2027-06-15"} | \
            O nome do hábito pode ter até 40 caracteres.
            """)
    void rejectsInvalidHabits(String json, String message) throws Exception {
        send("POST", ana, "/api/habits", json)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(message));
    }

    @Test
    void marksADayOnlyOnce() throws Exception {
        long reading = createHabit(ana, "Ler", "2027-06-01");

        mark(ana, reading, TODAY).andExpect(status().isNoContent());
        mark(ana, reading, YESTERDAY).andExpect(status().isNoContent());
        mark(ana, reading, TODAY).andExpect(status().isNoContent());

        habits(ana).andExpect(jsonPath("$[0].days", contains(YESTERDAY, TODAY)));
    }

    @Test
    void unmarkingAgainIsFine() throws Exception {
        long reading = createHabit(ana, "Ler", "2027-06-01");
        mark(ana, reading, YESTERDAY);
        mark(ana, reading, TODAY);

        unmark(ana, reading, TODAY).andExpect(status().isNoContent());
        unmark(ana, reading, TODAY).andExpect(status().isNoContent());

        habits(ana).andExpect(jsonPath("$[0].days", contains(YESTERDAY)));
    }

    @Test
    void rejectsDaysOutsideTheHabit() throws Exception {
        long reading = createHabit(ana, "Ler", "2027-06-10");
        edit(ana, reading, "Ler", null, "2027-06-12");

        mark(ana, reading, TOMORROW)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A data não pode ser no futuro."));
        mark(ana, reading, "2027-06-09")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A data não pode ser antes do início do hábito."));
        mark(ana, reading, "2027-06-13")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("O hábito já tinha parado nesse dia."));

        habits(ana).andExpect(jsonPath("$[0].days", empty()));
    }

    @Test
    void listsOnlyTheLast26Weeks() throws Exception {
        long reading = createHabit(ana, "Ler", "2026-01-01");
        mark(ana, reading, "2026-12-14");
        mark(ana, reading, "2026-12-15");

        habits(ana).andExpect(jsonPath("$[0].days", contains("2026-12-15")));
    }

    @Test
    void editsNameGoalAndLastDay() throws Exception {
        long goalId = createGoal(ana);
        long reading = createHabit(ana, "Ler", "2027-06-01");

        edit(ana, reading, "Ler 20 páginas", goalId, "2027-06-30")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(reading))
                .andExpect(jsonPath("$.name").value("Ler 20 páginas"))
                .andExpect(jsonPath("$.goalId").value(goalId))
                .andExpect(jsonPath("$.startDate").value("2027-06-01"))
                .andExpect(jsonPath("$.endDate").value("2027-06-30"));
        edit(ana, reading, "Ler", null, null)
                .andExpect(jsonPath("$.goalId").value(nullValue()))
                .andExpect(jsonPath("$.endDate").value(nullValue()));
    }

    /** Voltar atrás no último dia traz os dias de volta. */
    @Test
    void anEarlierLastDayHidesLaterDaysWithoutLosingThem() throws Exception {
        long reading = createHabit(ana, "Ler", "2027-06-01");
        mark(ana, reading, "2027-06-05");
        mark(ana, reading, TODAY);

        edit(ana, reading, "Ler", null, "2027-06-10").andExpect(jsonPath("$.days", contains("2027-06-05")));
        habits(ana).andExpect(jsonPath("$[0].days", contains("2027-06-05")));
        edit(ana, reading, "Ler", null, null).andExpect(jsonPath("$.days", contains("2027-06-05", TODAY)));
    }

    @ParameterizedTest
    @CsvSource({"2027-05-31, O último dia não pode ser antes do início.", "9999-12-31, Confira as datas."})
    void rejectsAnInvalidLastDay(String endDate, String message) throws Exception {
        long reading = createHabit(ana, "Ler", "2027-06-01");

        edit(ana, reading, "Ler", null, endDate)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(message));
    }

    @Test
    void theHabitOutlivesItsGoal() throws Exception {
        long goalId = createGoal(ana);
        long reading = createHabit(ana, "Ler", "2027-06-01", goalId);
        mark(ana, reading, TODAY);

        send("DELETE", ana, "/api/goals/" + goalId, "").andExpect(status().isNoContent());

        habits(ana)
                .andExpect(jsonPath("$[0].goalId").value(nullValue()))
                .andExpect(jsonPath("$[0].days", contains(TODAY)));
    }

    @Test
    void deletingAgainIsFine() throws Exception {
        long reading = createHabit(ana, "Ler", "2027-06-01");
        mark(ana, reading, TODAY);

        send("DELETE", ana, "/api/habits/" + reading, "").andExpect(status().isNoContent());
        send("DELETE", ana, "/api/habits/" + reading, "").andExpect(status().isNoContent());

        habits(ana).andExpect(jsonPath("$", empty()));
    }

    @Test
    void cannotSeeOrTouchOtherPeoplesHabits() throws Exception {
        String bia = newUser();
        long reading = createHabit(ana, "Ler", "2027-06-01");
        mark(ana, reading, YESTERDAY);

        mark(bia, reading, TODAY)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Hábito não encontrado."));
        unmark(bia, reading, YESTERDAY).andExpect(status().isNotFound());
        edit(bia, reading, "Outro", null, null).andExpect(status().isNotFound());
        send("DELETE", bia, "/api/habits/" + reading, "").andExpect(status().isNoContent());

        habits(bia).andExpect(jsonPath("$", empty()));
        habits(ana)
                .andExpect(jsonPath("$[0].name").value("Ler"))
                .andExpect(jsonPath("$[0].days", contains(YESTERDAY)));
    }

    @Test
    void cannotLinkToOtherPeoplesGoals() throws Exception {
        long goalOfBia = createGoal(newUser());
        long reading = createHabit(ana, "Ler", "2027-06-01");

        send("POST", ana, "/api/habits", newHabit("Correr", TODAY, goalOfBia))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Meta não encontrada."));
        edit(ana, reading, "Ler", goalOfBia, null).andExpect(status().isNotFound());

        habits(ana)
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].goalId").value(nullValue()));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/habits", "/api/months/2027-06"})
    void requiresLogin(String path) throws Exception {
        mvc.perform(get(path))
                .andExpect(status().isUnauthorized());
    }

    private ResultActions habits(String email) throws Exception {
        return fetch(email, "/api/habits");
    }

    private ResultActions unmark(String email, long habitId, String day) throws Exception {
        return send("DELETE", email, "/api/habits/" + habitId + "/days/" + day, "");
    }
}
