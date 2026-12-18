create table goal (
    id         bigint generated always as identity primary key,
    user_id    bigint      not null references app_user (id) on delete cascade,
    name       varchar(40) not null,
    start_date date        not null,
    deadline   date        not null
);

create index goal_user_id_idx on goal (user_id);

create table measure (
    id           bigint generated always as identity primary key,
    goal_id      bigint         not null references goal (id) on delete cascade,
    position     integer        not null,
    name         varchar(40)    not null,
    unit         varchar(12),
    start_value  numeric(12, 2) not null,
    target_value numeric(12, 2) not null
);

create index measure_goal_id_idx on measure (goal_id);

create table entry (
    id         bigint generated always as identity primary key,
    measure_id bigint         not null references measure (id) on delete cascade,
    entry_date date           not null,
    value      numeric(12, 2) not null,
    note       varchar(80),
    -- Um registro por medida por dia; o índice também serve às buscas por medida.
    unique (measure_id, entry_date)
);
