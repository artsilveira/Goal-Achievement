-- O que a pessoa faz no dia a dia. Pode servir a uma meta ou existir sozinho.
create table habit (
    id         bigint generated always as identity primary key,
    user_id    bigint      not null references app_user (id) on delete cascade,
    -- O hábito continua depois que a meta é excluída.
    goal_id    bigint references goal (id) on delete set null,
    name       varchar(40) not null,
    start_date date        not null,
    -- Último dia de acompanhamento. Vazia enquanto o hábito continuar.
    end_date   date
);

create index habit_user_id_idx on habit (user_id);
create index habit_goal_id_idx on habit (goal_id);

create table habit_day (
    id       bigint generated always as identity primary key,
    habit_id bigint not null references habit (id) on delete cascade,
    day      date   not null,
    -- O índice também serve às buscas por hábito.
    unique (habit_id, day)
);

-- Humor e sono. Cada um pode ser registrado sem o outro.
create table day_log (
    id          bigint generated always as identity primary key,
    user_id     bigint not null references app_user (id) on delete cascade,
    day         date   not null,
    -- De 1, muito mal, a 5, muito bem.
    mood        integer check (mood between 1 and 5),
    -- Da noite que terminou neste dia.
    sleep_hours numeric(3, 1) check (sleep_hours between 0 and 24),
    unique (user_id, day)
);

-- Cada meta com dias marcados vira um hábito ligado a ela. O de uma meta encerrada para junto com ela.
insert into habit (user_id, goal_id, name, start_date, end_date)
select user_id, id, name, start_date, case when deadline < current_date then deadline end
from goal
where id in (select goal_id from marked_day)
order by id;

-- Os dias com registro ou etapa concluída também contavam como feitos na tela Frequência.
insert into habit_day (habit_id, day)
select habit.id, done.day
from habit
join (
    select goal_id, day from marked_day
    union
    select measure.goal_id, entry.entry_date from entry join measure on measure.id = entry.measure_id
    union
    select goal_id, completed_on from step where completed_on is not null
) done on done.goal_id = habit.goal_id;

-- A tabela marked_day não é mais usada, mas fica como cópia dos dias originais.
