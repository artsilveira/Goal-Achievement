package br.com.metas.goal;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Toda busca recebe o email do dono, para ninguém alcançar a meta de outra pessoa. */
interface GoalRepository extends JpaRepository<Goal, Long> {

    void deleteByIdAndUserEmail(Long id, String email);

    @EntityGraph(attributePaths = "measures")
    Optional<Goal> findByIdAndUserEmail(Long id, String email);

    @Query("select m.goal.id from Measure m where m.id = :measureId and m.goal.user.email = :email")
    Optional<Long> findIdByMeasureIdAndUserEmail(Long measureId, String email);

    @EntityGraph(attributePaths = "measures")
    List<Goal> findByUserEmailAndDeadlineGreaterThanEqualOrderById(String email, LocalDate deadline);

    @EntityGraph(attributePaths = "measures")
    List<Goal> findByUserEmailAndStartDateLessThanEqualAndDeadlineGreaterThanEqualOrderById(
            String email, LocalDate latestStart, LocalDate earliestDeadline);

    @EntityGraph(attributePaths = "measures")
    List<Goal> findByUserEmailAndNameAndStartDateAndDeadline(
            String email, String name, LocalDate startDate, LocalDate deadline);
}
