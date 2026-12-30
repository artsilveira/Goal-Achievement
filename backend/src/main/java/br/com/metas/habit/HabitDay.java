package br.com.metas.habit;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.time.LocalDate;

/** Um dia em que o hábito foi feito. */
@Entity
class HabitDay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Habit habit;

    private LocalDate day;

    protected HabitDay() {}

    Habit getHabit() {
        return habit;
    }

    LocalDate getDay() {
        return day;
    }
}
