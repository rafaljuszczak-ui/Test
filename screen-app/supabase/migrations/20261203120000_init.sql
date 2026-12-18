-- Initial schema
-- Postgres on Supabase. Money is stored in minor units (rappen / grosze).
-- Every write that moves credits or earnings goes through a SECURITY DEFINER
-- function, so the client can never edit balances directly.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Config
-- ---------------------------------------------------------------------------
create table public.app_config (
  key   text primary key,
  value text not null
);

insert into public.app_config (key, value) values
  ('streamer_rate_minor', '4'),        -- paid to the streamer per viewer-minute (CHF 0.04 in the plan; set the PLN rate after the price test)
  ('payout_currency', 'CHF'),          -- switch to 'PLN' for the Polish launch
  ('signup_bonus_credits', '10'),      -- free minutes for every new viewer
  ('referral_bonus_credits', '30'),    -- viewer invites viewer: both get this
  ('referral_double_rate_days', '7'),  -- streamer invites streamer: both earn double this long
  ('auto_remove_reports', '3'),        -- distinct reports within an hour that cut a stream automatically
  ('min_payout_minor', '2000');        -- CHF 20.00

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.stream_status as enum ('live', 'paused', 'ended', 'removed');
create type public.reaction_kind as enum ('heart', 'laugh', 'wow');
create type public.location_mode as enum ('city', 'country');

-- Apps a streamer may share. Video and music are deliberately absent
-- (rebroadcasting them is a copyright problem); chats, banking, email,
-- photos and the camera are never shareable at all.
create or replace function public.allowed_app_ids() returns text[]
language sql immutable as $$
  select array['browser', 'games', 'shopping', 'social', 'maps', 'reading', 'messages']
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.cities (
  id              text primary key,              -- 'warszawa'
  name            text not null,                 -- 'Warszawa'
  country_code    text not null,                 -- 'PL'
  country_name    text not null,                 -- 'Polska'
  streamer_target int  not null default 300,     -- the city opens to viewers at this many verified streamers
  unlocked_at     timestamptz
);

insert into public.cities (id, name, country_code, country_name) values
  ('warszawa', 'Warszawa', 'PL', 'Polska'),
  ('krakow',   'Kraków',   'PL', 'Polska'),
  ('poznan',   'Poznań',   'PL', 'Polska'),
  ('wroclaw',  'Wrocław',  'PL', 'Polska'),
  ('gdansk',   'Gdańsk',   'PL', 'Polska'),
  ('zurich',   'Zürich',   'CH', 'Schweiz');

create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  handle             text not null unique,
  city_id            text references public.cities (id),
  locale             text not null default 'pl' check (locale in ('pl', 'en')),
  is_adult_confirmed boolean not null default false,          -- viewer's own 18+ statement
  identity_status    text not null default 'none'
                     check (identity_status in ('none', 'pending', 'verified', 'failed')),  -- streamer ID + selfie check
  rules_accepted_at  timestamptz,
  wants_to_stream    boolean not null default false,
  stripe_account_id  text,
  payouts_enabled    boolean not null default false,
  referral_code      text not null unique default substr(encode(gen_random_bytes(6), 'hex'), 1, 8),
  referred_by        uuid references public.profiles (id) on delete set null,
  double_rate_until  timestamptz,
  is_banned          boolean not null default false,
  created_at         timestamptz not null default now()
);

create table public.streams (
  id             uuid primary key default gen_random_uuid(),
  streamer_id    uuid not null references public.profiles (id) on delete cascade,
  city_id        text not null references public.cities (id),
  title          text not null check (char_length(title) between 1 and 80),
  location_mode  public.location_mode not null default 'city',
  delay_seconds  int not null default 30 check (delay_seconds in (15, 30, 60)),
  allowed_apps   text[] not null default array['browser', 'games', 'shopping'],
  status         public.stream_status not null default 'live',
  started_at     timestamptz not null default now(),
  ended_at       timestamptz,
  removed_reason text,
  constraint allowed_apps_valid check (allowed_apps <@ public.allowed_app_ids() and cardinality(allowed_apps) > 0)
);

create unique index one_open_stream_per_streamer
  on public.streams (streamer_id) where status in ('live', 'paused');

