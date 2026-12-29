package br.com.metas.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.metas.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class AuthApiTest {

    private static final String PASSWORD = "senha-de-teste";

    @Autowired
    MockMvc mvc;

    @Test
    void registersAndLogsIn() throws Exception {
        String email = newEmail();
        register(email, PASSWORD).andExpect(status().isCreated());

        Cookie session = login(email, PASSWORD)
                .andExpect(status().isNoContent())
                .andReturn().getResponse().getCookie("SESSION");

        mvc.perform(get("/api/auth/me").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void ignoresCaseAndSpacesInEmail() throws Exception {
        String email = newEmail();
        register(email, PASSWORD).andExpect(status().isCreated());

        String typedOnPhone = " " + email.substring(0, 1).toUpperCase() + email.substring(1) + " ";
        Cookie session = login(typedOnPhone, PASSWORD)
                .andExpect(status().isNoContent())
                .andReturn().getResponse().getCookie("SESSION");

        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(jsonPath("$.email").value(email));
        register(typedOnPhone, PASSWORD).andExpect(status().isConflict());
    }

    @Test
    void rejectsDuplicateEmail() throws Exception {
        String email = newEmail();
        register(email, PASSWORD).andExpect(status().isCreated());

        register(email, "outra-senha-qualquer")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Já existe uma conta com este email."));
    }

    @Test
    void rejectsInvalidData() throws Exception {
        register("ana", PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Digite um email válido."));
        register(newEmail(), "1234567")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A senha precisa ter pelo menos 8 caracteres."));
        register(newEmail(), "ã".repeat(40))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Esta senha é longa demais."));
    }

    @Test
    void wrongPasswordAndUnknownEmailLookTheSame() throws Exception {
        String email = newEmail();
        register(email, PASSWORD);

        String wrongPassword = login(email, "senha-errada")
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String unknownEmail = login(newEmail(), "senha-errada")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Email ou senha incorretos."))
                .andReturn().getResponse().getContentAsString();

        assertThat(wrongPassword).isEqualTo(unknownEmail);
    }

    @Test
    void blocksAfterFiveFailures() throws Exception {
        String email = newEmail();
        register(email, PASSWORD);
        for (int i = 0; i < 5; i++) {
            login(email, "senha-errada").andExpect(status().isUnauthorized());
        }

        login(email.toUpperCase(), PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail").value("Muitas tentativas. Tente de novo em 15 minutos."));
    }

    @Test
    void invisibleCharactersDoNotAvoidTheBlock() throws Exception {
        String email = newEmail();
        register(email, PASSWORD);
        for (int i = 1; i <= 5; i++) {
            login(email + Character.toString(i), "senha-errada").andExpect(status().isUnauthorized());
        }

        login(email + Character.toString(6), PASSWORD).andExpect(status().isTooManyRequests());
    }

    /** O PostgreSQL recusa o caractere nulo. Sem tratar, cada pedido com ele viraria um erro 500 no log. */
    @Test
    void nullCharacterDoesNotAvoidTheBlock() throws Exception {
        String email = newEmail();
        register(email, PASSWORD);
        for (int i = 0; i < 5; i++) {
            login(email.replace("@", "\0@"), "senha-errada").andExpect(status().isUnauthorized());
        }

        login(email, PASSWORD).andExpect(status().isTooManyRequests());
    }

    @Test
    void nullCharacterInSessionCookieMeansNotLoggedIn() throws Exception {
        String nullInBase64 = "AA==";

        mvc.perform(get("/api/auth/me").cookie(new Cookie("SESSION", nullInBase64)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void simultaneousAttemptsDoNotAvoidTheBlock() throws Exception {
        String email = newEmail();
        register(email, PASSWORD);
        Callable<Integer> wrongLogin = () -> login(email, "senha-errada").andReturn().getResponse().getStatus();

        List<Integer> statuses = new ArrayList<>();
        try (var executor = Executors.newFixedThreadPool(10)) {
            for (Future<Integer> status : executor.invokeAll(Collections.nCopies(10, wrongLogin))) {
                statuses.add(status.get());
            }
        }

        assertThat(statuses).filteredOn(status -> status == 401).hasSize(5);
        assertThat(statuses).filteredOn(status -> status == 429).hasSize(5);
    }

    @Test
    void newAccountCanEnterAfterFailedAttempts() throws Exception {
        String email = newEmail();
        for (int i = 0; i < 5; i++) {
            login(email, PASSWORD).andExpect(status().isUnauthorized());
        }

        register(email, PASSWORD).andExpect(status().isCreated());

        login(email, PASSWORD).andExpect(status().isNoContent());
    }

    @Test
    void requiresCsrfToken() throws Exception {
        mvc.perform(post("/api/auth/login").param("email", newEmail()).param("password", PASSWORD))
                .andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedGets401() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist("Location"));
    }

    @Test
    void logoutEndsSession() throws Exception {
        String email = newEmail();
        register(email, PASSWORD);
        Cookie session = login(email, PASSWORD).andReturn().getResponse().getCookie("SESSION");

        mvc.perform(post("/api/auth/logout").cookie(session).with(csrf())).andExpect(status().isNoContent());

        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isUnauthorized());
    }

    private static String newEmail() {
        return "ana-" + UUID.randomUUID() + "@exemplo.com";
    }

    private ResultActions register(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email": "%s", "password": "%s"}""".formatted(email, password)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").with(csrf()).param("email", email).param("password", password));
    }
}
