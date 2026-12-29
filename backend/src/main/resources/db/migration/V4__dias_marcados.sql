-- Dias em que a pessoa se dedicou à meta sem ter um valor novo para registrar, como ler um capítulo.
create table marked_day (
    id      bigint generated always as identity primary key,
    goal_id bigint not null references goal (id) on delete cascade,
    day     date   not null,
    -- O índice também serve às buscas por meta.
    unique (goal_id, day)
);
