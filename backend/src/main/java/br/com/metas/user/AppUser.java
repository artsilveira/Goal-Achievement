package br.com.metas.user;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.util.Locale;

@Entity
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String email;

    private String passwordHash;

    protected AppUser() {}

    public AppUser(String email, String passwordHash) {
        this.email = normalizeEmail(email);
        this.passwordHash = passwordHash;
    }

    /**
     * O teclado do celular costuma pôr maiúscula no começo e espaço no fim. O trim() também tira
     * caracteres invisíveis, como o Spring faz no login: sem ele, o limite de tentativas contaria
     * "ana@exemplo.com" e o mesmo email com um desses caracteres como pessoas diferentes. O caractere
     * nulo sai de qualquer posição, porque o PostgreSQL recusa a consulta inteira por causa dele.
     */
    public static String normalizeEmail(String email) {
        return email == null ? "" : email.replace("\0", "").trim().strip().toLowerCase(Locale.ROOT);
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }
}
