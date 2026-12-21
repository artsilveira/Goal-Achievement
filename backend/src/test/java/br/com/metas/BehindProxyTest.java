package br.com.metas;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/**
 * Na hospedagem, quem atende o HTTPS é um proxy, que repassa o pedido ao app em HTTP com o cabeçalho
 * X-Forwarded-Proto. Usa o servidor de verdade porque é o Tomcat quem lê esse cabeçalho.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class BehindProxyTest {

    private static final String PASSWORD = "senha-de-teste";

    @LocalServerPort
    int port;

    private final HttpClient client = HttpClient.newHttpClient();

    @Test
    void marksCookiesAsSecureBehindHttps() throws Exception {
        HttpResponse<String> login = registerAndLogIn(true);

        assertThat(login.statusCode()).isEqualTo(204);
        assertThat(cookie(login, "SESSION")).contains("Secure", "HttpOnly", "Max-Age=34560000");
        assertThat(cookie(login, "XSRF-TOKEN")).contains("Secure");
        assertThat(login.headers().firstValue("Strict-Transport-Security")).isPresent();
    }

    @Test
    void worksWithoutHttpsDuringDevelopment() throws Exception {
        HttpResponse<String> login = registerAndLogIn(false);

        assertThat(login.statusCode()).isEqualTo(204);
        assertThat(cookie(login, "SESSION")).doesNotContain("Secure");
    }

    private HttpResponse<String> registerAndLogIn(boolean https) throws Exception {
        String email = "ana-" + UUID.randomUUID() + "@exemplo.com";
        HttpResponse<String> first = send(request("/api/auth/me", https).GET());
        String token = cookie(first, "XSRF-TOKEN").split(";")[0].substring("XSRF-TOKEN=".length());

        HttpResponse<String> registered = send(request("/api/auth/register", https)
                .header("Content-Type", "application/json")
                .header("Cookie", "XSRF-TOKEN=" + token)
                .header("X-XSRF-TOKEN", token)
                .POST(HttpRequest.BodyPublishers.ofString("""
                        {"email": "%s", "password": "%s"}""".formatted(email, PASSWORD))));
        assertThat(registered.statusCode()).isEqualTo(201);

        String form = "email=" + URLEncoder.encode(email, StandardCharsets.UTF_8) + "&password=" + PASSWORD;
        return send(request("/api/auth/login", https)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("Cookie", "XSRF-TOKEN=" + token)
                .header("X-XSRF-TOKEN", token)
                .POST(HttpRequest.BodyPublishers.ofString(form)));
    }

    private HttpRequest.Builder request(String path, boolean https) {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
        return https ? builder.header("X-Forwarded-Proto", "https") : builder;
    }

    private HttpResponse<String> send(HttpRequest.Builder builder) throws Exception {
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String cookie(HttpResponse<String> response, String name) {
        List<String> cookies = response.headers().allValues("Set-Cookie");
        return cookies.stream().filter(cookie -> cookie.startsWith(name + "=")).findFirst().orElseThrow();
    }
}
