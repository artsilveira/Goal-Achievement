package br.com.metas.config;

import br.com.metas.user.AppUser;
import br.com.metas.user.AppUserRepository;
import br.com.metas.user.LoginAttemptLimiter;
import br.com.metas.user.LoginRateLimitFilter;
import org.springframework.boot.session.autoconfigure.DefaultCookieSerializerCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;

@Configuration
public class SecurityConfig {

    private static final String LOGIN_PATH = "/api/auth/login";

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, LoginAttemptLimiter limiter) {
        return http
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers("/api/auth/register", LOGIN_PATH).permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll())
                .formLogin(form -> form
                        .loginProcessingUrl(LOGIN_PATH)
                        .usernameParameter("email")
                        .successHandler((request, response, authentication) -> {
                            limiter.clear(authentication.getName());
                            response.setStatus(HttpStatus.NO_CONTENT.value());
                        })
                        .failureHandler((request, response, exception) -> {
                            if (exception instanceof InternalAuthenticationServiceException) {
                                // A senha nem chegou a ser conferida, então a tentativa não conta para o bloqueio.
                                limiter.refund(AppUser.normalizeEmail(request.getParameter("email")));
                                ProblemResponse.write(response, HttpStatus.SERVICE_UNAVAILABLE,
                                        "Não foi possível entrar agora. Tente de novo em instantes.");
                            } else {
                                ProblemResponse.write(response, HttpStatus.UNAUTHORIZED, "Email ou senha incorretos.");
                            }
                        }))
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                // Sem isto, cada visita sem login criaria uma sessão no banco só para guardar o endereço pedido.
                .requestCache(cache -> cache.disable())
                // O React lê o token do cookie XSRF-TOKEN e o devolve em um cabeçalho.
                .csrf(csrf -> csrf.spa())
                .addFilterBefore(new LoginRateLimitFilter(LOGIN_PATH, limiter),
                        UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    UserDetailsService userDetailsService(AppUserRepository users) {
        return typedEmail -> users.findByEmail(AppUser.normalizeEmail(typedEmail))
                .map(user -> User.withUsername(user.getEmail()).password(user.getPasswordHash()).roles("USER").build())
                .orElseThrow(() -> new UsernameNotFoundException("Email não cadastrado"));
    }

    /**
     * Sem base64, o cookie traz o código da sessão como ele é. Com base64, daria para esconder nele um
     * caractere nulo, que o PostgreSQL recusa. Fora do base64, o Tomcat já barra esse caractere.
     */
    @Bean
    DefaultCookieSerializerCustomizer sessionCookieWithoutBase64() {
        return serializer -> serializer.setUseBase64Encoding(false);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
