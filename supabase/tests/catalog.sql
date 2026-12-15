begin;

insert into auth.users (id, email, email_confirmed_at, is_anonymous) values
  ('51a5a3d4-cd7e-469b-a2cc-c3ee4500d101', 'quiz-admin-fixture@example.invalid', now(), false),
  ('51a5a3d4-cd7e-469b-a2cc-c3ee4500d102', 'quiz-player-fixture@example.invalid', now(), false);
insert into quiz_private.admin_invites (email) values ('quiz-admin-fixture@example.invalid');

set local role anon;
do $$
begin
  if has_table_privilege(current_user, 'public.questions', 'SELECT')
    or has_table_privilege(current_user, 'public.challenges', 'SELECT')
    or has_function_privilege(current_user, 'public.claim_quiz_admin_invite()', 'EXECUTE') then
    raise exception 'Visitas anônimas receberam acesso direto ao catálogo ou à ativação.';
  end if;
end
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '51a5a3d4-cd7e-469b-a2cc-c3ee4500d102', true);
do $$
begin
  if public.claim_quiz_admin_invite() then
    raise exception 'Uma conta sem convite ativou a administração.';
  end if;
  if exists (select 1 from public.questions) or exists (select 1 from public.challenges) then
    raise exception 'Uma conta comum leu diretamente o catálogo.';
  end if;
  begin
    insert into public.challenges (category, type, prompt, answer)
      values ('Bíblia', 'emoji', 'Teste de permissão', 'Resposta');
    raise exception 'Uma conta comum escreveu no catálogo.';
  exception when insufficient_privilege then
    null;
  end;
end
$$;

select set_config('request.jwt.claim.sub', '51a5a3d4-cd7e-469b-a2cc-c3ee4500d101', true);
do $$
declare
  question_id uuid;
  challenge_id uuid;
begin
  if not public.claim_quiz_admin_invite() or not public.claim_quiz_admin_invite() then
    raise exception 'Um convite válido não ativou a conta de forma idempotente.';
  end if;

  insert into public.questions (category, difficulty, prompt, options, correct_index, explanation)
    values ('Bíblia', 'Fácil', 'Pergunta de teste', array['A', 'B', 'C'], 0, 'Explicação')
    returning id into question_id;
  update public.questions set status = 'published' where id = question_id;
  update public.questions set status = 'archived' where id = question_id;
  delete from public.questions where id = question_id;
  if not exists (select 1 from public.questions where id = question_id and status = 'archived' and published_at is not null) then
    raise exception 'A pergunta publicada não foi arquivada ou pôde ser excluída.';
  end if;

  insert into public.challenges (category, type, prompt, answer)
    values ('Bíblia', 'mimica', 'Desafio de teste', 'Resposta')
    returning id into challenge_id;
  update public.challenges set answer = 'Resposta atualizada' where id = challenge_id;
  if not exists (select 1 from public.challenges where id = challenge_id and answer = 'Resposta atualizada') then
    raise exception 'A edição do desafio falhou.';
  end if;
  delete from public.challenges where id = challenge_id;
  if exists (select 1 from public.challenges where id = challenge_id) then
    raise exception 'Um administrador não conseguiu excluir o rascunho.';
  end if;
end
$$;
rollback;
