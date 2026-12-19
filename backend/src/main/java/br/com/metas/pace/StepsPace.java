package br.com.metas.pace;

import java.time.LocalDate;

/**
 * O ritmo de uma meta de etapas em um dia.
 *
 * @param expected etapas cujo prazo já passou; acima de {@code completed}, a meta está atrás
 * @param nextStepDue até quando concluir a próxima para manter o ritmo; null com a meta parada
 * @param equivalentDate até onde a pessoa está em dia
 * @param weeksDifference de hoje à data equivalente; positiva quando adiante
 * @param reachedOn dia da última conclusão; null enquanto faltar etapa
 */
public record StepsPace(
        int completed,
        int total,
        int expected,
        LocalDate nextStepDue,
        LocalDate equivalentDate,
        double weeksDifference,
        Situation situation,
        LocalDate reachedOn) {}
