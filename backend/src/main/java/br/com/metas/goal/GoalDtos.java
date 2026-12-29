package br.com.metas.goal;

import br.com.metas.pace.Pace;
import br.com.metas.pace.Situation;
import br.com.metas.pace.StepsPace;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Formatos que entram e saem pela API de metas. */
final class GoalDtos {

    private static final int MIN_DAYS = 28;
    /** Pega ano digitado pela metade, como 0027 no lugar de 2027. */
    private static final int MAX_YEARS = 50;

    private static final int MAX_MEASURES = 5;
    private static final int MAX_STEPS = 50;

    /** Pede uma letra, número, pontuação ou símbolo. Um texto colado pode ter só caracteres invisíveis. */
    private static final String VISIBLE = "(?s).*[\\p{L}\\p{N}\\p{P}\\p{S}].*";

    static final String TOO_SHORT = "O prazo precisa ser pelo menos 28 dias depois do início.";
    static final String TOO_LONG = "Confira as datas: a meta passaria de 50 anos.";

    private GoalDtos() {}

    record NewGoal(
            @NotNull(message = "Dê um nome para a meta.")
            @Pattern(regexp = VISIBLE, message = "Dê um nome para a meta.")
            @Size(max = 40, message = "O nome da meta pode ter até 40 caracteres.")
            String name,

            @NotNull(message = "Escolha a data de início.")
            LocalDate startDate,

            @NotNull(message = "Escolha o prazo.")
            LocalDate deadline,

            @Size(max = MAX_MEASURES, message = "A meta precisa ter de 1 a 5 medidas.")
            List<@NotNull(message = "Confira as medidas.") @Valid NewMeasure> measures,

            @Size(max = MAX_STEPS, message = "A meta pode ter até 50 etapas.")
            List<@NotNull(message = "Dê um nome para cada etapa.")
                    @Pattern(regexp = VISIBLE, message = "Dê um nome para cada etapa.")
                    @Size(max = 40, message = "O nome da etapa pode ter até 40 caracteres.") String> steps) {

        NewGoal {
            name = strip(name);
            measures = upToOneOverLimit(measures, MAX_MEASURES);
            steps = upToOneOverLimit(steps, MAX_STEPS).stream().map(GoalDtos::strip).toList();
        }

        @AssertTrue(message = "Escolha medidas ou etapas para a meta.")
        public boolean isEitherMeasuresOrSteps() {
            return measures.isEmpty() != steps.isEmpty();
        }

        @AssertTrue(message = TOO_SHORT)
        public boolean isLongEnough() {
            return startDate == null || deadline == null || !isTooShort(startDate, deadline);
        }

        @AssertTrue(message = TOO_LONG)
        public boolean isWithinMaxDuration() {
            return startDate == null || deadline == null || !isTooLong(startDate, deadline);
        }
    }

    record NewMeasure(
            @NotNull(message = "Dê um nome para a medida.")
            @Pattern(regexp = VISIBLE, message = "Dê um nome para a medida.")
            @Size(max = 40, message = "O nome da medida pode ter até 40 caracteres.")
            String name,

            @Size(max = 12, message = "A unidade pode ter até 12 caracteres.")
            String unit,

            @NotNull(message = "Digite o valor de partida.")
            @Digits(integer = 10, fraction = 2, message = "Use valores com até 2 casas decimais.")
            BigDecimal startValue,

            @NotNull(message = "Digite o alvo.")
            @Digits(integer = 10, fraction = 2, message = "Use valores com até 2 casas decimais.")
            BigDecimal targetValue) {

        NewMeasure {
            name = strip(name);
            unit = blankToNull(unit);
        }

        @AssertTrue(message = "O alvo precisa ser diferente da partida.")
        public boolean isTargetDifferentFromStart() {
            return startValue == null || targetValue == null || startValue.compareTo(targetValue) != 0;
        }
    }

    /**
     * A meta inteira como deve ficar. Item com id já existe e mantém o histórico, sem id é novo, e o que
     * for apagado vem em removed. As regras do prazo dependem do início, que não muda, e ficam no GoalService.
     */
    record EditedGoal(
            @NotNull(message = "Dê um nome para a meta.")
            @Pattern(regexp = VISIBLE, message = "Dê um nome para a meta.")
            @Size(max = 40, message = "O nome da meta pode ter até 40 caracteres.")
            String name,

            @NotNull(message = "Escolha o prazo.")
            LocalDate deadline,

            @Size(max = MAX_MEASURES, message = "A meta precisa ter de 1 a 5 medidas.")
            List<@NotNull(message = "Confira as medidas.") @Valid EditedMeasure> measures,

            @Size(max = MAX_STEPS, message = "A meta pode ter até 50 etapas.")
            List<@NotNull(message = "Confira as etapas.") @Valid EditedStep> steps,

            // Só traz itens que a meta tinha, então nunca passa de todas as medidas e etapas possíveis.
            @Size(max = MAX_MEASURES + MAX_STEPS, message = "Confira os dados e tente de novo.")
            List<RemovedItem> removed) {

        EditedGoal {
            name = strip(name);
            measures = upToOneOverLimit(measures, MAX_MEASURES);
            steps = upToOneOverLimit(steps, MAX_STEPS);
            removed = removed == null ? List.of() : removed;
        }

        @AssertTrue(message = "Escolha medidas ou etapas para a meta.")
        public boolean isEitherMeasuresOrSteps() {
            return measures.isEmpty() != steps.isEmpty();
        }
    }