create table public.view_sessions (
  id             uuid primary key default gen_random_uuid(),
  stream_id      uuid not null references public.streams (id) on delete cascade,
  viewer_id      uuid not null references public.profiles (id) on delete cascade,
  started_at     timestamptz not null default now(),
  last_tick_at   timestamptz,
  minutes_billed int not null default 0,
  ended_at       timestamptz
);
create index view_sessions_stream_active on public.view_sessions (stream_id) where ended_at is null;

create table public.credit_ledger (
  id         bigserial primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  delta      int not null,
  reason     text not null check (reason in ('purchase', 'watch', 'signup_bonus', 'referral_bonus', 'refund', 'adjustment')),
  ref        text not null,
  created_at timestamptz not null default now(),
  unique (reason, ref)                       -- makes every webhook and tick idempotent
);
create index credit_ledger_user on public.credit_ledger (user_id);

create table public.earnings_ledger (
  id           bigserial primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  amount_minor int not null,
  currency     text not null,
  reason       text not null check (reason in ('watch', 'bonus', 'payout', 'adjustment')),
  ref          text not null,
  created_at   timestamptz not null default now(),
  unique (reason, ref)
);
create index earnings_ledger_user on public.earnings_ledger (user_id);

create table public.reactions (
  id         bigserial primary key,
  stream_id  uuid not null references public.streams (id) on delete cascade,
  viewer_id  uuid not null references public.profiles (id) on delete cascade,
  kind       public.reaction_kind not null,
  created_at timestamptz not null default now()
);
create index reactions_stream on public.reactions (stream_id, created_at desc);

