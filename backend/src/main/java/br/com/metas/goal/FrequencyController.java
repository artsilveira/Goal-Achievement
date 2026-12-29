package br.com.metas.goal;

import br.com.metas.goal.GoalDtos.GoalFrequency;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class FrequencyController {

    private final FrequencyService frequency;

    FrequencyController(FrequencyService frequency) {
        this.frequency = frequency;
    }

    @GetMapping("/frequency")
    List<GoalFrequency> list(Principal principal) {
        return frequency.list(principal.getName());
    }

    /** O dia está marcado ou não, então repetir o PUT ou o DELETE não muda nada. */
    @PutMapping("/goals/{goalId}/marked-days/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void mark(@PathVariable long goalId, @PathVariable LocalDate day, Principal principal) {
        frequency.mark(principal.getName(), goalId, day);
    }

    @DeleteMapping("/goals/{goalId}/marked-days/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unmark(@PathVariable long goalId, @PathVariable LocalDate day, Principal principal) {
        frequency.unmark(principal.getName(), goalId, day);
    }
}
