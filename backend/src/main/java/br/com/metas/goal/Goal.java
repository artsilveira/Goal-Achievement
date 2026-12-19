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
import java.util.stream.IntStream;
import org.hibernate.annotations.BatchSize;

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

    @OneToMany(mappedBy = "goal", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<Measure> measures = new ArrayList<>();

    /**
     * Vazia em metas de número. Vem em uma consulta para até 50 metas (BatchSize), e não junto com as
     * medidas, porque o Hibernate não busca duas listas na mesma consulta.
     */
    @OneToMany(mappedBy = "goal", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    @BatchSize(size = 50)
    private List<Step> steps = new ArrayList<>();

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

    void addStep(String name) {
        steps.add(new Step(this, steps.size(), name));
    }

    void edit(String name, LocalDate deadline) {
        this.name = name;
        this.deadline = deadline;
    }

    /** Vale a ordem recebida. A medida que ficar de fora é apagada com os seus registros. */
    void replaceMeasures(List<Measure> edited) {
        IntStream.range(0, edited.size()).forEach(i -> edited.get(i).moveTo(i));
        measures.clear();
        measures.addAll(edited);
    }

    /** Vale a ordem recebida. A etapa que ficar de fora é apagada. */
    void replaceSteps(List<Step> edited) {
        IntStream.range(0, edited.size()).forEach(i -> edited.get(i).moveTo(i));
        steps.clear();
        steps.addAll(edited);
    }

    boolean hasSameContent(Goal other) {
        return hasSameMeasures(other) && stepNames().equals(other.stepNames());
    }

    private List<String> stepNames() {
        return steps.stream().map(Step::getName).toList();
    }

    private boolean hasSameMeasures(Goal other) {
        List<Measure> others = other.getMeasures();
        return measures.size() == others.size()
                && IntStream.range(0, measures.size()).allMatch(i -> measures.get(i).isSameAs(others.get(i)));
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

    List<Step> getSteps() {
        return steps;
    }
}
