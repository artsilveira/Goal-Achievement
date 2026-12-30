package br.com.metas;

import br.com.metas.user.AppUser;
import br.com.metas.user.AppUserRepository;
import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** Hoje é sempre 15/06/2027. Cada teste cria a própria pessoa, então nenhum vê os dados de outro. */
@Import({TestcontainersConfiguration.class, FixedClockConfiguration.class})
@SpringBootTest
@AutoConfigureMockMvc
public abstract class ApiTestBase {

    @Autowired
    protected MockMvc mvc;

    @Autowired
    AppUserRepository users;

    protected String newUser() {
        return users.save(new AppUser(UUID.randomUUID() + "@exemplo.com", "sem-uso")).getEmail();
    }

    protected static long read(String json, String path) {
        return JsonPath.<Number>read(json, path).longValue();
    }
}
