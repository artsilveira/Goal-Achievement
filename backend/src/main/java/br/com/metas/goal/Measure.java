package br.com.metas.goal;

import br.com.metas.pace.MeasurePlan;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;
import java.util.Objects;

@Entity
class Measure {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Goal goal;

    private int position;

    private String name;

    private String unit;

    private BigDecimal startValue;

    private BigDecimal targetValue;

    protected Measure() {}

    /** Medida nova em uma meta que já existe; o resto vem de edit e moveTo. */
    Measure(Goal goal) {
        this.goal = goal;
    }

    Measure(Goal goal, int position, String name, String unit, BigDecimal startValue, BigDecimal targetValue) {
        this.goal = goal;
        this.position = position;
        this.name = name;
        this.unit = unit;
        this.startValue = startValue;
        this.targetValue = targetValue;
    }

    void edit(String name, String unit, BigDecimal startValue, BigDecimal targetValue) {
        this.name = name;
        this.unit = unit;
        this.startValue = startValue;
        this.targetValue = targetValue;
    }

    void moveTo(int position) {
        this.position = position;
    }

    MeasurePlan toPlan() {
        return new MeasurePlan(goal.getStartDate(), goal.getDeadline(), startValue, targetValue);
    }

    boolean isSameAs(Measure other) {
        return name.equals(other.getName())
                && Objects.equals(unit, other.getUnit())
                && startValue.compareTo(other.getStartValue()) == 0
                && targetValue.compareTo(other.getTargetValue()) == 0;
    }

    Long getId() {
        return id;
    }

    Goal getGoal() {
        return goal;
    }

    String getName() {
        return name;
    }

    String getUnit() {
        return unit;
    }

    BigDecimal getStartValue() {
        return startValue;
    }

    BigDecimal getTargetValue() {
        return targetValue;
    }
}
