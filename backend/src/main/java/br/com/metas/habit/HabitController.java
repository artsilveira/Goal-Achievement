package br.com.metas.habit;

import br.com.metas.habit.HabitDtos.EditedHabit;
import br.com.metas.habit.HabitDtos.HabitView;
import br.com.metas.habit.HabitDtos.MonthView;
import br.com.metas.habit.HabitDtos.MoodRequest;
import br.com.metas.habit.HabitDtos.NewHabit;
import br.com.metas.habit.HabitDtos.SleepRequest;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class HabitController {

    private final HabitService habits;

    HabitController(HabitService habits) {
        this.habits = habits;
    }

    @GetMapping("/habits")
    List<HabitView> list(Principal principal) {
        return habits.list(principal.getName());
    }

    @PostMapping("/habits")
    @ResponseStatus(HttpStatus.CREATED)
    HabitView create(@Valid @RequestBody NewHabit newHabit, Principal principal) {
        return habits.create(principal.getName(), newHabit);
    }

    @PutMapping("/habits/{habitId}")
    HabitView edit(@PathVariable long habitId, @Valid @RequestBody EditedHabit edited, Principal principal) {
        return habits.edit(principal.getName(), habitId, edited);
    }

    @DeleteMapping("/habits/{habitId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long habitId, Principal principal) {
        habits.delete(principal.getName(), habitId);
    }

    /** O dia foi feito ou não foi, então repetir o PUT ou o DELETE não muda nada. */
    @PutMapping("/habits/{habitId}/days/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void mark(@PathVariable long habitId, @PathVariable LocalDate day, Principal principal) {
        habits.mark(principal.getName(), habitId, day);
    }

    @DeleteMapping("/habits/{habitId}/days/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unmark(@PathVariable long habitId, @PathVariable LocalDate day, Principal principal) {
        habits.unmark(principal.getName(), habitId, day);
    }

    /** Hábitos, humor e sono do mês, em AAAA-MM. Serve às telas Hoje e Mês. */
    @GetMapping("/months/{month}")
    MonthView month(@PathVariable YearMonth month, Principal principal) {
        return habits.month(principal.getName(), month);
    }

    @PutMapping("/days/{day}/mood")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveMood(@PathVariable LocalDate day, @Valid @RequestBody MoodRequest request, Principal principal) {
        habits.saveMood(principal.getName(), day, request.level());
    }

    @PutMapping("/days/{day}/sleep")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveSleep(@PathVariable LocalDate day, @Valid @RequestBody SleepRequest request, Principal principal) {
        habits.saveSleep(principal.getName(), day, request.hours());
    }
}
