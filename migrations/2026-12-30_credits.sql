-- SnapTex pilot MVP credits/admin/gift links
-- Run in Supabase SQL editor. Review before applying.

create table if not exists public.user_credits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  balance_after integer not null,
  reason text not null,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.gift_codes (
  code text primary key,
  credits integer not null check (credits > 0),
  max_uses integer not null default 1 check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  expires_at timestamptz,
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.gift_code_redemptions (
  id bigint generated always as identity primary key,
  code text not null references public.gift_codes(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  credits integer not null,
  created_at timestamptz not null default now(),
  unique(code, user_id)
);

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_credits enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.gift_codes enable row level security;
alter table public.gift_code_redemptions enable row level security;
alter table public.app_config enable row level security;

drop policy if exists "user_credits_select_own" on public.user_credits;
create policy "user_credits_select_own" on public.user_credits
  for select using (auth.uid() = user_id);

drop policy if exists "credit_ledger_select_own" on public.credit_ledger;
create policy "credit_ledger_select_own" on public.credit_ledger
  for select using (auth.uid() = user_id);

drop policy if exists "gift_redemptions_select_own" on public.gift_code_redemptions;
create policy "gift_redemptions_select_own" on public.gift_code_redemptions
  for select using (auth.uid() = user_id);

drop policy if exists "app_config_read_auth" on public.app_config;
create policy "app_config_read_auth" on public.app_config
  for select to authenticated using (true);

-- No direct write policies for normal users. Backend uses service role for admin/writes.

create or replace function public.consume_scan_credits(p_user_id uuid, p_amount integer, p_reason text default 'scan')
returns table(balance_after integer)
language plpgsql
security definer
as $$
declare
  v_balance integer;
begin
  if p_amount is null or p_amount < 1 then
    raise exception 'invalid_amount';
  end if;

  insert into public.user_credits(user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  update public.user_credits
    set balance = user_credits.balance - p_amount, updated_at = now()
    where user_id = p_user_id and balance >= p_amount
    returning balance into v_balance;

  if not found then
    raise exception 'insufficient_credits';
  end if;

  insert into public.credit_ledger(user_id, delta, balance_after, reason, created_by)
  values (p_user_id, -p_amount, v_balance, p_reason, p_user_id::text);

  return query select v_balance;
end;
$$;

create or replace function public.refund_scan_credits(p_user_id uuid, p_amount integer, p_reason text default 'scan_refund')
returns table(balance_after integer)
language plpgsql
security definer
as $$
declare
  v_balance integer;
begin
  if p_amount is null or p_amount < 1 then
    raise exception 'invalid_amount';
  end if;
  insert into public.user_credits(user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  update public.user_credits
    set balance = user_credits.balance + p_amount, updated_at = now()
    where user_id = p_user_id
    returning balance into v_balance;

  insert into public.credit_ledger(user_id, delta, balance_after, reason, created_by)
  values (p_user_id, p_amount, v_balance, p_reason, p_user_id::text);
  return query select v_balance;
end;
$$;

create or replace function public.redeem_gift_code(p_code text, p_user_id uuid)
returns table(balance_after integer, credits_granted integer)
language plpgsql
security definer
as $$
declare
  v_code public.gift_codes%rowtype;
  v_balance integer;
begin
  select * into v_code from public.gift_codes where code = p_code for update;
  if not found or not v_code.active then
    raise exception 'invalid_code';
  end if;
  if v_code.expires_at is not null and v_code.expires_at < now() then
    raise exception 'expired_code';
  end if;
  if v_code.uses >= v_code.max_uses then
    raise exception 'code_exhausted';
  end if;
  if exists (select 1 from public.gift_code_redemptions where code = p_code and user_id = p_user_id) then
    raise exception 'already_redeemed';
  end if;

  insert into public.user_credits(user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  update public.user_credits
    set balance = user_credits.balance + v_code.credits, updated_at = now()
    where user_id = p_user_id
    returning balance into v_balance;

  update public.gift_codes set uses = uses + 1 where code = p_code;
  insert into public.gift_code_redemptions(code, user_id, credits) values (p_code, p_user_id, v_code.credits);
  insert into public.credit_ledger(user_id, delta, balance_after, reason, note, created_by)
  values (p_user_id, v_code.credits, v_balance, 'gift_code', p_code, 'gift_code');

  return query select v_balance, v_code.credits;
end;
$$;

create or replace function public.admin_grant_credits(p_user_id uuid, p_amount integer, p_reason text, p_note text, p_admin text)
returns table(balance_after integer)
language plpgsql
security definer
as $$
declare
  v_balance integer;
begin
  if p_amount is null or p_amount = 0 then
    raise exception 'invalid_amount';
  end if;
  insert into public.user_credits(user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  update public.user_credits
    set balance = greatest(0, user_credits.balance + p_amount), updated_at = now()
    where user_id = p_user_id
    returning balance into v_balance;

  insert into public.credit_ledger(user_id, delta, balance_after, reason, note, created_by)
  values (p_user_id, p_amount, v_balance, coalesce(p_reason,'admin_grant'), p_note, p_admin);
  return query select v_balance;
end;
$$;


-- Lock privileged RPCs to service_role only (prevents clients calling security-definer functions directly)
revoke all on function public.consume_scan_credits(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.refund_scan_credits(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.redeem_gift_code(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_grant_credits(uuid, integer, text, text, text) from public, anon, authenticated;

grant execute on function public.consume_scan_credits(uuid, integer, text) to service_role;
grant execute on function public.refund_scan_credits(uuid, integer, text) to service_role;
grant execute on function public.redeem_gift_code(text, uuid) to service_role;
grant execute on function public.admin_grant_credits(uuid, integer, text, text, text) to service_role;
