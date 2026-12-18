package br.com.metas.pace;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Um valor medido em um dia. */
public record Reading(LocalDate date, BigDecimal value) {}
