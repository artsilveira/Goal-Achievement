package br.com.metas.goal;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.time.LocalDate;

@Entity
class Step {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Goal goal;

    private int position;

    private String name;

    /** Null enquanto a etapa não for concluída. */
    private LocalDate completedOn;

    protected Step() {}

    Step(Goal goal, int position, String name) {
        this.goal = goal;
        this.position = position;
        this.name = name;
    }

    /** Um envio repetido depois da meia-noite não pode trocar a data da primeira conclusão. */
    void complete(LocalDate today) {
        if (completedOn == null) {
            completedOn = today;
        }
    }

    void reopen() {
        completedOn = null;
    }

    Goal getGoal() {
        return goal;
    }

    Long getId() {
        return id;
    }

    String getName() {
        return name;
    }

    LocalDate getCompletedOn() {
        return completedOn;
    }
}
