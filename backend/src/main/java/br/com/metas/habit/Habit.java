package br.com.metas.habit;

import br.com.metas.user.AppUser;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.time.LocalDate;

/** O que a pessoa faz no dia a dia. Cada dia foi feito ou não foi, sem valor. */
@Entity
class Habit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private AppUser user;

    /** Null quando o hábito não serve a uma meta. Só o id basta: o ritmo da meta não depende do hábito. */
    private Long goalId;

    private String name;

    private LocalDate startDate;

    /** Último dia de acompanhamento. Null enquanto o hábito continuar. */
    private LocalDate endDate;

    protected Habit() {}

    Habit(AppUser user, String name, Long goalId, LocalDate startDate) {
        this.user = user;
        this.name = name;
        this.goalId = goalId;
        this.startDate = startDate;
    }

    void edit(String name, Long goalId, LocalDate endDate) {
        this.name = name;
        this.goalId = goalId;
        this.endDate = endDate;
    }

    Long getId() {
        return id;
    }

    Long getGoalId() {
        return goalId;
    }

    String getName() {
        return name;
    }

    LocalDate getStartDate() {
        return startDate;
    }

    LocalDate getEndDate() {
        return endDate;
    }
}
