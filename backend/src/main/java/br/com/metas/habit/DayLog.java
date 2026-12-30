package br.com.metas.habit;

import br.com.metas.user.AppUser;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Humor e sono de um dia. Null é o que ainda não foi registrado. */
@Entity
class DayLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private AppUser user;

    private LocalDate day;

    private Integer mood;

    private BigDecimal sleepHours;

    protected DayLog() {}

    LocalDate getDay() {
        return day;
    }

    Integer getMood() {
        return mood;
    }

    BigDecimal getSleepHours() {
        return sleepHours;
    }
}
