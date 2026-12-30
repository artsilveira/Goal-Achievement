package br.com.metas.habit;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface DayLogRepository extends JpaRepository<DayLog, Long> {

    List<DayLog> findByUserEmailAndDayBetweenOrderByDay(String email, LocalDate first, LocalDate last);

    /** Muda só o humor, para não apagar o sono salvo ao mesmo tempo. Null limpa. */
    @Modifying
    @Query(nativeQuery = true, value = """
            insert into day_log (user_id, day, mood)
            select id, :day, cast(:mood as integer) from app_user where email = :email
            on conflict (user_id, day) do update set mood = excluded.mood
            """)
    void saveMood(String email, LocalDate day, Integer mood);

    /** Muda só o sono, pelo mesmo motivo. */
    @Modifying
    @Query(nativeQuery = true, value = """
            insert into day_log (user_id, day, sleep_hours)
            select id, :day, cast(:hours as numeric) from app_user where email = :email
            on conflict (user_id, day) do update set sleep_hours = excluded.sleep_hours
            """)
    void saveSleep(String email, LocalDate day, BigDecimal hours);
}
