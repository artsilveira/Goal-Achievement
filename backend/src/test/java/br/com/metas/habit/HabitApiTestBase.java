package br.com.metas.habit;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.metas.ApiTestBase;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

abstract class HabitApiTestBase extends ApiTestBase {

    static final String TODAY = "2027-06-15";
    static final String YESTERDAY = "2027-06-14";
    static final String TOMORROW = "2027-06-16";

    ResultActions send(String method, String email, String path, String json) throws Exception {
        var request = switch (method) {
            case "POST" -> post(path);
            case "PUT" -> put(path);
            default -> delete(path);
        };
        return mvc.perform(request.with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    ResultActions fetch(String email, String path) throws Exception {
        return mvc.perform(get(path).with(user(email)));
    }

    long createHabit(String email, String name, String startDate) throws Exception {
        return createHabit(email, name, startDate, null);
    }

    long createHabit(String email, String name, String startDate, Long goalId) throws Exception {
        return idOf(send("POST", email, "/api/habits", newHabit(name, startDate, goalId)));
    }

    long createGoal(String email) throws Exception {
        return idOf(send("POST", email, "/api/goals", """
                {"name": "12 livros", "startDate": "2027-01-01", "deadline": "2027-12-31", "steps": ["Livro 1"]}"""));
    }

    ResultActions mark(String email, long habitId, String day) throws Exception {
        return send("PUT", email, "/api/habits/" + habitId + "/days/" + day, "");
    }

    ResultActions edit(String email, long habitId, String name, Long goalId, String endDate) throws Exception {
        return send("PUT", email, "/api/habits/" + habitId, """
                {"name": "%s", "goalId": %s, "endDate": %s}"""
                .formatted(name, goalId, endDate == null ? null : '"' + endDate + '"'));
    }

    static String newHabit(String name, String startDate, Long goalId) {
        return """
                {"name": "%s", "startDate": "%s", "goalId": %s}""".formatted(name, startDate, goalId);
    }

    private static long idOf(ResultActions created) throws Exception {
        return read(created.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }
}
