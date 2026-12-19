package br.com.metas.pace;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * O ritmo de uma medida em um dia.
 *
 * @param current melhor valor recente, usado em todas as contas
 * @param best melhor valor desde o início
 * @param progress parte do caminho já feita (0 na partida, 1 no alvo)
 * @param elapsed parte do tempo já passada, de 0 a 1
 * @param expected valor esperado hoje para chegar ao alvo no prazo
 * @param difference distância do esperado; positiva quando adiante do ritmo, mesmo em metas que descem
 * @param projection valor no prazo mantendo o ritmo atual; null quando ainda oscila demais
 * @param perMonth mudança necessária por mês; null perto do prazo ou com a meta parada
 * @param equivalentDate dia em que o ritmo ideal estaria no valor atual ou, depois de batida ou encerrada, no melhor
 * @param noticeSince desde quando vale o aviso; null sem aviso
 */
public record Pace(
        BigDecimal current,
        BigDecimal best,
        double progress,
        double elapsed,
        double expected,
        double difference,
        Double projection,
        Double perMonth,
        LocalDate equivalentDate,
        double weeksDifference,
        Situation situation,
        LocalDate reachedOn,
        Notice notice,
        LocalDate noticeSince) {}
