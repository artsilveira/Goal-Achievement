package br.com.metas.habit;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

class MonthApiTest extends HabitApiTestBase {

    private String ana;

    @BeforeEach
    void createAna() {
        ana = newUser();
    }

    @Test
    void showsOnlyTheDaysOfTheMonth() throws Exception {
        long reading = createHabit(ana, "Ler", "2027-05-01");
        for (String day : new String[] {"2027-05-31", "2027-06-01", TODAY}) {
            mark(ana, reading, day);
            mood(ana, day, "3");
        }

        month(ana, "2027-06")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.habits[0].days", contains("2027-06-01", TODAY)))
                .andExpect(jsonPath("$.days[*].day", contains("2027-06-01", TODAY)));
        month(ana, "2027-05")
                .andExpect(jsonPath("$.habits[0].days", contains("2027-05-31")))
                .andExpect(jsonPath("$.days[*].day", contains("2027-05-31")));
    }

    @Test
    void showsOnlyHabitsOfThatMonth() throws Exception {
        long stopped = createHabit(ana, "Parou em maio", "2027-01-01");
        edit(ana, stopped, "Parou em maio", null, "2027-05-31");
        long lastDay = createHabit(ana, "Parou no dia 1º", "2027-01-01");
        edit(ana, lastDay, "Parou no dia 1º", null, "2027-06-01");
        createHabit(ana, "Começa no dia 30", "2027-06-30");
        createHabit(ana, "Começa em julho", "2027-07-01");

        month(ana, "2027-06")
                .andExpect(jsonPath("$.habits[*].name", contains("Parou no dia 1º", "Começa no dia 30")));
        month(ana, "2027-05")
                .andExpect(jsonPath("$.habits[*].name", contains("Parou em maio", "Parou no dia 1º")));
    }

    @Test
    void moodAndSleepOfADayDoNotOverwriteEachOther() throws Exception {
        mood(ana, TODAY, "4").andExpect(status().isNoContent());
        sleep(ana, TODAY, "7.5").andExpect(status().isNoContent());
        mood(ana, TODAY, "2");

        month(ana, "2027-06")
                .andExpect(jsonPath("$.days.length()").value(1))
                .andExpect(jsonPath("$.days[0].mood").value(2))
                .andExpect(jsonPath("$.days[0].sleepHours").value(7.5));

        mood(ana, TODAY, "null").andExpect(status().isNoContent());

        month(ana, "2027-06")
                .andExpect(jsonPath("$.days[0].mood").value(nullValue()))
                .andExpect(jsonPath("$.days[0].sleepHours").value(7.5));
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "6"})
    void rejectsMoodsOutsideTheScale(String level) throws Exception {
        mood(ana, TODAY, level)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Escolha um dos 5 humores."));
    }

    @ParameterizedTest
    @CsvSource({"-0.5, false", "0, true", "24, true", "24.5, false", "7.25, false"})
    void acceptsFrom0To24HoursOfSleep(String hours, boolean isValid) throws Exception {
        ResultActions response = sleep(ana, TODAY, hours);

        if (isValid) {
            response.andExpect(status().isNoContent());
        } else {
            response.andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("Digite de 0 a 24 horas de sono."));
        }
    }

    @ParameterizedTest
    @CsvSource({TOMORROW + ", A data não pode ser no futuro.", "0027-06-15, Confira as datas."})
    void rejectsInvalidDays(String day, String message) throws Exception {
        mood(ana, day, "3").andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(message));
        sleep(ana, day, "8").andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(message));
    }

    @ParameterizedTest
    @ValueSource(strings = {"2027-07", "0027-06", "2027-13", "junho"})
    void rejectsInvalidMonths(String month) throws Exception {
        month(ana, month).andExpect(status().isBadRequest());
    }

    @Test
    void cannotSeeOtherPeoplesDays() throws Exception {
        String bia = newUser();
        createHabit(ana, "Ler", "2027-06-01");
        mood(ana, TODAY, "4");
        mood(bia, TODAY, "1");

        month(ana, "2027-06").andExpect(jsonPath("$.days[*].mood", contains(4)));
        month(bia, "2027-06")
                .andExpect(jsonPath("$.habits", empty()))
                .andExpect(jsonPath("$.days[*].mood", contains(1)));
    }

    private ResultActions month(String email, String month) throws Exception {
        return fetch(email, "/api/months/" + month);
    }

    private ResultActions mood(String email, String day, String level) throws Exception {
        return send("PUT", email, "/api/days/" + day + "/mood", "{\"level\": " + level + "}");
    }

    private ResultActions sleep(String email, String day, String hours) throws Exception {
        return send("PUT", email, "/api/days/" + day + "/sleep", "{\"hours\": " + hours + "}");
    }
}
