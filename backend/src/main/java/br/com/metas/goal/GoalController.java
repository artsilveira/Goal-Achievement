package br.com.metas.goal;

import br.com.metas.goal.GoalDtos.EditedGoal;
import br.com.metas.goal.GoalDtos.EntryRequest;
import br.com.metas.goal.GoalDtos.EntryResult;
import br.com.metas.goal.GoalDtos.GoalSummary;
import br.com.metas.goal.GoalDtos.GoalView;
import br.com.metas.goal.GoalDtos.NewGoal;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.LocalDate;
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
class GoalController {

    private final GoalService goals;

    GoalController(GoalService goals) {
        this.goals = goals;
    }

    @PostMapping("/goals")
    @ResponseStatus(HttpStatus.CREATED)
    GoalView create(@Valid @RequestBody NewGoal newGoal, Principal principal) {
        return goals.create(principal.getName(), newGoal);
    }

    @GetMapping("/goals")
    List<GoalSummary> list(Principal principal) {
        return goals.list(principal.getName());
    }

    @GetMapping("/goals/{goalId}")
    GoalView find(@PathVariable long goalId, Principal principal) {
        return goals.find(principal.getName(), goalId);
    }

    @PutMapping("/goals/{goalId}")
    GoalView edit(@PathVariable long goalId, @Valid @RequestBody EditedGoal edited, Principal principal) {
        return goals.edit(principal.getName(), goalId, edited);
    }

    @DeleteMapping("/goals/{goalId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long goalId, Principal principal) {
        goals.delete(principal.getName(), goalId);
    }

    /** Repetir o mesmo envio não duplica nada: a data no endereço identifica o registro. */
    @PutMapping("/measures/{measureId}/entries/{date}")
    EntryResult register(@PathVariable long measureId, @PathVariable LocalDate date,
            @Valid @RequestBody EntryRequest request, Principal principal) {
        return goals.register(principal.getName(), measureId, date, request);
    }

    @DeleteMapping("/measures/{measureId}/entries/{date}")
    GoalView deleteEntry(@PathVariable long measureId, @PathVariable LocalDate date, Principal principal) {
        return goals.deleteEntry(principal.getName(), measureId, date);
    }

    /** A conclusão existe ou não, então repetir o PUT ou o DELETE não muda nada. A data é sempre a de hoje. */
    @PutMapping("/steps/{stepId}/completion")
    GoalView completeStep(@PathVariable long stepId, Principal principal) {
        return goals.completeStep(principal.getName(), stepId);
    }

    @DeleteMapping("/steps/{stepId}/completion")
    GoalView reopenStep(@PathVariable long stepId, Principal principal) {
        return goals.reopenStep(principal.getName(), stepId);
    }
}
