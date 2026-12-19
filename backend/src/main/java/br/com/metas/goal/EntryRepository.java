package br.com.metas.goal;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface EntryRepository extends JpaRepository<Entry, Long> {

    /** Traz os registros de várias metas em uma consulta só, em vez de uma por medida (N+1). */
    List<Entry> findByMeasureGoalInOrderByEntryDate(Collection<Goal> goals);

    long countByMeasureId(Long measureId);

    @Modifying(clearAutomatically = true)
    @Query("delete from Entry e where e.measure.id = :measureId and e.entryDate = :date")
    void deleteForDay(Long measureId, LocalDate date);

    /**
     * Cria ou substitui o registro do dia em um comando só. Procurar antes e gravar depois
     * falharia quando dois envios iguais chegassem juntos, como em um toque duplo.
     */
    @Modifying(clearAutomatically = true)
    @Query(nativeQuery = true, value = """
            insert into entry (measure_id, entry_date, value, note)
            values (:measureId, :date, :value, cast(:note as varchar))
            on conflict (measure_id, entry_date) do update set value = excluded.value, note = excluded.note
            """)
    void saveForDay(Long measureId, LocalDate date, BigDecimal value, String note);
}
