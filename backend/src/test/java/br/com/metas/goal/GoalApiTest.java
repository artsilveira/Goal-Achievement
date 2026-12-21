package br.com.metas.goal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import java.util.stream.Stream;

class GoalApiTest extends GoalApiTestBase {

    @Test
    void createsGoalWithThreeMeasures() throws Exception {
        String ana = newUser();
        String created = createGoal(ana, goal("Inglês fluente", "2027-01-01", "2027-12-31",
                measure("Gramática", 60, 80), measure("Vocabulário", 50, 80), measure("Listening", 55, 80)));

        getGoal(ana, read(created, "$.id"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Inglês fluente"))
                .andExpect(jsonPath("$.today").value("2027-06-15"))
                .andExpect(jsonPath("$.deadline").value("2027-12-31"))
                .andExpect(jsonPath("$.measures[*].name", contains("Gramática", "Vocabulário", "Listening")))
                .andExpect(jsonPath("$.measures[0].startValue").value(60))
                .andExpect(jsonPath("$.measures[0].pace.current").value(60))
                .andExpect(jsonPath("$.measures[0].entries", empty()));
    }

    static Stream<Arguments> invalidGoals() {
        String measure = measure("Carga", 30, 40);
        return Stream.of(
                Arguments.of(goal(" ", "2027-01-01", "2027-12-31", measure), "Dê um nome para a meta."),
                Arguments.of(goal("\\u200B", "2027-01-01", "2027-12-31", measure), "Dê um nome para a meta."),
                Arguments.of(goal("Supino", "2027-01-01", "2027-12-31", measure("\\u200B", 30, 40)),
                        "Dê um nome para a medida."),
                Arguments.of(stepGoal("Dev", "2027-01-01", "2027-12-31", "\\u200B"), "Dê um nome para cada etapa."),
                Arguments.of(goal("a".repeat(41), "2027-01-01", "2027-12-31", measure),
                        "O nome da meta pode ter até 40 caracteres."),
                Arguments.of(goal("Supino", "2027-01-01", "2027-12-31"), "Escolha medidas ou etapas para a meta."),
                Arguments.of(stepGoal("Dev", "2027-01-01", "2027-12-31"), "Escolha medidas ou etapas para a meta."),
                Arguments.of(goal("Dev", "2027-01-01", "2027-12-31", measure).replace("}]}", "}], \"steps\": [\"Curso\"]}"),
                        "Escolha medidas ou etapas para a meta."),
                Arguments.of(stepGoal("Dev", "2027-01-01", "2027-12-31",
                        Collections.nCopies(51, "Curso").toArray(String[]::new)), "A meta pode ter até 50 etapas."),
                Arguments.of(stepGoal("Dev", "2027-01-01", "2027-12-31", "Curso", " "), "Dê um nome para cada etapa."),
                Arguments.of(stepGoal("Dev", "2027-01-01", "2027-12-31", "a".repeat(41)),
                        "O nome da etapa pode ter até 40 caracteres."),
                Arguments.of(goal("Supino", "2027-01-01", "2027-12-31",
                        Collections.nCopies(6, measure).toArray(String[]::new)), "A meta precisa ter de 1 a 5 medidas."),
                Arguments.of(goal("Supino", "2027-01-01", "2027-12-31",
                        Collections.nCopies(10_000, "{}").toArray(String[]::new)),
                        "A meta precisa ter de 1 a 5 medidas. Digite o alvo. Digite o valor de partida. Dê um nome para a medida."),
                Arguments.of(goal("Supino", "2027-01-01", "2027-12-31", measure("Carga", 40, 40)),
                        "O alvo precisa ser diferente da partida."),
                Arguments.of(goal("Supino", "2027-01-01", "2027-01-28", measure),
                        "O prazo precisa ser pelo menos 28 dias depois do início."),
                Arguments.of(goal("Supino", "0027-01-01", "2027-12-31", measure),
                        "Confira as datas: a meta passaria de 50 anos."),
                Arguments.of(goal("Supino", "2027-13-01", "2027-12-31", measure), "Confira os dados e tente de novo."));
    }

    @ParameterizedTest
    @MethodSource("invalidGoals")
    void rejectsInvalidGoal(String json, String detail) throws Exception {
        postGoal(newUser(), json)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(detail));
    }

    @Test
    void rejectsBodyOverTheSizeLimit() throws Exception {
        postGoal(newUser(), goal("a".repeat(70_000), "2027-01-01", "2027-12-31", measure("Carga", 30, 40)))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.detail").value("O envio passou do tamanho permitido."));
    }

    @Test
    void createsGoalWithSteps() throws Exception {
        String ana = newUser();
        String created = createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31",
                "Curso de Spring Boot", " App de metas publicado ", "Currículo"));

