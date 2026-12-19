package br.com.metas.goal;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.metas.FixedClockConfiguration;
import br.com.metas.TestcontainersConfiguration;
import br.com.metas.user.AppUser;
import br.com.metas.user.AppUserRepository;
import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@Import({TestcontainersConfiguration.class, FixedClockConfiguration.class})
@SpringBootTest
@AutoConfigureMockMvc
abstract class GoalApiTestBase {

    static final String BENCH_PRESS = goal("Supino", "2027-01-01", "2027-12-31", measure("Carga de cada lado", 30, 40));

    @Autowired
    MockMvc mvc;

    @Autowired
    AppUserRepository users;

    String newUser() {
        return users.save(new AppUser(UUID.randomUUID() + "@exemplo.com", "sem-uso")).getEmail();
    }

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

    static long read(String json, String path) {
        return JsonPath.<Number>read(json, path).longValue();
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
