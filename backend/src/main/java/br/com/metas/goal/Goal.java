package br.com.metas.goal;

import br.com.metas.user.AppUser;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
class Goal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private AppUser user;

    private String name;

    private LocalDate startDate;

    private LocalDate deadline;

    @OneToMany(mappedBy = "goal", cascade = CascadeType.ALL)
    @OrderBy("position")
    private List<Measure> measures = new ArrayList<>();

    protected Goal() {}

    Goal(AppUser user, String name, LocalDate startDate, LocalDate deadline) {
        this.user = user;
        this.name = name;
        this.startDate = startDate;
        this.deadline = deadline;
    }

    void addMeasure(String name, String unit, BigDecimal startValue, BigDecimal targetValue) {
        measures.add(new Measure(this, measures.size(), name, unit, startValue, targetValue));
    }

    Long getId() {
        return id;
    }

    String getName() {
        return name;
    }

    LocalDate getStartDate() {
        return startDate;
    }

    LocalDate getDeadline() {
        return deadline;
    }

    List<Measure> getMeasures() {
        return measures;
    }
}
