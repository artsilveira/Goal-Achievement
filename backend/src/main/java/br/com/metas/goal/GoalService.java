package br.com.metas.goal;

import br.com.metas.goal.GoalDtos.Change;
import br.com.metas.goal.GoalDtos.ChangeKind;
import br.com.metas.goal.GoalDtos.EditedGoal;
import br.com.metas.goal.GoalDtos.EditedMeasure;
import br.com.metas.goal.GoalDtos.EditedStep;
import br.com.metas.goal.GoalDtos.EntryRequest;
import br.com.metas.goal.GoalDtos.EntryResult;
import br.com.metas.goal.GoalDtos.EntryView;
import br.com.metas.goal.GoalDtos.GoalSummary;
import br.com.metas.goal.GoalDtos.GoalView;
import br.com.metas.goal.GoalDtos.MeasureSummary;
import br.com.metas.goal.GoalDtos.MeasureView;
import br.com.metas.goal.GoalDtos.NewGoal;
import br.com.metas.goal.GoalDtos.RemovedItem;
import br.com.metas.goal.GoalDtos.StepView;
import br.com.metas.pace.Pace;
import br.com.metas.pace.PaceCalculator;
import br.com.metas.pace.Situation;
import br.com.metas.pace.StepsPace;
import br.com.metas.pace.StepsPaceCalculator;
import br.com.metas.user.AppUser;
import br.com.metas.user.AppUserRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class GoalService {

    /** Uma meta encerrada continua visível por um tempo, para dar para ver o resultado. */
    private static final int DAYS_VISIBLE_AFTER_DEADLINE = 90;

    private final GoalRepository goals;
    private final EntryRepository entries;
    private final StepRepository steps;
    private final AppUserRepository users;
    private final Clock clock;

    GoalService(GoalRepository goals, EntryRepository entries, StepRepository steps,
            AppUserRepository users, Clock clock) {
        this.goals = goals;
        this.entries = entries;
        this.steps = steps;
        this.users = users;
        this.clock = clock;
    }

    @Transactional
    GoalView create(String email, NewGoal newGoal) {
        AppUser owner = users.findByEmail(email).orElseThrow();
        Goal goal = new Goal(owner, newGoal.name(), newGoal.startDate(), newGoal.deadline());
        newGoal.measures().forEach(measure ->
                goal.addMeasure(measure.name(), measure.unit(), measure.startValue(), measure.targetValue()));
        newGoal.steps().forEach(goal::addStep);
        // Se a resposta se perdeu no caminho e a pessoa tentou de novo, vale a meta que já foi criada.
        return goals.findByUserEmailAndNameAndStartDateAndDeadline(
                        email, goal.getName(), goal.getStartDate(), goal.getDeadline()).stream()
                .filter(goal::hasSameContent)
                .findFirst()
                .map(existing -> find(email, existing.getId()))
                .orElseGet(() -> toView(goals.save(goal), List.of()));
    }

    @Transactional(readOnly = true)
    List<GoalSummary> list(String email) {
        List<Goal> visible = goals.findByUserEmailAndDeadlineGreaterThanEqualOrderById(
                email, oldestVisibleDeadline(today()));
        Map<Long, List<Entry>> entriesByMeasure = groupByMeasure(entries.findByMeasureGoalInOrderByEntryDate(visible));
        return visible.stream()
                .map(goal -> toSummary(goal, entriesByMeasure))
                .toList();
    }

    @Transactional(readOnly = true)
    GoalView find(String email, long goalId) {
        return goals.findByIdAndUserEmail(goalId, email)
                .map(goal -> toView(goal, entries.findByMeasureGoalInOrderByEntryDate(List.of(goal))))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Meta não encontrada."));
    }

    @Transactional
    GoalView edit(String email, long goalId, EditedGoal edited) {
        Goal goal = goals.findByIdAndUserEmail(goalId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Meta não encontrada."));
        if (goal.getSteps().isEmpty() != edited.steps().isEmpty()) {
            throw badRequest("O tipo da meta não pode mudar.");
        }
        checkNewDeadline(goal, edited.deadline());
        Map<Long, Measure> measuresById = goal.getMeasures().stream()
                .collect(Collectors.toMap(Measure::getId, Function.identity()));
        Map<Long, Step> stepsById = goal.getSteps().stream()
                .collect(Collectors.toMap(Step::getId, Function.identity()));
        checkIds(edited.measures().stream().map(EditedMeasure::id), measuresById.keySet());
        checkIds(edited.steps().stream().map(EditedStep::id), stepsById.keySet());
        checkRemoved(goal, edited);

        goal.edit(edited.name(), edited.deadline());
        goal.replaceMeasures(edited.measures().stream().map(item -> {
            Measure measure = item.id() == null ? new Measure(goal) : measuresById.get(item.id());
            measure.edit(item.name(), item.unit(), item.startValue(), item.targetValue());
            return measure;
        }).toList());
        goal.replaceSteps(edited.steps().stream().map(item -> {
            Step step = item.id() == null ? new Step(goal) : stepsById.get(item.id());
            step.rename(item.name());
            return step;
        }).toList());
        // Grava já, para os itens novos terem id na resposta.
        goals.flush();
        return find(email, goalId);
    }

    /** O prazo atual pode continuar como está, para dar para renomear uma meta encerrada. */
    private void checkNewDeadline(Goal goal, LocalDate deadline) {
        if (deadline.equals(goal.getDeadline())) {
            return;
        }
        if (deadline.isBefore(today())) {
            throw badRequest("O novo prazo não pode já ter passado.");
        }
        if (GoalDtos.isTooShort(goal.getStartDate(), deadline)) {
            throw badRequest(GoalDtos.TOO_SHORT);
        }
        if (GoalDtos.isTooLong(goal.getStartDate(), deadline)) {
            throw badRequest(GoalDtos.TOO_LONG);
        }
    }

    /** Um id que não é desta meta foi apagado em outra tela ou nem é da pessoa. */
    private static void checkIds(Stream<Long> sentIds, Set<Long> knownIds) {
        List<Long> existing = sentIds.filter(Objects::nonNull).toList();
        if (!knownIds.containsAll(existing) || Set.copyOf(existing).size() < existing.size()) {
            throw changedElsewhere();
        }
    }

    /**
     * Só apaga o que a pessoa viu ser apagado. Sem isto, uma tela aberta há mais tempo apagaria, sem
     * perguntar, uma medida criada ou registros feitos em outro aparelho.
     */
    private void checkRemoved(Goal goal, EditedGoal edited) {
        List<Long> keptMeasures = edited.measures().stream().map(EditedMeasure::id).toList();
        List<Long> keptSteps = edited.steps().stream().map(EditedStep::id).toList();
        Stream<RemovedItem> removedMeasures = goal.getMeasures().stream()
                .map(Measure::getId)
                .filter(id -> !keptMeasures.contains(id))
                .map(id -> new RemovedItem(id, entries.countByMeasureId(id)));
        Stream<RemovedItem> removedSteps = goal.getSteps().stream()
                .filter(step -> !keptSteps.contains(step.getId()))
                .map(step -> new RemovedItem(step.getId(), step.getCompletedOn() == null ? 0 : 1));
        if (!Stream.concat(removedMeasures, removedSteps).allMatch(edited.removed()::contains)) {
            throw changedElsewhere();
        }
    }

    private static ResponseStatusException changedElsewhere() {
        return badRequest("Esta meta mudou em outra tela. Abra de novo para editar.");
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    /** Não diz se a meta não existe ou é de outra pessoa. Repetir também dá certo. */
    @Transactional
    void delete(String email, long goalId) {
        goals.deleteByIdAndUserEmail(goalId, email);
    }

    @Transactional
    EntryResult register(String email, long measureId, LocalDate date, EntryRequest request) {
        long goalId = findGoalIdOfMeasure(email, measureId);
        Goal goal = goals.findByIdAndUserEmail(goalId, email).orElseThrow();
        if (date.isAfter(today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A data não pode ser no futuro.");
        }
        if (date.isBefore(goal.getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A data não pode ser antes do início da meta.");
        }

        Change change = date.equals(today()) ? changeToday(goal, measureId, request.value()) : null;
        entries.saveForDay(measureId, date, request.value(), request.note());
        return new EntryResult(find(email, goalId), change);
    }

    /** Apagar de novo não é erro: a resposta da primeira vez pode ter se perdido no caminho. */
    @Transactional
    GoalView deleteEntry(String email, long measureId, LocalDate date) {
        long goalId = findGoalIdOfMeasure(email, measureId);
        entries.deleteForDay(measureId, date);
        return find(email, goalId);
    }

    private long findGoalIdOfMeasure(String email, long measureId) {
        return goals.findIdByMeasureIdAndUserEmail(measureId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Medida não encontrada."));
    }

    @Transactional
    GoalView completeStep(String email, long stepId) {
        Step step = findStep(email, stepId);
        if (today().isBefore(step.getGoal().getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A meta ainda não começou.");
        }
        step.complete(today());
        return find(email, step.getGoal().getId());
    }

    @Transactional
    GoalView reopenStep(String email, long stepId) {
        Step step = findStep(email, stepId);
        step.reopen();
        return find(email, step.getGoal().getId());
    }

    private Step findStep(String email, long stepId) {
        return steps.findByIdAndGoalUserEmail(stepId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Etapa não encontrada."));
    }

    /** Ignora o que já estava registrado hoje, para corrigir um valor digitado errado não parecer uma queda. */
    private Change changeToday(Goal goal, long measureId, BigDecimal newValue) {
        Measure measure = goal.getMeasures().stream()
                .filter(candidate -> candidate.getId() == measureId)
                .findFirst().orElseThrow();
        List<Entry> entriesBeforeToday = entries.findByMeasureGoalInOrderByEntryDate(List.of(goal)).stream()
                .filter(entry -> entry.getMeasure().getId() == measureId && entry.getEntryDate().isBefore(today()))
                .toList();
        Pace previous = pace(measure, entriesBeforeToday);

        BigDecimal difference = newValue.subtract(previous.current());
        int direction = measure.getTargetValue().compareTo(measure.getStartValue());
        ChangeKind kind = switch (difference.signum() * direction) {
            case 1 -> ChangeKind.IMPROVED;
            case 0 -> ChangeKind.SAME;
            default -> ChangeKind.WORSE;
        };
        return new Change(kind, difference.abs(), previous.current(), previous.situation());
    }

    private GoalView toView(Goal goal, List<Entry> goalEntries) {
        Map<Long, List<Entry>> entriesByMeasure = groupByMeasure(goalEntries);
        List<MeasureView> measures = goal.getMeasures().stream()
                .map(measure -> toView(measure, entriesByMeasure.getOrDefault(measure.getId(), List.of())))
                .toList();
        List<StepView> steps = goal.getSteps().stream()
                .map(step -> new StepView(step.getId(), step.getName(), step.getCompletedOn()))
                .toList();
        StepsPace stepsPace = stepsPace(goal);
        return new GoalView(goal.getId(), goal.getName(), goal.getStartDate(), goal.getDeadline(), today(),
                situation(measures.stream().map(MeasureView::pace).toList(), stepsPace), measures, stepsPace, steps);
    }

    private MeasureView toView(Measure measure, List<Entry> measureEntries) {
        List<EntryView> history = measureEntries.stream()
                .map(entry -> new EntryView(entry.getEntryDate(), entry.getValue(), entry.getNote()))
                .toList();
        return new MeasureView(measure.getId(), measure.getName(), measure.getUnit(), measure.getStartValue(),
                measure.getTargetValue(), pace(measure, measureEntries), history);
    }

    private GoalSummary toSummary(Goal goal, Map<Long, List<Entry>> entriesByMeasure) {
        List<MeasureSummary> measures = goal.getMeasures().stream()
                .map(measure -> new MeasureSummary(measure.getId(), measure.getName(), measure.getUnit(),
                        measure.getTargetValue(),
                        pace(measure, entriesByMeasure.getOrDefault(measure.getId(), List.of()))))
                .toList();
        StepsPace stepsPace = stepsPace(goal);
        return new GoalSummary(goal.getId(), goal.getName(), goal.getStartDate(), goal.getDeadline(), today(),
                situation(measures.stream().map(MeasureSummary::pace).toList(), stepsPace), measures, stepsPace);
    }

    private Pace pace(Measure measure, List<Entry> measureEntries) {
        return PaceCalculator.calculate(measure.toPlan(), measureEntries.stream().map(Entry::toReading).toList(), today());
    }

    /** Null em metas de número. */
    private StepsPace stepsPace(Goal goal) {
        List<Step> steps = goal.getSteps();
        if (steps.isEmpty()) {
            return null;
        }
        List<LocalDate> completedOn = steps.stream().map(Step::getCompletedOn).filter(Objects::nonNull).toList();
        return StepsPaceCalculator.calculate(
                goal.getStartDate(), goal.getDeadline(), steps.size(), completedOn, today());
    }

    /** Com medidas, a meta vale pela mais atrasada e só é batida quando todas forem. */
    private static Situation situation(List<Pace> paces, StepsPace stepsPace) {
        if (stepsPace != null) {
            return stepsPace.situation();
        }
        return paces.stream()
                .filter(pace -> pace.situation() != Situation.REACHED)
                .min(Comparator.comparingDouble(pace -> pace.progress() - pace.elapsed()))
                .map(Pace::situation)
                .orElse(Situation.REACHED);
    }

    private static Map<Long, List<Entry>> groupByMeasure(List<Entry> goalEntries) {
        return goalEntries.stream().collect(Collectors.groupingBy(entry -> entry.getMeasure().getId()));
    }

    /** No gráfico do ano, toda meta que passou por este ano tem coluna, mesmo encerrada há muito tempo. */
    static LocalDate oldestVisibleDeadline(LocalDate today) {
        LocalDate startOfYear = today.withDayOfYear(1);
        LocalDate recentlyEnded = today.minusDays(DAYS_VISIBLE_AFTER_DEADLINE);
        return recentlyEnded.isBefore(startOfYear) ? recentlyEnded : startOfYear;
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
