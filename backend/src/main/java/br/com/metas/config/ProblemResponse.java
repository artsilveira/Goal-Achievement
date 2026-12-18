package br.com.metas.config;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;

/** Escreve um ProblemDetail a partir dos filtros de segurança, que rodam antes dos controllers. */
public final class ProblemResponse {

    private ProblemResponse() {}

    /** O texto vem sempre do próprio código, por isso não precisa de escape. */
    public static void write(HttpServletResponse response, HttpStatus status, String detail) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("""
                {"status": %d, "detail": "%s"}""".formatted(status.value(), detail));
    }
}
