-- 1. Swiping is free: the first seconds of every stream cost nothing, and coming
--    back to a stream continues the same viewing session instead of charging again.
-- 2. Free credits (sign-up, invites) let people watch but never become cash, and a
--    balance can only be paid out once.
-- 3. Nobody is charged while a stream is still inside its privacy delay.

insert into public.app_config (key, value) values ('free_preview_seconds', '10');

-- Was 4. At 2 (CHF 0.02) every planned credit pack covers the payout after VAT and
-- store fees; see "What a credit has to earn" in the README before changing it.
update public.app_config set value = '2' where key = 'streamer_rate_minor';

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------
alter table public.credit_ledger add column is_free boolean not null default false;
update public.credit_ledger set is_free = true where reason in ('signup_bonus', 'referral_bonus');
-- existing viewers: treat the first minutes they watched as the free ones
update public.credit_ledger l set is_free = true
  from (select w.id,
               row_number() over (partition by w.user_id order by w.id) as n,
               (select coalesce(sum(f.delta), 0) from public.credit_ledger f
                 where f.user_id = w.user_id and f.reason in ('signup_bonus', 'referral_bonus')) as granted
          from public.credit_ledger w where w.reason = 'watch') x
 where l.id = x.id and x.n <= x.granted;

-- Bonuses are always free credits, whichever function grants them.
create or replace function public.mark_bonus_credits_free() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.reason in ('signup_bonus', 'referral_bonus') then new.is_free := true; end if;
  return new;
end $$;
create trigger credit_ledger_mark_free
  before insert on public.credit_ledger
  for each row execute function public.mark_bonus_credits_free();

alter table public.view_sessions
  add column resumed_at timestamptz not null default now(),   -- start of the current visit
  add column preview_used interval not null default '0';      -- free time used on earlier visits
update public.view_sessions set resumed_at = started_at;
create index view_sessions_viewer_stream on public.view_sessions (viewer_id, stream_id);

-- When the first delayed frame can reach viewers. Before that they only see the
-- "back soon" card, so the stream is not in the feed and is not charged.
alter table public.streams add column visible_from timestamptz not null default now();

create or replace function public.set_visible_from() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or (old.status = 'paused' and new.status = 'live') then
    new.visible_from := now() + make_interval(secs => new.delay_seconds);
  end if;
  return new;
end $$;
create trigger streams_visible_from
  before insert or update of status on public.streams
  for each row execute function public.set_visible_from();

-- ---------------------------------------------------------------------------
-- Watching
-- ---------------------------------------------------------------------------
-- Ends a viewer's open visits and remembers how much free time each one used.
create or replace function public.close_views(p_viewer uuid, p_session uuid default null) returns void
language sql security definer set search_path = public as $$
  update view_sessions
     set ended_at = now(),
         preview_used = preview_used + case when minutes_billed = 0 then now() - resumed_at else interval '0' end
   where viewer_id = p_viewer and ended_at is null
     and (p_session is null or id = p_session)
$$;

create or replace function public.end_view(p_session uuid) returns void
language sql security definer set search_path = public as $$
  select close_views(auth.uid(), p_session)
$$;

