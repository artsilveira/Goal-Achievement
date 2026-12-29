package br.com.metas.config;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.metas.TestcontainersConfiguration;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/**
 * O Tomcat e o Spring leem formulários para a memória antes do RequestBodyLimitFilter. O teste anuncia um
 * envio grande e não manda nada: se a resposta chega, é porque o app recusou sem esperar pelo conteúdo.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class LargeFormTest {

    private static final int TIMEOUT_MILLIS = 5_000;

    @LocalServerPort
    int port;

    @ParameterizedTest
    @CsvSource({
            "POST, /api/auth/login, application/x-www-form-urlencoded, 413",
            "POST, /api/auth/register, multipart/form-data; boundary=x, 403",
            "PUT, /api/goals/1, application/x-www-form-urlencoded, 403"
    })
    void answersWithoutReadingTheForm(String method, String path, String contentType, String status) throws Exception {
        try (Socket socket = new Socket("localhost", port)) {
            socket.setSoTimeout(TIMEOUT_MILLIS);
            socket.getOutputStream().write("""
                    %s %s HTTP/1.1\r
                    Host: localhost\r
                    Content-Type: %s\r
                    Content-Length: 1000000\r
                    \r
                    """.formatted(method, path, contentType).getBytes(StandardCharsets.US_ASCII));

            var response = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            assertThat(response.readLine()).contains(status);
        }
    }
}
