create table step (
    id           bigint generated always as identity primary key,
    goal_id      bigint      not null references goal (id) on delete cascade,
    position     integer     not null,
    name         varchar(40) not null,
    -- Vazia enquanto a etapa não for concluída.
    completed_on date
);

create index step_goal_id_idx on step (goal_id);