        getGoal(ana, read(created, "$.id"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.steps[*].name",
                        contains("Curso de Spring Boot", "App de metas publicado", "Currículo")))
                .andExpect(jsonPath("$.steps[0].completedOn").value(nullValue()))
                .andExpect(jsonPath("$.measures", empty()))
                .andExpect(jsonPath("$.stepsPace.total").value(3))
                .andExpect(jsonPath("$.stepsPace.completed").value(0))
                .andExpect(jsonPath("$.stepsPace.situation").value("BEHIND"))
                .andExpect(jsonPath("$.situation").value("BEHIND"));
    }

    @Test
    void listBringsStepGoals() throws Exception {
        String ana = newUser();
        createGoal(ana, BENCH_PRESS);
        createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", "Curso", "Currículo"));
        createGoal(ana, stepGoal("Casa", "2027-06-01", "2027-12-31", "Orçamento", "Pintura", "Mudança"));

        mvc.perform(get("/api/goals").with(user(ana)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].stepsPace").value(nullValue()))
                .andExpect(jsonPath("$[1].stepsPace.total").value(2))
                .andExpect(jsonPath("$[1].situation").value("ON_PACE"))
                .andExpect(jsonPath("$[2].stepsPace.total").value(3))
                .andExpect(jsonPath("$[2].measures", empty()))
                .andExpect(jsonPath("$[2].steps").doesNotExist());
    }

    @Test
    void sendingTheSameStepGoalAgainDoesNotDuplicate() throws Exception {
        String ana = newUser();
        long first = read(createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", "Curso", "Currículo")), "$.id");

        assertThat(read(createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", "Curso", "Currículo")), "$.id"))
                .isEqualTo(first);
        createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", "Currículo", "Curso"));
        createGoal(ana, stepGoal("Dev", "2027-01-01", "2027-12-31", "Curso", "Currículo", "Projeto"));
        mvc.perform(get("/api/goals").with(user(ana))).andExpect(jsonPath("$", hasSize(3)));
    }

    @Test
    void sendingTheSameGoalAgainDoesNotDuplicate() throws Exception {
        String ana = newUser();
        String bia = newUser();
        long first = read(createGoal(ana, BENCH_PRESS), "$.id");

        assertThat(read(createGoal(ana, BENCH_PRESS), "$.id")).isEqualTo(first);
        assertThat(read(createGoal(bia, BENCH_PRESS), "$.id")).isNotEqualTo(first);
        mvc.perform(get("/api/goals").with(user(ana))).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void similarGoalsAreNotTheSame() throws Exception {
        String ana = newUser();
        createGoal(ana, BENCH_PRESS);

        createGoal(ana, goal("Supino", "2027-01-01", "2027-12-31", measure("Carga de cada lado", 30, 45)));
        createGoal(ana, goal("Supino", "2027-01-01", "2027-12-31",
                measure("Carga de cada lado", 30, 40), measure("Repetições", 5, 12)));

        mvc.perform(get("/api/goals").with(user(ana))).andExpect(jsonPath("$", hasSize(3)));
    }

    @Test
    void acceptsTheShortestGoal() throws Exception {
        postGoal(newUser(), goal("Supino", "2027-01-01", "2027-01-29", measure("Carga", 30, 40)))
                .andExpect(status().isCreated());
    }

    @Test
    void acceptsFutureStart() throws Exception {
        postGoal(newUser(), goal("Supino", "2027-07-01", "2027-12-31", measure("Carga", 30, 40)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.situation").value("NOT_STARTED"));
    }

    @Test
    void goalWithoutEntriesFallsBehind() throws Exception {
        postGoal(newUser(), BENCH_PRESS).andExpect(jsonPath("$.situation").value("BEHIND"));
    }

    @Test
    void hidesOtherPeoplesGoals() throws Exception {
        String ana = newUser();
        String bia = newUser();
        long goalId = read(createGoal(ana, BENCH_PRESS), "$.id");

        getGoal(bia, goalId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Meta não encontrada."));
        mvc.perform(get("/api/goals").with(user(bia))).andExpect(jsonPath("$", empty()));
    }

    @Test
    void listBringsWhatTheYearNeeds() throws Exception {
        String ana = newUser();
        createGoal(ana, goal("Inglês fluente", "2027-01-01", "2027-12-31",
                measure("Gramática", 60, 80), measure("Vocabulário", 50, 80), measure("Listening", 55, 80)));

        mvc.perform(get("/api/goals").with(user(ana)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].startDate").value("2027-01-01"))
                .andExpect(jsonPath("$[0].deadline").value("2027-12-31"))
                .andExpect(jsonPath("$[0].today").value("2027-06-15"))
                .andExpect(jsonPath("$[0].measures[*].name", contains("Gramática", "Vocabulário", "Listening")))
                .andExpect(jsonPath("$[0].measures[0].unit").value("kg"))
                .andExpect(jsonPath("$[0].measures[0].targetValue").value(80))
                .andExpect(jsonPath("$[0].measures[0].pace.equivalentDate").value("2027-01-01"))
                .andExpect(jsonPath("$[0].measures[0].pace.situation").value("BEHIND"))
                .andExpect(jsonPath("$[0].measures[0].entries").doesNotExist());
    }

    @Test
    void listsGoalsOfThisYearAndUpcomingOnes() throws Exception {
        String ana = newUser();
        createGoal(ana, goal("Do ano passado", "2026-06-01", "2026-12-31", measure("Carga", 30, 40)));
        createGoal(ana, goal("Encerrada neste ano", "2026-06-01", "2027-01-01", measure("Carga", 30, 40)));
        createGoal(ana, goal("Do ano que vem", "2028-01-01", "2028-12-31", measure("Carga", 30, 40)));

        mvc.perform(get("/api/goals").with(user(ana)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains("Encerrada neste ano", "Do ano que vem")))
                .andExpect(jsonPath("$[*].situation", contains("ENDED", "NOT_STARTED")));
    }
}