    /** Medida ou etapa apagada, com quantos registros ou conclusões ela tinha na tela de quem a apagou. */
    record RemovedItem(Long id, long history) {}

    record EditedMeasure(
            Long id,

            @NotNull(message = "Dê um nome para a medida.")
            @Pattern(regexp = VISIBLE, message = "Dê um nome para a medida.")
            @Size(max = 40, message = "O nome da medida pode ter até 40 caracteres.")
            String name,

            @Size(max = 12, message = "A unidade pode ter até 12 caracteres.")
            String unit,

            @NotNull(message = "Digite o valor de partida.")
            @Digits(integer = 10, fraction = 2, message = "Use valores com até 2 casas decimais.")
            BigDecimal startValue,

            @NotNull(message = "Digite o alvo.")
            @Digits(integer = 10, fraction = 2, message = "Use valores com até 2 casas decimais.")
            BigDecimal targetValue) {

        EditedMeasure {
            name = strip(name);
            unit = blankToNull(unit);
        }

        @AssertTrue(message = "O alvo precisa ser diferente da partida.")
        public boolean isTargetDifferentFromStart() {
            return startValue == null || targetValue == null || startValue.compareTo(targetValue) != 0;
        }
    }

    record EditedStep(
            Long id,

            @NotNull(message = "Dê um nome para cada etapa.")
            @Pattern(regexp = VISIBLE, message = "Dê um nome para cada etapa.")
            @Size(max = 40, message = "O nome da etapa pode ter até 40 caracteres.")
            String name) {

        EditedStep {
            name = strip(name);
        }
    }

    /** A meta na lista, sem os registros, que somariam centenas de linhas por ano em cada medida. */
    record GoalSummary(long id, String name, LocalDate startDate, LocalDate deadline, LocalDate today,
            Situation situation, List<MeasureSummary> measures, StepsPace stepsPace) {}

    record MeasureSummary(long id, String name, String unit, BigDecimal targetValue, Pace pace) {}

    /** Em metas de número, stepsPace é null e steps é vazia. Em metas de etapas, measures é vazia. */
    record GoalView(long id, String name, LocalDate startDate, LocalDate deadline, LocalDate today,
            Situation situation, List<MeasureView> measures, StepsPace stepsPace, List<StepView> steps) {}

    /** A data é null enquanto a etapa não for concluída. */
    record StepView(long id, String name, LocalDate completedOn) {}

    /** Registros em ordem de data. */
    record MeasureView(long id, String name, String unit, BigDecimal startValue, BigDecimal targetValue,
            Pace pace, List<EntryView> entries) {}

    record EntryView(LocalDate date, BigDecimal value, String note) {}

    record EntryRequest(
            @NotNull(message = "Digite o valor.")
            @Digits(integer = 10, fraction = 2, message = "Use valores com até 2 casas decimais.")
            BigDecimal value,

            @Size(max = 80, message = "A observação pode ter até 80 caracteres.")
            String note) {

        EntryRequest {
            note = blankToNull(note);
        }
    }

    enum ChangeKind { IMPROVED, SAME, WORSE }

    /** Compara o novo valor com o valor atual de antes dele. A diferença é sempre positiva. */
    record Change(ChangeKind kind, BigDecimal amount, BigDecimal previousCurrent, Situation previousSituation) {}

    /** A mudança é null quando o registro é de um dia passado. */
    record EntryResult(GoalView goal, Change change) {}

    /**
     * Dias dedicados à meta, em ordem. Os de registro ou etapa concluída vêm à parte, porque só se desfazem
     * na tela da meta. O mesmo dia pode estar nas duas listas.
     */
    record GoalFrequency(long id, String name, LocalDate startDate, LocalDate today,
            List<LocalDate> markedDays, List<LocalDate> registeredDays) {}

    static boolean isTooShort(LocalDate startDate, LocalDate deadline) {
        return deadline.isBefore(startDate.plusDays(MIN_DAYS));
    }

    static boolean isTooLong(LocalDate startDate, LocalDate deadline) {
        return deadline.isAfter(startDate.plusYears(MAX_YEARS));
    }

    /** Tira também o caractere nulo, que o PostgreSQL não aceita em textos. */
    private static String strip(String text) {
        return text == null ? null : text.replace("\0", "").strip();
    }

    /**
     * Guarda até um item além do limite, o que já basta para o @Size recusar a lista. Assim a validação
     * não confere, item por item, uma lista enorme enviada de propósito.
     */
    private static <T> List<T> upToOneOverLimit(List<T> items, int limit) {
        return items == null ? List.of() : items.stream().limit(limit + 1L).toList();
    }

    /** Para textos opcionais: um campo deixado em branco vale como não preenchido. */
    private static String blankToNull(String text) {
        String stripped = strip(text);
        return stripped == null || stripped.isEmpty() ? null : stripped;
    }
}
