package br.com.metas.pace;

import static java.time.temporal.ChronoUnit.DAYS;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/**
 * Responde "no ritmo em que estou, chego lá a tempo?" para uma medida.
 * As fórmulas e os limites estão na seção 3 do documento do projeto.
 */
public final class PaceCalculator {

    private static final int RECENT_DAYS = 28;
    private static final double ON_PACE_TOLERANCE = 0.04;
    private static final double DAYS_PER_MONTH = 30.44;
    private static final int MIN_DAYS_FOR_PROJECTION = 28;
    private static final int MIN_READINGS_FOR_PROJECTION = 2;
    private static final int MIN_DAYS_LEFT_FOR_MONTHLY = 30;
    private static final int NO_ENTRIES_DAYS = 30;
    private static final int LASTING_DROP_DAYS = 21;
    private static final int LASTING_DROP_READINGS = 3;
    private static final int STALLED_DAYS = 42;

    private final MeasurePlan plan;
    private final List<Reading> readings;
    private final LocalDate today;
    /** Ordena do pior para o melhor, no sentido da partida para o alvo. */
    private final Comparator<BigDecimal> worstToBest;

    private PaceCalculator(MeasurePlan plan, List<Reading> readings, LocalDate today) {
        this.plan = plan;
        this.readings = readings.stream().sorted(Comparator.comparing(Reading::date)).toList();
        this.today = today;
        boolean ascending = plan.targetValue().compareTo(plan.startValue()) > 0;
        this.worstToBest = ascending ? Comparator.naturalOrder() : Comparator.reverseOrder();
    }

    public static Pace calculate(MeasurePlan plan, List<Reading> readings, LocalDate today) {
        return new PaceCalculator(plan, readings, today).calculate();
    }

    private Pace calculate() {
        double start = plan.startValue().doubleValue();
        double distance = plan.targetValue().doubleValue() - start;
        long duration = DAYS.between(plan.start(), plan.deadline());
        long daysSinceStart = DAYS.between(plan.start(), today);
        long daysLeft = DAYS.between(today, plan.deadline());

        BigDecimal current = currentValue();
        double progress = (current.doubleValue() - start) / distance;
        double elapsed = Math.clamp((double) daysSinceStart / duration, 0, 1);
        double expected = start + distance * elapsed;
        LocalDate reachedOn = reachedOn();
        Situation situation = situation(progress, elapsed, reachedOn);
        boolean active = situation == Situation.ON_PACE || situation == Situation.AHEAD || situation == Situation.BEHIND;

        Double projection = null;
        if (active && daysSinceStart >= MIN_DAYS_FOR_PROJECTION && progress > 0
                && readings.size() >= MIN_READINGS_FOR_PROJECTION) {
            projection = start + (current.doubleValue() - start) / elapsed;
        }
        Double perMonth = null;
        if (active && daysLeft >= MIN_DAYS_LEFT_FOR_MONTHLY) {
            perMonth = (plan.targetValue().doubleValue() - current.doubleValue()) / (daysLeft / DAYS_PER_MONTH);
        }
        BestValue best = bestValue();
        // Uma queda depois do fim não desfaz o que foi alcançado.
        boolean finished = situation == Situation.REACHED || situation == Situation.ENDED;
        double shownProgress = finished ? (best.value().doubleValue() - start) / distance : progress;
        ActiveNotice notice = active ? notice(best) : ActiveNotice.NONE;

        return new Pace(
                current,
                best.value(),
                progress,
                elapsed,
                expected,
                (current.doubleValue() - expected) * Math.signum(distance),
                projection,
                perMonth,
                plan.start().plusDays(Math.round(Math.clamp(shownProgress, 0, 1) * duration)),
                (progress - elapsed) * duration / 7,
                situation,
                reachedOn,
                notice.kind(),
                notice.since());
    }

    /** Usa o melhor dos últimos dias, e não o último, para um dia ruim não mudar o ritmo. */
    private BigDecimal currentValue() {
        if (readings.isEmpty()) {
            return plan.startValue();
        }
        LocalDate recentSince = today.minusDays(RECENT_DAYS);
        return readings.stream()
                .filter(reading -> !reading.date().isBefore(recentSince))
                .map(Reading::value)
                .max(worstToBest)
                .orElse(readings.getLast().value());
    }

    private LocalDate reachedOn() {
        return readings.stream()
                .filter(reading -> worstToBest.compare(reading.value(), plan.targetValue()) >= 0)
                .map(Reading::date)
                .findFirst()
                .orElse(null);
    }

    private Situation situation(double progress, double elapsed, LocalDate reachedOn) {
        if (today.isBefore(plan.start())) {
            return Situation.NOT_STARTED;
        }
        if (reachedOn != null) {
            return Situation.REACHED;
        }
        if (today.isAfter(plan.deadline())) {
            return Situation.ENDED;
        }
        double gap = progress - elapsed;
        if (Math.abs(gap) <= ON_PACE_TOLERANCE) {
            return Situation.ON_PACE;
        }
        return gap > 0 ? Situation.AHEAD : Situation.BEHIND;
    }

    /** A partida conta como o valor do dia de início. */
    private BestValue bestValue() {
        BestValue best = new BestValue(plan.startValue(), plan.start(), plan.start());
        for (Reading reading : readings) {
            int comparison = worstToBest.compare(reading.value(), best.value());
            if (comparison > 0) {
                best = new BestValue(reading.value(), reading.date(), reading.date());
            } else if (comparison == 0) {
                best = new BestValue(best.value(), best.firstDate(), reading.date());
            }
        }
        return best;
    }

    private ActiveNotice notice(BestValue best) {
        LocalDate lastEntry = readings.isEmpty() ? plan.start() : readings.getLast().date();
        if (daysUntilToday(lastEntry) >= NO_ENTRIES_DAYS) {
            return new ActiveNotice(Notice.NO_ENTRIES, lastEntry);
        }
        List<Reading> afterBest = readings.stream()
                .filter(reading -> reading.date().isAfter(best.lastDate()))
                .toList();
        if (afterBest.size() >= LASTING_DROP_READINGS
                && daysUntilToday(afterBest.getFirst().date()) >= LASTING_DROP_DAYS) {
            return new ActiveNotice(Notice.LASTING_DROP, afterBest.getFirst().date());
        }
        if (daysUntilToday(best.firstDate()) >= STALLED_DAYS) {
            return new ActiveNotice(Notice.STALLED, best.firstDate());
        }
        return ActiveNotice.NONE;
    }

    private long daysUntilToday(LocalDate date) {
        return DAYS.between(date, today);
    }

    /** Primeira e última vez em que o melhor valor apareceu. */
    private record BestValue(BigDecimal value, LocalDate firstDate, LocalDate lastDate) {}

    private record ActiveNotice(Notice kind, LocalDate since) {
        static final ActiveNotice NONE = new ActiveNotice(Notice.NONE, null);
    }
}