create table public.reports (
  id          bigserial primary key,
  stream_id   uuid not null references public.streams (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (reason in ('private_info', 'nudity', 'violence', 'minor', 'illegal', 'other')),
  details     text check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at  timestamptz not null default now(),
  unique (stream_id, reporter_id)
);

create table public.blocks (
  viewer_id   uuid not null references public.profiles (id) on delete cascade,
  streamer_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (viewer_id, streamer_id)
);

-- ---------------------------------------------------------------------------
-- New user → profile with an anonymous handle and the signup bonus
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  bonus int;
begin
  insert into public.profiles (id, handle)
  values (new.id, 'anon-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 6));

  select value::int into bonus from public.app_config where key = 'signup_bonus_credits';
  if coalesce(bonus, 0) > 0 then
    insert into public.credit_ledger (user_id, delta, reason, ref)
    values (new.id, bonus, 'signup_bonus', new.id::text);
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Balances
-- ---------------------------------------------------------------------------
create or replace function public.my_balances()
returns table (credits int, earnings_minor int, currency text)
language sql stable security definer set search_path = public as $$
  select
    (select coalesce(sum(delta), 0)::int from credit_ledger where user_id = auth.uid()),
    (select coalesce(sum(amount_minor), 0)::int from earnings_ledger where user_id = auth.uid()),
    (select value from app_config where key = 'payout_currency')
$$;

-- ---------------------------------------------------------------------------
-- City unlock (loop 1 in the playbook)
-- ---------------------------------------------------------------------------
create or replace function public.city_progress()
returns table (id text, name text, country_code text, streamer_target int,
               verified_streamers int, is_unlocked boolean, live_now int)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.country_code, c.streamer_target,
         (select count(*)::int from profiles p
           where p.city_id = c.id and p.identity_status = 'verified'
             and p.rules_accepted_at is not null and not p.is_banned),
         c.unlocked_at is not null,
         (select count(*)::int from streams s where s.city_id = c.id and s.status = 'live')
  from cities c
  order by c.unlocked_at is null, c.name
$$;

-- Run from a cron job (see README) or after each verification.
create or replace function public.unlock_ready_cities() returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  update cities c set unlocked_at = now()
  where c.unlocked_at is null
    and (select count(*) from profiles p
          where p.city_id = c.id and p.identity_status = 'verified'
            and p.rules_accepted_at is not null and not p.is_banned) >= c.streamer_target;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Feed for viewers. Never returns the streamer's id or exact location.
-- ---------------------------------------------------------------------------
create or replace function public.live_feed(p_city text default null, p_limit int default 20)
returns table (stream_id uuid, handle text, title text, place text, city_id text,
               viewers int, hearts int, started_at timestamptz, country_code text)
language sql stable security definer set search_path = public as $$
  select s.id,
         p.handle,
         s.title,
         case when s.location_mode = 'city' then c.name else c.country_name end,
         case when s.location_mode = 'city' then c.id else null end,
         (select count(*)::int from view_sessions v
           where v.stream_id = s.id and v.ended_at is null
             and coalesce(v.last_tick_at, v.started_at) > now() - interval '2 minutes'),
         (select count(*)::int from reactions r where r.stream_id = s.id and r.kind = 'heart'),
         s.started_at,
         c.country_code
  from streams s
  join profiles p on p.id = s.streamer_id
  join cities c on c.id = s.city_id
  where s.status = 'live'
    and c.unlocked_at is not null
    and (p_city is null or s.city_id = p_city)
    and s.streamer_id <> auth.uid()
    and not exists (select 1 from blocks b where b.viewer_id = auth.uid() and b.streamer_id = s.streamer_id)
  order by s.started_at desc
  limit least(p_limit, 50)
$$;

-- ---------------------------------------------------------------------------
-- Streamer side
-- ---------------------------------------------------------------------------
create or replace function public.accept_rules() returns void
language sql security definer set search_path = public as $$
  update profiles set rules_accepted_at = now(), wants_to_stream = true where id = auth.uid()
$$;

create or replace function public.start_stream(
  p_title text, p_city text, p_location_mode public.location_mode,
  p_delay int, p_allowed_apps text[]
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  new_id uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'no_profile'; end if;
  if me.is_banned then raise exception 'banned'; end if;
  if me.identity_status <> 'verified' then raise exception 'identity_not_verified'; end if;
  if me.rules_accepted_at is null then raise exception 'rules_not_accepted'; end if;

  -- close anything left open (e.g. app killed mid-stream)
  update streams set status = 'ended', ended_at = now()
  where streamer_id = me.id and status in ('live', 'paused');

  insert into streams (streamer_id, city_id, title, location_mode, delay_seconds, allowed_apps)
  values (me.id, p_city, p_title, p_location_mode, p_delay, p_allowed_apps)
  returning id into new_id;

  update profiles set city_id = p_city where id = me.id and city_id is null;
  return new_id;
end $$;

create or replace function public.set_stream_status(p_stream uuid, p_status public.stream_status)
returns void
language plpgsql security definer set search_path = public as $$
declare
  s streams;
begin
  select * into s from streams where id = p_stream and streamer_id = auth.uid() for update;
  if s.id is null then raise exception 'not_your_stream'; end if;
  if s.status in ('ended', 'removed') then raise exception 'stream_closed'; end if;
  if p_status not in ('live', 'paused', 'ended') then raise exception 'bad_status'; end if;

  update streams
     set status = p_status,
         ended_at = case when p_status = 'ended' then now() else ended_at end
   where id = p_stream;

  if p_status = 'ended' then
    update view_sessions set ended_at = now() where stream_id = p_stream and ended_at is null;
  end if;
end $$;

-- Live numbers for the streamer's own broadcast screen
create or replace function public.stream_stats(p_stream uuid)
returns table (viewers int, hearts int, reactions int, earned_minor int, currency text, top_places jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from streams where id = p_stream and streamer_id = auth.uid()) then
    raise exception 'not_your_stream';
  end if;
  return query
  select
    (select count(*)::int from view_sessions v
      where v.stream_id = p_stream and v.ended_at is null
        and coalesce(v.last_tick_at, v.started_at) > now() - interval '2 minutes'),
    (select count(*)::int from reactions r where r.stream_id = p_stream and r.kind = 'heart'),
    (select count(*)::int from reactions r where r.stream_id = p_stream),
    (select coalesce(sum(e.amount_minor), 0)::int
       from earnings_ledger e
       join view_sessions v on v.id::text = split_part(e.ref, ':', 1)
      where e.reason = 'watch' and v.stream_id = p_stream),
    (select value from app_config where key = 'payout_currency'),
    (select coalesce(jsonb_agg(t order by t.n desc), '[]'::jsonb) from (
        select coalesce(c.name, '?') as place, count(*)::int as n
          from view_sessions v
          join profiles p on p.id = v.viewer_id
          left join cities c on c.id = p.city_id
         where v.stream_id = p_stream and v.ended_at is null
         group by c.name
         order by count(*) desc
         limit 3) t);
end $$;

-- ---------------------------------------------------------------------------
-- Viewer side: start a session, then pay one credit per minute
-- ---------------------------------------------------------------------------
create or replace function public.start_view(p_stream uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  s streams;
  bal int;
  new_id uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'no_profile'; end if;
  if me.is_banned then raise exception 'banned'; end if;
  if not me.is_adult_confirmed then raise exception 'not_adult_confirmed'; end if;

  select * into s from streams where id = p_stream;
  if s.id is null or s.status <> 'live' then raise exception 'stream_not_live'; end if;
  if s.streamer_id = me.id then raise exception 'own_stream'; end if;
  if exists (select 1 from blocks where viewer_id = me.id and streamer_id = s.streamer_id) then
    raise exception 'blocked';
  end if;

  select coalesce(sum(delta), 0) into bal from credit_ledger where user_id = me.id;
  if bal < 1 then raise exception 'insufficient_credits'; end if;

  -- one open session per viewer
  update view_sessions set ended_at = now() where viewer_id = me.id and ended_at is null;

  insert into view_sessions (stream_id, viewer_id) values (p_stream, me.id) returning id into new_id;
  return new_id;
end $$;

create or replace function public.watch_tick(p_session uuid)
returns table (balance int, minutes_billed int)
language plpgsql security definer set search_path = public as $$
declare
  v view_sessions;
  s streams;
  bal int;
  minute int;
  rate int;
  cur text;
begin
  select * into v from view_sessions where id = p_session and viewer_id = auth.uid() for update;
  if v.id is null or v.ended_at is not null then raise exception 'session_not_active'; end if;

  -- serialise all money movements of this viewer
  perform pg_advisory_xact_lock(hashtext(v.viewer_id::text));
  select coalesce(sum(delta), 0) into bal from credit_ledger where user_id = v.viewer_id;

  -- at most one charge per ~minute, however often the client calls
  if v.last_tick_at is not null and now() - v.last_tick_at < interval '55 seconds' then
    return query select bal, v.minutes_billed;
    return;
  end if;

  select * into s from streams where id = v.stream_id;
  if s.status <> 'live' then
    -- paused or ended streams are never charged; the tick still counts as presence,
    -- and the next charge comes a full minute after the stream resumes
    update view_sessions set last_tick_at = now() where id = p_session;
    return query select bal, v.minutes_billed;
    return;
  end if;

  if bal < 1 then
    update view_sessions set ended_at = now() where id = p_session;
    raise exception 'insufficient_credits';
  end if;

  minute := v.minutes_billed + 1;
  select value::int into rate from app_config where key = 'streamer_rate_minor';
  select value into cur from app_config where key = 'payout_currency';

  insert into credit_ledger (user_id, delta, reason, ref)
  values (v.viewer_id, -1, 'watch', p_session::text || ':' || minute);

  insert into earnings_ledger (user_id, amount_minor, currency, reason, ref)
  select s.streamer_id,
         rate * (case when p.double_rate_until > now() then 2 else 1 end),
         cur, 'watch', p_session::text || ':' || minute
    from profiles p where p.id = s.streamer_id;

  update view_sessions set minutes_billed = minute, last_tick_at = now() where id = p_session;
  return query select bal - 1, minute;
end $$;

create or replace function public.end_view(p_session uuid) returns void
language sql security definer set search_path = public as $$
  update view_sessions set ended_at = now()
   where id = p_session and viewer_id = auth.uid() and ended_at is null
$$;

-- Reactions: only from someone currently watching, at most one a second
create or replace function public.react(p_stream uuid, p_kind public.reaction_kind) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from view_sessions
                  where stream_id = p_stream and viewer_id = auth.uid() and ended_at is null) then
    raise exception 'not_watching';
  end if;
  if exists (select 1 from reactions
              where stream_id = p_stream and viewer_id = auth.uid()
                and created_at > now() - interval '1 second') then
    return;
  end if;
  insert into reactions (stream_id, viewer_id, kind) values (p_stream, auth.uid(), p_kind);
end $$;

-- Reports: N distinct reports within an hour cut the stream at once
create or replace function public.report_stream(p_stream uuid, p_reason text, p_details text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  threshold int;
  recent int;
begin
  insert into reports (stream_id, reporter_id, reason, details)
  values (p_stream, auth.uid(), p_reason, p_details)
  on conflict (stream_id, reporter_id) do nothing;

  select value::int into threshold from app_config where key = 'auto_remove_reports';
  select count(*) into recent from reports
   where stream_id = p_stream and status = 'open' and created_at > now() - interval '1 hour';

  if recent >= threshold or p_reason in ('minor', 'nudity') then
    update streams set status = 'removed', ended_at = now(), removed_reason = 'reports:' || p_reason
     where id = p_stream and status in ('live', 'paused');
    update view_sessions set ended_at = now() where stream_id = p_stream and ended_at is null;
  end if;
end $$;

create or replace function public.block_streamer_of(p_stream uuid) returns void
language sql security definer set search_path = public as $$
  insert into blocks (viewer_id, streamer_id)
  select auth.uid(), s.streamer_id from streams s where s.id = p_stream
  on conflict do nothing
$$;

-- ---------------------------------------------------------------------------
-- Referrals (loop 3)
-- ---------------------------------------------------------------------------
create or replace function public.redeem_referral(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  inviter profiles;
  credits int;
  days int;
begin
  select * into me from profiles where id = auth.uid();
  if me.referred_by is not null then return 'already_redeemed'; end if;
  select * into inviter from profiles where referral_code = lower(trim(p_code));
  if inviter.id is null or inviter.id = me.id then return 'invalid_code'; end if;

  update profiles set referred_by = inviter.id where id = me.id;

  if me.wants_to_stream then
    select value::int into days from app_config where key = 'referral_double_rate_days';
    update profiles set double_rate_until = greatest(coalesce(double_rate_until, now()), now()) + make_interval(days => days)
     where id in (me.id, inviter.id);
    return 'double_rate';
  else
    select value::int into credits from app_config where key = 'referral_bonus_credits';
    insert into credit_ledger (user_id, delta, reason, ref) values
      (me.id, credits, 'referral_bonus', 'invitee:' || me.id),
      (inviter.id, credits, 'referral_bonus', 'inviter:' || me.id);
    return 'credits';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.app_config      enable row level security;
alter table public.cities          enable row level security;
alter table public.profiles        enable row level security;
alter table public.streams         enable row level security;
alter table public.view_sessions   enable row level security;
alter table public.credit_ledger   enable row level security;
alter table public.earnings_ledger enable row level security;
alter table public.reactions       enable row level security;
alter table public.reports         enable row level security;
alter table public.blocks          enable row level security;

create policy "config readable" on public.app_config for select to authenticated using (true);
create policy "cities readable" on public.cities for select to authenticated using (true);

create policy "own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- only these columns are user-editable; the rest change through functions and webhooks
revoke update on public.profiles from authenticated;
grant update (city_id, locale, is_adult_confirmed, wants_to_stream) on public.profiles to authenticated;

create policy "own streams" on public.streams for select to authenticated using (streamer_id = auth.uid());
create policy "own sessions" on public.view_sessions for select to authenticated using (viewer_id = auth.uid());
create policy "own credits" on public.credit_ledger for select to authenticated using (user_id = auth.uid());
create policy "own earnings" on public.earnings_ledger for select to authenticated using (user_id = auth.uid());
create policy "streamer sees reactions" on public.reactions for select to authenticated
  using (exists (select 1 from public.streams s where s.id = stream_id and s.streamer_id = auth.uid()));
create policy "own blocks" on public.blocks for select to authenticated using (viewer_id = auth.uid());
create policy "remove own blocks" on public.blocks for delete to authenticated using (viewer_id = auth.uid());
-- reports: no client access; moderators use the dashboard / service role

-- functions are the only write path
revoke all on function public.unlock_ready_cities() from public, anon, authenticated;

-- Realtime: the streamer's screen listens for new reactions
alter publication supabase_realtime add table public.reactions;
