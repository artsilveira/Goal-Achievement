package br.com.metas.habit;

import br.com.metas.habit.HabitDtos.DayView;
import br.com.metas.habit.HabitDtos.EditedHabit;
import br.com.metas.habit.HabitDtos.HabitView;
import br.com.metas.habit.HabitDtos.MonthView;
import br.com.metas.habit.HabitDtos.NewHabit;
import br.com.metas.user.AppUser;
import br.com.metas.user.AppUserRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class HabitService {

    /** O quadro de cada hábito mostra 26 semanas. */
    private static final int WEEKS_LISTED = 26;

    /** Pegam ano digitado pela metade ou com um número a mais, como 0027 no lugar de 2027. */
    private static final LocalDate EARLIEST_DATE = LocalDate.of(2000, 1, 1);
    private static final int MAX_YEARS_AHEAD = 50;

    private final HabitRepository habits;
    private final HabitDayRepository habitDays;
    private final DayLogRepository dayLogs;
    private final AppUserRepository users;
    private final Clock clock;

    HabitService(HabitRepository habits, HabitDayRepository habitDays, DayLogRepository dayLogs,
            AppUserRepository users, Clock clock) {
        this.habits = habits;
        this.habitDays = habitDays;
        this.dayLogs = dayLogs;
        this.users = users;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    List<HabitView> list(String email) {
        return withRecentDays(habits.findByUserEmailOrderById(email));
    }

    @Transactional
    HabitView create(String email, NewHabit newHabit) {
        checkDate(newHabit.startDate());
        checkGoal(email, newHabit.goalId());
        AppUser owner = users.findByEmail(email).orElseThrow();
        // Se a resposta se perdeu no caminho e a pessoa tentou de novo, vale o hábito que já foi criado.
        Habit habit = habits.findFirstByUserEmailAndNameAndGoalIdAndStartDateAndEndDateIsNull(
                        email, newHabit.name(), newHabit.goalId(), newHabit.startDate())
                .orElseGet(() -> habits.save(
                        new Habit(owner, newHabit.name(), newHabit.goalId(), newHabit.startDate())));
        return withRecentDays(List.of(habit)).getFirst();
    }

    @Transactional
    HabitView edit(String email, long habitId, EditedHabit edited) {
        Habit habit = findHabit(email, habitId);
        checkGoal(email, edited.goalId());
        if (edited.endDate() != null) {
            checkDate(edited.endDate());
            if (edited.endDate().isBefore(habit.getStartDate())) {
                throw badRequest("O último dia não pode ser antes do início.");
            }
        }
        habit.edit(edited.name(), edited.goalId(), edited.endDate());
        return withRecentDays(List.of(habit)).getFirst();
    }

    /** Não diz se o hábito não existe ou é de outra pessoa. Repetir também dá certo. */
    @Transactional
    void delete(String email, long habitId) {
        habits.deleteByIdAndUserEmail(habitId, email);
    }

    @Transactional
    void mark(String email, long habitId, LocalDate day) {
        Habit habit = findHabit(email, habitId);
        checkNotInFuture(day);
        if (day.isBefore(habit.getStartDate())) {
            throw badRequest("A data não pode ser antes do início do hábito.");
        }
        if (habit.getEndDate() != null && day.isAfter(habit.getEndDate())) {
            throw badRequest("O hábito já tinha parado nesse dia.");
        }
        habitDays.mark(habitId, day);
    }

    @Transactional
    void unmark(String email, long habitId, LocalDate day) {
        findHabit(email, habitId);
        habitDays.unmark(habitId, day);
    }

    @Transactional(readOnly = true)
    MonthView month(String email, YearMonth month) {
        LocalDate first = month.atDay(1);
        LocalDate last = month.atEndOfMonth();
        checkDate(first);
        checkNotInFuture(first);
        List<DayView> days = dayLogs.findByUserEmailAndDayBetweenOrderByDay(email, first, last).stream()
                .map(log -> new DayView(log.getDay(), log.getMood(), log.getSleepHours()))
                .toList();
        return new MonthView(withDays(habits.findByUserEmailBetween(email, first, last), first, last), days);
    }

    @Transactional
    void saveMood(String email, LocalDate day, Integer level) {
        checkDate(day);
        checkNotInFuture(day);
        dayLogs.saveMood(email, day, level);
    }

    @Transactional
    void saveSleep(String email, LocalDate day, BigDecimal hours) {
        checkDate(day);
        checkNotInFuture(day);
        dayLogs.saveSleep(email, day, hours);
    }

    private List<HabitView> withRecentDays(List<Habit> chosen) {
        return withDays(chosen, today().minusWeeks(WEEKS_LISTED), today());
    }

    /** Busca os dias de todos os hábitos em uma consulta só, em vez de uma por hábito (N+1). */
    private List<HabitView> withDays(List<Habit> chosen, LocalDate first, LocalDate last) {
        Map<Long, List<LocalDate>> daysByHabit = habitDays.findBetween(chosen, first, last).stream()
                .collect(Collectors.groupingBy(done -> done.getHabit().getId(),
                        Collectors.mapping(HabitDay::getDay, Collectors.toList())));
        return chosen.stream()
                .map(habit -> new HabitView(habit.getId(), habit.getName(), habit.getGoalId(), habit.getStartDate(),
                        habit.getEndDate(), today(), daysByHabit.getOrDefault(habit.getId(), List.of())))
                .toList();
    }

    private Habit findHabit(String email, long habitId) {
        return habits.findByIdAndUserEmail(habitId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hábito não encontrado."));
    }

    private void checkGoal(String email, Long goalId) {
        if (goalId != null && !habits.ownsGoal(email, goalId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Meta não encontrada.");
        }
    }

    private void checkDate(LocalDate date) {
        if (date.isBefore(EARLIEST_DATE) || date.isAfter(today().plusYears(MAX_YEARS_AHEAD))) {
            throw badRequest("Confira as datas.");
        }
    }

    private void checkNotInFuture(LocalDate day) {
        if (day.isAfter(today())) {
            throw badRequest("A data não pode ser no futuro.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
