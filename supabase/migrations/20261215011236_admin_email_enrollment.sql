create table quiz_private.admin_invites (
  email text primary key check (email = lower(btrim(email)))
);
alter table quiz_private.admin_invites enable row level security;
revoke all on quiz_private.admin_invites from public, anon, authenticated;

create function quiz_private.claim_admin_invite()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    return false;
  end if;
  if exists (select 1 from public.admin_users where user_id = caller) then
    return true;
  end if;

  delete from quiz_private.admin_invites as invite where invite.email = (
    select lower(account.email) from auth.users as account
    where account.id = caller and account.email_confirmed_at is not null and not account.is_anonymous
  );
  if found then
    insert into public.admin_users (user_id) values (caller) on conflict do nothing;
    return true;
  end if;
  return exists (select 1 from public.admin_users where user_id = caller);
end;
$$;
revoke all on function quiz_private.claim_admin_invite() from public, anon, authenticated;
grant usage on schema quiz_private to authenticated;
grant execute on function quiz_private.claim_admin_invite() to authenticated;

create function public.claim_quiz_admin_invite()
returns boolean language sql security invoker set search_path = '' as $$
  select quiz_private.claim_admin_invite();
$$;
revoke all on function public.claim_quiz_admin_invite() from public, anon, authenticated;
grant execute on function public.claim_quiz_admin_invite() to authenticated;
