package br.com.metas.habit;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Toda busca recebe o email do dono, para ninguém alcançar o hábito de outra pessoa. */
interface HabitRepository extends JpaRepository<Habit, Long> {

    List<Habit> findByUserEmailOrderById(String email);

    @Query("""
            select h from Habit h
            where h.user.email = :email and h.startDate <= :last and (h.endDate is null or h.endDate >= :first)
            order by h.id
            """)
    List<Habit> findByUserEmailBetween(String email, LocalDate first, LocalDate last);

    Optional<Habit> findByIdAndUserEmail(Long id, String email);

    /** Sem meta, goalId é null, e o Spring Data busca por "is null". */
    Optional<Habit> findFirstByUserEmailAndNameAndGoalIdAndStartDateAndEndDateIsNull(
            String email, String name, Long goalId, LocalDate startDate);

    void deleteByIdAndUserEmail(Long id, String email);

    @Query("select count(g) > 0 from Goal g where g.id = :goalId and g.user.email = :email")
    boolean ownsGoal(String email, Long goalId);
}
