package br.com.metas.goal;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.time.LocalDate;

/** Um dia dedicado à meta, marcado sem valor. Serve só à frequência e não muda o ritmo. */
@Entity
class MarkedDay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Goal goal;

    private LocalDate day;

    protected MarkedDay() {}

    Goal getGoal() {
        return goal;
    }

    LocalDate getDay() {
        return day;
    }
}
