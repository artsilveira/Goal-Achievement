package br.com.metas.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Cadastro e conta atual. Entrar e sair ficam com o Spring Security, em SecurityConfig. */
@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptLimiter limiter;
    private final boolean registrationOpen;

    AuthController(AppUserRepository users, PasswordEncoder passwordEncoder, LoginAttemptLimiter limiter,
            @Value("${metas.registration-open}") boolean registrationOpen) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.limiter = limiter;
        this.registrationOpen = registrationOpen;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody Registration registration) {
        if (!registrationOpen) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "O cadastro está fechado. Só entra quem já tem conta.");
        }
        try {
            users.save(new AppUser(registration.email(), passwordEncoder.encode(registration.password())));
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma conta com este email.", e);
        }
        // Quem tentou entrar várias vezes antes de ter conta não pode ficar bloqueado logo depois de criá-la.
        limiter.clear(registration.email());
    }

    @GetMapping("/me")
    CurrentUser me(Principal principal) {
        return new CurrentUser(principal.getName());
    }

    record CurrentUser(String email) {}

    record Registration(
            @NotEmpty(message = "Digite seu email.")
            @Email(message = "Digite um email válido.")
            @Size(max = 254, message = "Este email é longo demais.")
            String email,

            @NotNull(message = "Digite uma senha.")
            @Size(min = 8, message = "A senha precisa ter pelo menos 8 caracteres.")
            String password) {

        private static final int BCRYPT_MAX_BYTES = 72;

        Registration {
            email = AppUser.normalizeEmail(email);
        }

        @AssertTrue(message = "Esta senha é longa demais.")
        public boolean isPasswordWithinLimit() {
            return password == null || password.getBytes(StandardCharsets.UTF_8).length <= BCRYPT_MAX_BYTES;
        }
    }
}
