package br.com.metas.habit;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface HabitDayRepository extends JpaRepository<HabitDay, Long> {

    /** Os dias depois que o hábito parou ficam guardados, mas não aparecem: mudar o último dia os traz de volta. */
    @Query("""
            select d from HabitDay d
            where d.habit in :habits and d.day between :first and :last
                and (d.habit.endDate is null or d.day <= d.habit.endDate)
            order by d.day
            """)
    List<HabitDay> findBetween(Collection<Habit> habits, LocalDate first, LocalDate last);

    /** Em um comando só, para um toque duplo não falhar nem marcar o dia duas vezes. */
    @Modifying
    @Query(nativeQuery = true, value = """
            insert into habit_day (habit_id, day) values (:habitId, :day)
            on conflict (habit_id, day) do nothing
            """)
    void mark(Long habitId, LocalDate day);

    @Modifying
    @Query("delete from HabitDay d where d.habit.id = :habitId and d.day = :day")
    void unmark(Long habitId, LocalDate day);
}
