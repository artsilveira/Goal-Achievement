package br.com.metas.goal;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface EntryRepository extends JpaRepository<Entry, Long> {

    /** Traz os registros de várias metas em uma consulta só, em vez de uma por medida (N+1). */
    List<Entry> findByMeasureGoalInOrderByEntryDate(Collection<Goal> goals);
}
