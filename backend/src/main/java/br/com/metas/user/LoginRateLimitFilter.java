package br.com.metas.user;

import br.com.metas.config.ProblemResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/** Age antes da conferência da senha e trata igual emails cadastrados e desconhecidos. */
public class LoginRateLimitFilter extends OncePerRequestFilter {

    private final RequestMatcher loginRequest;
    private final LoginAttemptLimiter limiter;

    public LoginRateLimitFilter(String loginPath, LoginAttemptLimiter limiter) {
        this.loginRequest = PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, loginPath);
        this.limiter = limiter;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !loginRequest.matches(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!limiter.allowAttempt(AppUser.normalizeEmail(request.getParameter("email")))) {
            ProblemResponse.write(response, HttpStatus.TOO_MANY_REQUESTS,
                    "Muitas tentativas. Tente de novo em 15 minutos.");
            return;
        }
        chain.doFilter(request, response);
    }
}
