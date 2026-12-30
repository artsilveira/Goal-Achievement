package br.com.metas.goal;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.metas.ApiTestBase;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

abstract class GoalApiTestBase extends ApiTestBase {

    static final String BENCH_PRESS = goal("Supino", "2027-01-01", "2027-12-31", measure("Carga de cada lado", 30, 40));

    ResultActions postGoal(String email, String json) throws Exception {
        return mvc.perform(post("/api/goals").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    /** Cria a meta e devolve o JSON da resposta. */
    String createGoal(String email, String json) throws Exception {
        return postGoal(email, json).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    }

    ResultActions getGoal(String email, long goalId) throws Exception {
        return mvc.perform(get("/api/goals/{id}", goalId).with(user(email)));
    }

    static String goal(String name, String startDate, String deadline, String... measures) {
        return """
                {"name": "%s", "startDate": "%s", "deadline": "%s", "measures": [%s]}"""
                .formatted(name, startDate, deadline, String.join(",", measures));
    }

    static String stepGoal(String name, String startDate, String deadline, String... steps) {
        return """
                {"name": "%s", "startDate": "%s", "deadline": "%s", "steps": [%s]}"""
                .formatted(name, startDate, deadline,
                        Stream.of(steps).map(step -> '"' + step + '"').collect(Collectors.joining(",")));
    }

    static String measure(String name, int startValue, int targetValue) {
        return """
                {"name": "%s", "unit": "kg", "startValue": %d, "targetValue": %d}"""
                .formatted(name, startValue, targetValue);
    }
}
