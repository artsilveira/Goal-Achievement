package br.com.metas.pace;

import java.math.BigDecimal;
import java.time.LocalDate;

/** De onde a medida sai, aonde quer chegar e até quando. O alvo pode ser menor que a partida. */
public record MeasurePlan(LocalDate start, LocalDate deadline, BigDecimal startValue, BigDecimal targetValue) {}