create or replace function public.start_view(p_stream uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  s streams;
  sid uuid;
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

  -- one open session per viewer; two calls at once must not open two
  perform pg_advisory_xact_lock(hashtext(me.id::text));
  perform close_views(me.id);

  -- coming back to a stream continues the earlier session: the rest of a paid
  -- minute is still paid, and the free preview is only given once per stream
  select id into sid from view_sessions
   where viewer_id = me.id and stream_id = p_stream
   order by started_at desc limit 1;
  if sid is not null then
    update view_sessions set ended_at = null, resumed_at = now() where id = sid;
  else
    insert into view_sessions (stream_id, viewer_id) values (p_stream, me.id) returning id into sid;
  end if;
  return sid;
end $$;

-- The client calls this once when it opens a stream, then again after `next_charge_in`
-- seconds. Whatever the client does, a minute is charged at most once.
drop function public.watch_tick(uuid);
create function public.watch_tick(p_session uuid)
returns table (balance int, minutes_billed int, next_charge_in int, is_preview boolean)
language plpgsql security definer set search_path = public as $$
declare
  v view_sessions;
  s streams;
  bal int;
  free_bal int;
  use_free boolean;
  preview interval;
  previewed interval;
  minute int;
  rate int;
  cur text;
begin
  select * into v from view_sessions where id = p_session and viewer_id = auth.uid() for update;
  if v.id is null or v.ended_at is not null then raise exception 'session_not_active'; end if;

  -- serialise all money movements of this viewer
  perform pg_advisory_xact_lock(hashtext(v.viewer_id::text));
  select coalesce(sum(delta), 0), coalesce(sum(delta) filter (where is_free), 0)
    into bal, free_bal from credit_ledger where user_id = v.viewer_id;

  -- at most one charge per ~minute, however often the client calls
  if v.last_tick_at is not null and now() - v.last_tick_at < interval '55 seconds' then
    return query select bal, v.minutes_billed,
      greatest(1, ceil(60 - extract(epoch from now() - v.last_tick_at))::int), false;
    return;
  end if;

  select * into s from streams where id = v.stream_id;
  if s.status <> 'live' or s.visible_from > now() then
    -- paused, ended or still inside the privacy delay: never charged; the tick still
    -- counts as presence, and the next charge comes a full minute later
    update view_sessions set last_tick_at = now() where id = p_session;
    return query select bal, v.minutes_billed, 60, false;
    return;
  end if;

  -- the first seconds of a stream are free, so people can swipe around
  if v.minutes_billed = 0 then
    select make_interval(secs => value::int) into preview from app_config where key = 'free_preview_seconds';
    previewed := v.preview_used + (now() - v.resumed_at);
    if previewed < preview then
      return query select bal, 0, greatest(1, ceil(extract(epoch from preview - previewed))::int), true;
      return;
    end if;
  end if;

  if bal < 1 then
    -- end the visit without an exception, which would roll the update back
    perform close_views(v.viewer_id, p_session);
    return query select bal, v.minutes_billed, 0, false;
    return;
  end if;

  minute := v.minutes_billed + 1;
  use_free := free_bal > 0;   -- free credits are spent first
  select value::int into rate from app_config where key = 'streamer_rate_minor';
  select value into cur from app_config where key = 'payout_currency';

  insert into credit_ledger (user_id, delta, reason, ref, is_free)
  values (v.viewer_id, -1, 'watch', p_session::text || ':' || minute, use_free);

  -- only bought credits pay the streamer; otherwise invented accounts could be cashed out
  if not use_free then
    insert into earnings_ledger (user_id, amount_minor, currency, reason, ref)
    select s.streamer_id,
           rate * (case when p.double_rate_until > now() then 2 else 1 end),
           cur, 'watch', p_session::text || ':' || minute
      from profiles p where p.id = s.streamer_id;
  end if;

  update view_sessions vs set minutes_billed = minute, last_tick_at = now() where vs.id = p_session;
  return query select bal - 1, minute, 60, false;
end $$;

-- ---------------------------------------------------------------------------
-- Feed and stats: count a returning viewer from their current visit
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
             and greatest(v.last_tick_at, v.resumed_at) > now() - interval '2 minutes'),
         (select count(*)::int from reactions r where r.stream_id = s.id and r.kind = 'heart'),
         s.started_at,
         c.country_code
  from streams s
  join profiles p on p.id = s.streamer_id
  join cities c on c.id = s.city_id
  where s.status = 'live'
    and s.visible_from <= now()
    and c.unlocked_at is not null
    and (p_city is null or s.city_id = p_city)
    and s.streamer_id <> auth.uid()
    and not exists (select 1 from blocks b where b.viewer_id = auth.uid() and b.streamer_id = s.streamer_id)
  order by s.started_at desc
  limit least(p_limit, 50)
$$;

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
        and greatest(v.last_tick_at, v.resumed_at) > now() - interval '2 minutes'),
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
-- Payouts: check the balance and take it in one locked step
-- ---------------------------------------------------------------------------
-- Summing in the database also avoids the API's row limit, which would misread the
-- balance of anyone with a long history. Only the payout-request function calls this.
create or replace function public.begin_payout(p_user uuid)
returns table (status text, amount_minor int, currency text, ref text, account text)
language plpgsql security definer set search_path = public as $$
declare
  p profiles;
  total int;
  minimum int;
  cur text;
  new_ref text;
begin
  select * into p from profiles where id = p_user for update;   -- one payout at a time per person
  if p.stripe_account_id is null or not p.payouts_enabled then
    return query select 'payouts_not_enabled', 0, null::text, null::text, null::text; return;
  end if;
  if p.is_banned then
    return query select 'banned', 0, null::text, null::text, null::text; return;
  end if;

  select value::int into minimum from app_config where key = 'min_payout_minor';
  select value into cur from app_config where key = 'payout_currency';
  select coalesce(sum(e.amount_minor), 0)::int into total from earnings_ledger e where e.user_id = p_user;
  if total < minimum then
    return query select 'below_minimum', total, cur, null::text, null::text; return;
  end if;

  new_ref := 'payout:' || p_user || ':' || gen_random_uuid();
  insert into earnings_ledger (user_id, amount_minor, currency, reason, ref)
  values (p_user, -total, cur, 'payout', new_ref);
  return query select 'ready', total, cur, new_ref, p.stripe_account_id;
end $$;

-- Supabase grants new functions to everyone by default; these are internal
revoke all on function public.begin_payout(uuid) from public, anon, authenticated;
grant execute on function public.begin_payout(uuid) to service_role;
revoke all on function public.close_views(uuid, uuid) from public, anon, authenticated;
revoke all on function public.mark_bonus_credits_free() from public, anon, authenticated;
revoke all on function public.set_visible_from() from public, anon, authenticated;
