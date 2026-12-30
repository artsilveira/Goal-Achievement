package br.com.metas.habit;

import br.com.metas.config.CleanText;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Formatos que entram e saem pela API de hábitos, humor e sono. */
final class HabitDtos {

    private static final String INVALID_MOOD = "Escolha um dos 5 humores.";
    private static final String INVALID_SLEEP = "Digite de 0 a 24 horas de sono.";

    private HabitDtos() {}

    record NewHabit(
            @NotNull(message = "Dê um nome para o hábito.")
            @Pattern(regexp = CleanText.VISIBLE, message = "Dê um nome para o hábito.")
            @Size(max = 40, message = "O nome do hábito pode ter até 40 caracteres.")
            String name,

            Long goalId,

            @NotNull(message = "Escolha a data de início.")
            LocalDate startDate) {

        NewHabit {
            name = CleanText.strip(name);
        }
    }

    /** O hábito inteiro como deve ficar. O início não muda. */
    record EditedHabit(
            @NotNull(message = "Dê um nome para o hábito.")
            @Pattern(regexp = CleanText.VISIBLE, message = "Dê um nome para o hábito.")
            @Size(max = 40, message = "O nome do hábito pode ter até 40 caracteres.")
            String name,

            Long goalId,

            LocalDate endDate) {

        EditedHabit {
            name = CleanText.strip(name);
        }
    }

    /** Os dias feitos vêm em ordem, só os do período pedido. */
    record HabitView(long id, String name, Long goalId, LocalDate startDate, LocalDate endDate, LocalDate today,
            List<LocalDate> days) {}

    record DayView(LocalDate day, Integer mood, BigDecimal sleepHours) {}

    record MonthView(List<HabitView> habits, List<DayView> days) {}

    /** Null limpa o registro do dia. */
    record MoodRequest(@Min(value = 1, message = INVALID_MOOD) @Max(value = 5, message = INVALID_MOOD) Integer level) {}

    /** Null limpa o registro do dia. */
    record SleepRequest(
            @DecimalMin(value = "0", message = INVALID_SLEEP)
            @DecimalMax(value = "24", message = INVALID_SLEEP)
            @Digits(integer = 2, fraction = 1, message = INVALID_SLEEP)
            BigDecimal hours) {}
}
