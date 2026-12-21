package br.com.metas.user;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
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
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class LoginWithoutDatabaseTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    AppUserRepository users;

    @Test
    void doesNotBlameThePasswordNorBlockTheAccount() throws Exception {
        when(users.findByEmail(anyString())).thenThrow(new DataAccessResourceFailureException("banco fora do ar"));

        for (int i = 0; i < 6; i++) {
            mvc.perform(post("/api/auth/login").with(csrf())
                            .param("email", "ana@exemplo.com").param("password", "senha-de-teste"))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.detail").value("Não foi possível entrar agora. Tente de novo em instantes."));
        }
    }
}
