create schema if not exists quiz_private;
revoke all on schema quiz_private from public, anon, authenticated;

create type public.quiz_category as enum ('Bíblia', 'Música');
create type public.quiz_difficulty as enum ('Fácil', 'Médio', 'Difícil');
create type public.challenge_type as enum ('emoji', 'hino', 'mimica');
create type public.content_status as enum ('draft', 'published', 'archived');

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  import_key text unique,
  category public.quiz_category not null,
  difficulty public.quiz_difficulty not null,
  prompt text not null check (length(btrim(prompt)) between 1 and 1000),
  options text[] not null check (
    array_ndims(options) = 1 and cardinality(options) between 3 and 4
    and array_position(options, null) is null
    and array_position(options, '') is null
  ),
  correct_index smallint not null check (correct_index >= 0 and correct_index < cardinality(options)),
  explanation text not null check (length(btrim(explanation)) between 1 and 4000),
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  import_key text unique,
  legacy_id integer unique,
  category public.quiz_category not null,
  type public.challenge_type not null,
  prompt text not null check (length(btrim(prompt)) between 1 and 1000),
  answer text not null check (length(btrim(answer)) between 1 and 4000),
  reference text check (length(btrim(reference)) between 1 and 500),
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create function quiz_private.track_content_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, new.updated_at);
  end if;
  return new;
end;
$$;

create function quiz_private.validate_question_options()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from unnest(new.options) as option
    where length(btrim(option)) not between 1 and 500
  ) or (
    select count(distinct lower(btrim(option))) from unnest(new.options) as option
  ) <> cardinality(new.options) then
    raise exception 'As alternativas precisam ser distintas e ter de 1 a 500 caracteres.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger questions_timestamps before insert or update on public.questions
for each row execute function quiz_private.track_content_update();
create trigger challenges_timestamps before insert or update on public.challenges
for each row execute function quiz_private.track_content_update();
create trigger questions_options before insert or update of options on public.questions
for each row execute function quiz_private.validate_question_options();

create index questions_public_catalog on public.questions (category, difficulty, created_at, id)
where status = 'published';
create index challenges_public_catalog on public.challenges (type, created_at, id)
where status = 'published';

alter table public.admin_users enable row level security;
alter table public.questions enable row level security;
alter table public.challenges enable row level security;

revoke all on public.admin_users, public.questions, public.challenges from public, anon, authenticated;
grant select on public.admin_users to authenticated;
grant select, delete on public.questions, public.challenges to authenticated;
grant insert (category, difficulty, prompt, options, correct_index, explanation, status),
  update (category, difficulty, prompt, options, correct_index, explanation, status)
  on public.questions to authenticated;
grant insert (category, type, prompt, answer, reference, status),
  update (category, type, prompt, answer, reference, status)
  on public.challenges to authenticated;
grant all on public.admin_users, public.questions, public.challenges to service_role;

create policy own_admin_membership on public.admin_users for select to authenticated
using (user_id = (select auth.uid()));

create policy admin_read_questions on public.questions for select to authenticated
using ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
create policy admin_insert_questions on public.questions for insert to authenticated
with check ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
create policy admin_update_questions on public.questions for update to authenticated
using ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))))
with check ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
create policy admin_delete_draft_questions on public.questions for delete to authenticated
using (status = 'draft' and published_at is null
  and (select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));

create policy admin_read_challenges on public.challenges for select to authenticated
using ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
create policy admin_insert_challenges on public.challenges for insert to authenticated
with check ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
create policy admin_update_challenges on public.challenges for update to authenticated
using ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))))
with check ((select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
create policy admin_delete_draft_challenges on public.challenges for delete to authenticated
using (status = 'draft' and published_at is null
  and (select exists (select 1 from public.admin_users where user_id = (select auth.uid()))));
