package br.com.metas.goal;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface MarkedDayRepository extends JpaRepository<MarkedDay, Long> {

    List<MarkedDay> findByGoalInOrderByDay(Collection<Goal> goals);

    /** Em um comando só, para um toque duplo não falhar nem marcar o dia duas vezes. */
    @Modifying
    @Query(nativeQuery = true, value = """
            insert into marked_day (goal_id, day) values (:goalId, :day)
            on conflict (goal_id, day) do nothing
            """)
    void mark(Long goalId, LocalDate day);

    @Modifying
    @Query("delete from MarkedDay m where m.goal.id = :goalId and m.day = :day")
    void unmark(Long goalId, LocalDate day);
}
