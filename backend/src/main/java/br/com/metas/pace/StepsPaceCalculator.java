package br.com.metas.pace;

import static java.time.temporal.ChronoUnit.DAYS;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/**
 * Responde "no ritmo em que estou, chego lá a tempo?" para uma meta de etapas.
 * Cada etapa tem um prazo, em intervalos iguais. Comparar a parte concluída com o tempo, como nos
 * números, marcaria atraso em quem está em dia, porque as etapas andam aos saltos.
 */
public final class StepsPaceCalculator {

    private static final double AHEAD_TOLERANCE = 0.04;
    private static final double DAYS_PER_WEEK = 7;

    private final LocalDate start;
    private final LocalDate deadline;
    private final int total;
    private final int completed;
    private final LocalDate today;

    private StepsPaceCalculator(LocalDate start, LocalDate deadline, int total, int completed, LocalDate today) {
        this.start = start;
        this.deadline = deadline;
        this.total = total;
        this.completed = completed;
        this.today = today;
    }

    /** @param completedOn as datas das etapas já concluídas, em qualquer ordem */
    public static StepsPace calculate(LocalDate start, LocalDate deadline, int total, List<LocalDate> completedOn,
            LocalDate today) {
        LocalDate lastCompletion = completedOn.stream().max(Comparator.naturalOrder()).orElse(null);
        return new StepsPaceCalculator(start, deadline, total, completedOn.size(), today).calculate(lastCompletion);
    }

    private StepsPace calculate(LocalDate lastCompletion) {
        Situation situation = situation();
        boolean active = situation == Situation.ON_PACE || situation == Situation.AHEAD || situation == Situation.BEHIND;
        int expected = (int) IntStream.rangeClosed(1, total).filter(step -> dueDate(step).isBefore(today)).count();
        LocalDate equivalentDate = equivalentDate(situation);

        return new StepsPace(
                completed,
                total,
                expected,
                active ? dueDate(completed + 1) : null,
                equivalentDate,
                DAYS.between(today, equivalentDate) / DAYS_PER_WEEK,
                situation,
                situation == Situation.REACHED ? lastCompletion : null);
    }

    private Situation situation() {
        if (today.isBefore(start)) {
            return Situation.NOT_STARTED;
        }
        if (completed == total) {
            return Situation.REACHED;
        }
        if (today.isAfter(deadline)) {
            return Situation.ENDED;
        }
        if (dueDate(completed + 1).isBefore(today)) {
            return Situation.BEHIND;
        }
        double progress = (double) completed / total;
        double elapsed = (double) DAYS.between(start, today) / DAYS.between(start, deadline);
        return progress - elapsed > AHEAD_TOLERANCE ? Situation.AHEAD : Situation.ON_PACE;
    }

    /** Entre o prazo da última etapa concluída e o da próxima, a pessoa está em dia, então a data acompanha hoje. */
    private LocalDate equivalentDate(Situation situation) {
        LocalDate lastDue = dueDate(completed);
        return switch (situation) {
            case BEHIND -> dueDate(completed + 1);
            case ON_PACE -> lastDue.isAfter(today) ? lastDue : today;
            case AHEAD, NOT_STARTED, REACHED, ENDED -> lastDue;
        };
    }

    /** O prazo da etapa 0 é o início, e o da última é o prazo da meta. */
    private LocalDate dueDate(int step) {
        return start.plusDays(Math.round((double) step / total * DAYS.between(start, deadline)));
    }
}
