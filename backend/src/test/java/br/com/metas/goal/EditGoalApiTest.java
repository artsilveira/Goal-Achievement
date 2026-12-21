package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

class EditGoalApiTest extends GoalApiTestBase {

    private static final String DEADLINE = "2027-12-31";

    @Autowired
    JdbcTemplate jdbc;

    private String ana;
    private long benchId;
    private long loadId;
    private String dev;

    @BeforeEach
    void benchPressAt33AndDevWithOneStepDone() throws Exception {
        ana = newUser();
        String bench = createGoal(ana, BENCH_PRESS);
        benchId = read(bench, "$.id");
        loadId = read(bench, "$.measures[0].id");
        mvc.perform(put("/api/measures/{id}/entries/2027-06-12", loadId).with(user(ana)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"value\": 33}")).andExpect(status().isOk());

        dev = createGoal(ana, stepGoal("Dev", "2027-01-01", DEADLINE, "Curso", "Docker", "Currículo"));
        mvc.perform(put("/api/steps/{id}/completion", stepId(0)).with(user(ana)).with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void changesNameAndDeadline() throws Exception {
        edit(ana, benchId, measures("Supino reto", "2028-12-31", load(30, 40)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(benchId))
                .andExpect(jsonPath("$.name").value("Supino reto"))
                .andExpect(jsonPath("$.startDate").value("2027-01-01"))
                .andExpect(jsonPath("$.deadline").value("2028-12-31"))
                .andExpect(jsonPath("$.measures[0].entries[0].value").value(33))
                .andExpect(jsonPath("$.situation").value("AHEAD"));
    }

    @Test
    void changingTheTargetRecalculates() throws Exception {
        edit(ana, benchId, measures("Supino", DEADLINE, load(30, 33)))
                .andExpect(jsonPath("$.situation").value("REACHED"));
        edit(ana, benchId, measures("Supino", DEADLINE, load(30, 40)))
                .andExpect(jsonPath("$.situation").value("BEHIND"));
    }

    @Test
    void renamingKeepsHistory() throws Exception {
        String renamed = load(30, 40).replace("Carga", "Carga total").replace("\"kg\"", "\"lb\"");
        edit(ana, benchId, measures("Supino", DEADLINE, renamed))
                .andExpect(jsonPath("$.measures[0].id").value(loadId))
                .andExpect(jsonPath("$.measures[0].name").value("Carga total"))
                .andExpect(jsonPath("$.measures[0].unit").value("lb"))
                .andExpect(jsonPath("$.measures[0].entries", hasSize(1)));

        editDev(step(stepId(0), "Curso de Spring"), step(stepId(1), "Docker"), step(stepId(2), "Currículo"))
                .andExpect(jsonPath("$.steps[0].id").value(stepId(0)))
                .andExpect(jsonPath("$.steps[0].name").value("Curso de Spring"))
                .andExpect(jsonPath("$.steps[0].completedOn").value("2027-06-15"));
    }

    @Test
    void addsAndRemovesMeasures() throws Exception {
        String added = edit(ana, benchId, measures("Supino", DEADLINE, load(30, 40), editedMeasure(null, "Séries", 1, 5)))
                .andExpect(jsonPath("$.measures[*].name", contains("Carga", "Séries")))
                .andReturn().getResponse().getContentAsString();
        long seriesId = read(added, "$.measures[1].id");

        edit(ana, benchId, removing(loadId, 1, measures("Supino", DEADLINE, editedMeasure(seriesId, "Séries", 1, 5))))
                .andExpect(jsonPath("$.measures[*].id", contains((int) seriesId)));

        getGoal(ana, benchId).andExpect(jsonPath("$.measures[*].name", contains("Séries")));
        assertThat(jdbc.queryForObject("select count(*) from entry where measure_id = ?", Long.class, loadId)).isZero();
    }

    @Test
    void addsAndRemovesSteps() throws Exception {
        edit(ana, read(dev, "$.id"), removing(stepId(1), 0, steps("Dev",
                step(stepId(0), "Curso"), step(stepId(2), "Currículo"), step(null, "Portfólio"), step(null, "Vaga"))))
                .andExpect(jsonPath("$.steps[*].name", contains("Curso", "Currículo", "Portfólio", "Vaga")))
                .andExpect(jsonPath("$.steps[3].id").isNumber())
                .andExpect(jsonPath("$.steps[3].completedOn").value(nullValue()))
                .andExpect(jsonPath("$.stepsPace.total").value(4))
                .andExpect(jsonPath("$.stepsPace.completed").value(1));
    }

    @Test
    void keepsTheOrderSent() throws Exception {
        editDev(step(stepId(2), "Currículo"), step(null, "Vaga"), step(stepId(0), "Curso"), step(stepId(1), "Docker"))
                .andExpect(jsonPath("$.steps[*].name", contains("Currículo", "Vaga", "Curso", "Docker")));

        getGoal(ana, read(dev, "$.id"))
                .andExpect(jsonPath("$.steps[*].name", contains("Currículo", "Vaga", "Curso", "Docker")));
    }

    static Stream<Arguments> invalidEdits() {
        String measure = editedMeasure(null, "Carga", 30, 40);
        return Stream.of(
                Arguments.of(measures(" ", DEADLINE, measure), "Dê um nome para a meta."),
                Arguments.of(measures("Supino", DEADLINE, editedMeasure(null, "Carga", 40, 40)),
                        "O alvo precisa ser diferente da partida."),
                Arguments.of(measures("Supino", DEADLINE, Collections.nCopies(6, measure).toArray(String[]::new)),
                        "A meta precisa ter de 1 a 5 medidas."),
                Arguments.of(steps("Supino", Collections.nCopies(51, step(null, "Curso")).toArray(String[]::new)),
                        "A meta pode ter até 50 etapas."),
                Arguments.of(steps("Supino", step(null, "a".repeat(41))), "O nome da etapa pode ter até 40 caracteres."),
                Arguments.of(measures("Supino", DEADLINE), "Escolha medidas ou etapas para a meta."),
                Arguments.of(steps("Supino", step(null, "Curso")), "O tipo da meta não pode mudar."),
                Arguments.of(measures("Supino", "2027-06-14", measure), "O novo prazo não pode já ter passado."),
                Arguments.of(measures("Supino", "2099-12-31", measure), "Confira as datas: a meta passaria de 50 anos."),
                Arguments.of(measures("Supino", DEADLINE, measure).replace("]}", "], \"removed\": ["
                        + String.join(",", Collections.nCopies(56, "{\"id\": 1, \"history\": 0}")) + "]}"),
                        "Confira os dados e tente de novo."));
    }

    @ParameterizedTest
    @MethodSource("invalidEdits")
    void rejectsInvalidEdit(String json, String message) throws Exception {
        edit(ana, benchId, json)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(message));
    }

    @Test
    void rejectsDeadlineTooCloseToTheStart() throws Exception {
        long recent = read(createGoal(ana, goal("Corrida", "2027-06-01", DEADLINE, measure("Km", 1, 5))), "$.id");

        edit(ana, recent, measures("Corrida", "2027-06-20", editedMeasure(null, "Km", 1, 5)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("O prazo precisa ser pelo menos 28 dias depois do início."));
    }

    @Test
    void endedGoalCanBeRenamed() throws Exception {
        String ended = createGoal(ana, goal("Corrida", "2027-01-01", "2027-05-31", measure("Km", 1, 5)));
        String km = editedMeasure(read(ended, "$.measures[0].id"), "Km", 1, 5);

        edit(ana, read(ended, "$.id"), measures("Correr", "2027-05-31", km))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Correr"))
                .andExpect(jsonPath("$.situation").value("ENDED"));
    }

    @Test
    void unknownItemIsRefused() throws Exception {
        String bia = newUser();
        String others = createGoal(bia, BENCH_PRESS);
        long othersMeasure = read(others, "$.measures[0].id");
        String message = "Esta meta mudou em outra tela. Abra de novo para editar.";

        edit(ana, benchId, measures("Trocada", DEADLINE, editedMeasure(othersMeasure, "Invadida", 1, 2)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(message));
        edit(ana, benchId, measures("Trocada", DEADLINE, load(30, 40), load(30, 40)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(message));
        editDev(step(stepId(2) + 100_000, "Fantasma")).andExpect(jsonPath("$.detail").value(message));

        getGoal(ana, benchId)
                .andExpect(jsonPath("$.name").value("Supino"))
                .andExpect(jsonPath("$.measures[0].entries", hasSize(1)));
        getGoal(bia, read(others, "$.id"))
                .andExpect(jsonPath("$.measures[0].name").value("Carga de cada lado"));
    }

    @Test
    void deletesOnlyWhatThePersonSawBeingDeleted() throws Exception {
        String newItem = editedMeasure(null, "Séries", 1, 5);
        String message = "Esta meta mudou em outra tela. Abra de novo para editar.";
        String onlySeries = measures("Supino", DEADLINE, newItem);

        // Sem avisar, e avisando que a medida não tinha registros.
        for (String stale : new String[] {onlySeries, removing(loadId, 0, onlySeries)}) {
            edit(ana, benchId, stale)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(message));
        }
        edit(ana, read(dev, "$.id"), removing(stepId(0), 0, steps("Dev",
                step(stepId(1), "Docker"), step(stepId(2), "Currículo"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(message));

        getGoal(ana, benchId).andExpect(jsonPath("$.measures[0].entries", hasSize(1)));
    }

    @Test
    void cannotEditOtherPeoplesGoals() throws Exception {
        edit(newUser(), benchId, measures("Trocada", DEADLINE, load(30, 40)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Meta não encontrada."));
    }

    private ResultActions edit(String email, long goalId, String json) throws Exception {
        return mvc.perform(put("/api/goals/{id}", goalId).with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions editDev(String... steps) throws Exception {
        return edit(ana, read(dev, "$.id"), steps("Dev", steps));
    }

    private long stepId(int index) {
        return read(dev, "$.steps[" + index + "].id");
    }

    private String load(int startValue, int targetValue) {
        return editedMeasure(loadId, "Carga", startValue, targetValue);
    }

    private static String measures(String name, String deadline, String... measures) {
        return """
                {"name": "%s", "deadline": "%s", "measures": [%s]}"""
                .formatted(name, deadline, String.join(",", measures));
    }

    private static String steps(String name, String... steps) {
        return """
                {"name": "%s", "deadline": "%s", "steps": [%s]}""".formatted(name, DEADLINE, String.join(",", steps));
    }

    /** Declara um item apagado, com quantos registros ou conclusões ele tinha na tela. */
    private static String removing(long id, int history, String json) {
        return json.substring(0, json.length() - 1)
                + ", \"removed\": [{\"id\": %d, \"history\": %d}]}".formatted(id, history);
    }

    private static String editedMeasure(Long id, String name, int startValue, int targetValue) {
        return """
                {"id": %s, "name": "%s", "unit": "kg", "startValue": %d, "targetValue": %d}"""
                .formatted(id, name, startValue, targetValue);
    }

    private static String step(Long id, String name) {
        return """
                {"id": %s, "name": "%s"}""".formatted(id, name);
    }
}
