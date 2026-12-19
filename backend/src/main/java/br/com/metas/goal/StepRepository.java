package br.com.metas.goal;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface StepRepository extends JpaRepository<Step, Long> {

    /** Recebe o email do dono para ninguém alcançar a etapa de outra pessoa. */
    Optional<Step> findByIdAndGoalUserEmail(Long id, String email);
}
