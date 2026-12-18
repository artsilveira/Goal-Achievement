package br.com.metas.goal;

import br.com.metas.pace.Reading;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
class Entry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Measure measure;

    private LocalDate entryDate;

    private BigDecimal value;

    private String note;

    protected Entry() {}

    Reading toReading() {
        return new Reading(entryDate, value);
    }

    Measure getMeasure() {
        return measure;
    }

    LocalDate getEntryDate() {
        return entryDate;
    }

    BigDecimal getValue() {
        return value;
    }

    String getNote() {
        return note;
    }
}
