package br.com.metas.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.metas.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/** O site publicado funciona assim: quem já tem conta entra, e ninguém cria outra. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "metas.registration-open=false")
@AutoConfigureMockMvc
class ClosedRegistrationTest {

    private static final String PASSWORD = "senha-de-teste";

    @Autowired
    MockMvc mvc;

    @Autowired
    AppUserRepository users;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Test
    void refusesNewAccounts() throws Exception {
        register("nova@exemplo.com");

        assertThat(users.findByEmail("nova@exemplo.com")).isEmpty();
    }

    @Test
    void doesNotRevealWhoHasAnAccountAndLetsThemIn() throws Exception {
        users.save(new AppUser("ana@exemplo.com", passwordEncoder.encode(PASSWORD)));

        register("ana@exemplo.com");

        mvc.perform(post("/api/auth/login").with(csrf()).param("email", "ana@exemplo.com").param("password", PASSWORD))
                .andExpect(status().isNoContent());
    }

    private void register(String email) throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "%s", "password": "%s"}""".formatted(email, PASSWORD)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("O cadastro está fechado. Só entra quem já tem conta."));
    }
}
