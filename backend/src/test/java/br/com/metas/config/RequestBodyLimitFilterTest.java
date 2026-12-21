package br.com.metas.config;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.servlet.FilterChain;
import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestBodyLimitFilterTest {

    private final RequestBodyLimitFilter filter = new RequestBodyLimitFilter();

    @Test
    void readsBodyWithoutLengthUpToTheLimit() {
        assertThatCode(() -> filter.doFilter(sentInParts(RequestBodyLimitFilter.MAX_BYTES),
                new MockHttpServletResponse(), readWholeBody())).doesNotThrowAnyException();
    }

    @Test
    void stopsReadingBodyWithoutLengthOverTheLimit() {
        assertThatThrownBy(() -> filter.doFilter(sentInParts(RequestBodyLimitFilter.MAX_BYTES + 1),
                new MockHttpServletResponse(), readWholeBody())).isInstanceOf(IOException.class);
    }

    /** No envio em partes, o tamanho não vem no cabeçalho. */
    private static MockHttpServletRequest sentInParts(int size) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/goals") {
            @Override
            public int getContentLength() {
                return -1;
            }
        };
        request.setContent(new byte[size]);
        return request;
    }

    private static FilterChain readWholeBody() {
        return (request, response) -> request.getInputStream().readAllBytes();
    }
}
