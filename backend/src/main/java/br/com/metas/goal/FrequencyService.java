package br.com.metas.goal;

import br.com.metas.goal.GoalDtos.GoalFrequency;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Em quais dias a pessoa se dedicou a cada meta, tenha ou não avançado nela. */
@Service
class FrequencyService {

    private final GoalRepository goals;
    private final EntryRepository entries;
    private final MarkedDayRepository markedDays;
    private final Clock clock;

    FrequencyService(GoalRepository goals, EntryRepository entries, MarkedDayRepository markedDays, Clock clock) {
        this.goals = goals;
        this.entries = entries;
        this.markedDays = markedDays;
        this.clock = clock;
    }

    /** Só as metas em andamento. */
    @Transactional(readOnly = true)
    List<GoalFrequency> list(String email) {
        LocalDate today = today();
        List<Goal> inProgress = goals.findByUserEmailAndStartDateLessThanEqualAndDeadlineGreaterThanEqualOrderById(
                email, today, today);
        Map<Long, List<LocalDate>> markedByGoal = markedDays.findByGoalInOrderByDay(inProgress).stream()
                .collect(Collectors.groupingBy(marked -> marked.getGoal().getId(),
                        Collectors.mapping(MarkedDay::getDay, Collectors.toList())));
        Map<Long, List<LocalDate>> entryDaysByGoal =
                entries.findByMeasureGoalInOrderByEntryDate(inProgress).stream()
                        .collect(Collectors.groupingBy(entry -> entry.getMeasure().getGoal().getId(),
                                Collectors.mapping(Entry::getEntryDate, Collectors.toList())));
        return inProgress.stream()
                .map(goal -> new GoalFrequency(goal.getId(), goal.getName(), goal.getStartDate(), today,
                        markedByGoal.getOrDefault(goal.getId(), List.of()),
                        registeredDays(goal, entryDaysByGoal.getOrDefault(goal.getId(), List.of()))))
                .toList();
    }

    /** Várias medidas ou etapas no mesmo dia contam uma vez. */
    private static List<LocalDate> registeredDays(Goal goal, List<LocalDate> entryDays) {
        Stream<LocalDate> completionDays = goal.getSteps().stream().map(Step::getCompletedOn).filter(Objects::nonNull);
        return Stream.concat(entryDays.stream(), completionDays).distinct().sorted().toList();
    }

    @Transactional
    void mark(String email, long goalId, LocalDate day) {
        Goal goal = findGoal(email, goalId);
        if (day.isAfter(today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A data não pode ser no futuro.");
        }
        if (day.isBefore(goal.getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A data não pode ser antes do início da meta.");
        }
        markedDays.mark(goalId, day);
    }

    @Transactional
    void unmark(String email, long goalId, LocalDate day) {
        findGoal(email, goalId);
        markedDays.unmark(goalId, day);
    }

    private Goal findGoal(String email, long goalId) {
        return goals.findByIdAndUserEmail(goalId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Meta não encontrada."));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
