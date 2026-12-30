package br.com.metas.habit;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.metas.TestcontainersConfiguration;
import java.util.List;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/** Os dias marcados nas metas já estavam no site publicado quando os hábitos chegaram. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class MarkedDaysMigrationTest {

    private static final String SCHEMA = "antes_dos_habitos";

    @Autowired
    DataSource dataSource;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void goalsWithMarkedDaysBecomeHabits() {
        migrateTo("4");
        jdbc.execute("""
                set search_path to antes_dos_habitos;
                insert into app_user (email, password_hash) values ('ana@exemplo.com', 'sem-uso');
                insert into goal (user_id, name, start_date, deadline) values
                    (1, '12 livros', '2026-12-01', '2999-12-31'),
                    (1, 'Sem dias marcados', '2026-12-01', '2999-12-31'),
                    (1, 'Encerrada', '2020-01-01', '2020-12-31');
                insert into measure (goal_id, position, name, start_value, target_value) values
                    (1, 0, 'Livros', 0, 12), (2, 0, 'Outra', 0, 12);
                insert into entry (measure_id, entry_date, value) values
                    (1, '2026-12-21', 1), (1, '2026-12-22', 2), (2, '2026-12-22', 2);
                insert into step (goal_id, position, name, completed_on) values
                    (3, 0, 'Feita', '2020-02-01'), (3, 1, 'Não feita', null);
                insert into marked_day (goal_id, day) values
                    (1, '2026-12-20'), (1, '2026-12-21'), (3, '2020-03-01');
                set search_path to public;
                """);

        migrateTo("latest");

        assertThat(lines("""
                select concat_ws(' | ', name, goal_id, start_date, end_date) from %1$s.habit order by id"""))
                .containsExactly("12 livros | 1 | 2026-12-01", "Encerrada | 3 | 2020-01-01 | 2020-12-31");
        assertThat(lines("""
                select h.name || ' ' || d.day from %1$s.habit_day d join %1$s.habit h on h.id = d.habit_id
                order by h.id, d.day"""))
                .containsExactly("12 livros 2026-12-20", "12 livros 2026-12-21", "12 livros 2026-12-22",
                        "Encerrada 2020-02-01", "Encerrada 2020-03-01");
        assertThat(lines("select goal_id || ' ' || day from %1$s.marked_day order by id"))
                .containsExactly("1 2026-12-20", "1 2026-12-21", "3 2020-03-01");
    }

    private List<String> lines(String sql) {
        return jdbc.queryForList(sql.formatted(SCHEMA), String.class);
    }

    private void migrateTo(String version) {
        Flyway.configure().dataSource(dataSource).schemas(SCHEMA).target(version).load().migrate();
    }
}
