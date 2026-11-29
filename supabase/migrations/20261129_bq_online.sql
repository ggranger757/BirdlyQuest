-- BirdlyQuest online: duels by name / friend code, and leaderboards.
-- No sign-up: each phone makes a random secret when it goes online. Only its SHA-256 is stored.
-- Every table has row level security on and no policies, so the anon key can't read or write them directly.
-- Everything goes through the bq_* functions below (security definer), which check the secret for writes.

-- ── tables ─────────────────────────────────────────────────────────────────────────────────
create table public.bq_players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_flag boolean not null default false,      -- name was reset after reports; the app asks for a new one
  friend_code text not null unique,
  region text not null default 'US',              -- 'US' or 'US-IL'
  country text generated always as (split_part(region, '-', 1)) stored,
  trainer_level int not null default 1,
  xp int not null default 0,
  species text[] not null default '{}',           -- discovered species ids
  species_count int not null default 0,
  trials_cleared int not null default 0,
  lens text not null default 'ripple',
  duel_wins int not null default 0,               -- online wins, attacking or defending (server-counted)
  duel_losses int not null default 0,
  qr_wins int not null default 0,                 -- QR-code duel wins (reported by the app)
  team text,                                      -- the app's duel code for the team others can challenge
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index bq_players_country on public.bq_players (country);
create index bq_players_region on public.bq_players (region);
create index bq_players_species on public.bq_players using gin (species);
create index bq_players_name on public.bq_players (lower(name) text_pattern_ops);

create table public.bq_secrets (
  player_id uuid primary key references public.bq_players (id) on delete cascade,
  hash text not null
);

-- each player's totals at the start of the week (first sync of the week), so "this week" = now − baseline
create table public.bq_weeks (
  player_id uuid not null references public.bq_players (id) on delete cascade,
  week date not null,
  xp int not null, species_count int not null, trials_cleared int not null, wins int not null,
  primary key (player_id, week)
);

create table public.bq_duels (
  id bigint generated always as identity primary key,
  challenger uuid not null references public.bq_players (id) on delete cascade,
  defender uuid not null references public.bq_players (id) on delete cascade,
  challenger_won boolean not null,
  counted boolean not null,                       -- only the first 3 a day between two players count for stats
  created_at timestamptz not null default now()
);
create index bq_duels_challenger on public.bq_duels (challenger, created_at desc);
create index bq_duels_defender on public.bq_duels (defender, created_at desc);

create table public.bq_friends (
  player_id uuid not null references public.bq_players (id) on delete cascade,
  friend_id uuid not null references public.bq_players (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_id, friend_id),
  check (player_id <> friend_id)
);

create table public.bq_reports (
  reporter uuid not null references public.bq_players (id) on delete cascade,
  player uuid not null references public.bq_players (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  primary key (reporter, player)
);

create table public.bq_hits (key text not null, at timestamptz not null default now());
create index bq_hits_key on public.bq_hits (key, at);

do $$ declare t text; begin
  foreach t in array array['bq_players','bq_secrets','bq_weeks','bq_duels','bq_friends','bq_reports','bq_hits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ── helpers ────────────────────────────────────────────────────────────────────────────────
create function public.bq_week() returns date language sql stable set search_path = '' as
$$ select (date_trunc('week', now() at time zone 'utc'))::date $$;

create function public.bq_hash(p_secret text) returns text language sql immutable set search_path = '' as
$$ select encode(extensions.digest(convert_to(p_secret, 'UTF8'), 'sha256'), 'hex') $$;

create function public.bq_auth(p_id uuid, p_secret text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is null or length(p_secret) < 32
     or not exists (select 1 from public.bq_secrets s where s.player_id = p_id and s.hash = public.bq_hash(p_secret)) then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;
end $$;

-- simple rate limit: at most p_max hits per key within p_window
create function public.bq_allow(p_key text, p_max int, p_window interval) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if random() < 0.02 then delete from public.bq_hits where at < now() - interval '2 days'; end if;
  if (select count(*) from public.bq_hits h where h.key = p_key and h.at > now() - p_window) >= p_max then return false; end if;
  insert into public.bq_hits (key) values (p_key);
  return true;
end $$;

create function public.bq_ip() returns text language sql stable set search_path = '' as $$
  select coalesce(trim(split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1)), 'unknown')
$$;

-- Name check. Returns null when fine, otherwise a short reason the app can show.
-- Bird names are full of words that look rude to a naive filter (Bushtit, Woodcock, Booby, Dickcissel, Shag),
-- so short words are matched only as whole words and only clear profanity is matched inside other words.
create function public.bq_name_problem(p_name text) returns text language plpgsql immutable set search_path = '' as $$
declare
  n text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  leet text; squashed text; w text;
  inside text[] := array['fuck','fuk','fvck','shit','cunt','nigg','niga','faggot','fagot','whore','slut','bitch','bastard','porn',
    'penis','vagina','pussy','dildo','jizz','cocksuck','motherf','asshole','retard','hitler','nazi','rapist','molest','wank',
    'twat','horny','nudes','sexy','xxx','tranny','kike','chink','killyourself','neckyourself'];
  whole text[] := array['ass','arse','cock','dick','cum','sex','rape','raped','kys','kill','pedo','spic','coon','dyke','homo',
    'hoe','hoes','fag','fags','nig','nude','naked','admin','moderator','official','staff','birdlyquest','anus','boner','tits','titty'];
begin
  if length(n) < 3 then return 'Use at least 3 letters.'; end if;
  if length(n) > 16 then return 'Use 16 characters or fewer.'; end if;
  if n !~ '^[[:alnum:] ._''-]+$' then return 'Use letters, numbers, spaces, dots, dashes or apostrophes.'; end if;
  if n !~ '[[:alpha:]]' then return 'Include at least one letter.'; end if;
  leet := translate(lower(n), '013457@$!|', 'oieastasii');
  squashed := regexp_replace(leet, '[^a-z]', '', 'g');
  foreach w in array inside loop if position(w in squashed) > 0 then return 'Please pick a friendlier name.'; end if; end loop;
  if squashed = any(whole) then return 'Please pick a friendlier name.'; end if;
  foreach w in array regexp_split_to_array(regexp_replace(leet, '[^a-z]+', ' ', 'g'), ' ') loop
    if w = any(whole) then return 'Please pick a friendlier name.'; end if;
  end loop;
  return null;
end $$;

create function public.bq_clean_name(p_name text) returns text language sql immutable set search_path = '' as
$$ select regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g') $$;

create function public.bq_new_code() returns text language plpgsql set search_path = '' as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := ''; for i in 1..6 loop c := c || substr(a, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.bq_players p where p.friend_code = c);
  end loop;
  return c;
end $$;

-- what everyone may see about a player
create function public.bq_public(p public.bq_players) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'code', p.friend_code, 'region', p.region, 'level', p.trainer_level,
    'xp', p.xp, 'species', p.species_count, 'trials', p.trials_cleared, 'lens', p.lens, 'wins', p.duel_wins + p.qr_wins,
    'online_wins', p.duel_wins, 'online_losses', p.duel_losses, 'team', p.team, 'last_seen', p.last_seen)
$$;

-- ── API (called by the app) ────────────────────────────────────────────────────────────────
create function public.bq_check_name(p_name text) returns text language sql stable security definer set search_path = '' as
$$ select public.bq_name_problem(p_name) $$;

create function public.bq_register(p_secret text, p_name text, p_region text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare why text := public.bq_name_problem(p_name); p public.bq_players;
begin
  if p_secret is null or length(p_secret) < 32 or length(p_secret) > 128 then raise exception 'bad_secret' using errcode = 'P0001'; end if;
  if why is not null then raise exception 'name: %', why using errcode = 'P0001'; end if;
  if not public.bq_allow('reg:' || public.bq_ip(), 5, interval '1 hour') then raise exception 'slow_down' using errcode = 'P0001'; end if;
  insert into public.bq_players (name, friend_code, region)
  values (public.bq_clean_name(p_name), public.bq_new_code(), case when p_region ~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$' then p_region else 'US' end)
  returning * into p;
  insert into public.bq_secrets values (p.id, public.bq_hash(p_secret));
  return public.bq_public(p);
end $$;

-- Push the app's current numbers. p = {name, region, level, xp, species[], trials, lens, qr_wins, team}
create function public.bq_sync(p_id uuid, p_secret text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare old public.bq_players; cur public.bq_players; nm text; why text; sp text[]; tm text;
begin
  perform public.bq_auth(p_id, p_secret);
  select * into old from public.bq_players where id = p_id for update;
  -- remember where this week started
  insert into public.bq_weeks values (p_id, public.bq_week(), old.xp, old.species_count, old.trials_cleared, old.duel_wins + old.qr_wins)
  on conflict do nothing;
  nm := public.bq_clean_name(p ->> 'name');
  why := case when nm = '' or nm = old.name then null else public.bq_name_problem(nm) end;
  select coalesce(array_agg(distinct x order by x), '{}') into sp
    from (select jsonb_array_elements_text(coalesce(p -> 'species', '[]'::jsonb)) x) s where x ~ '^[a-z0-9_-]{2,40}$';
  tm := p ->> 'team';
  update public.bq_players set
    name = case when nm <> '' and nm <> old.name and why is null then nm else name end,
    name_flag = case when nm <> '' and nm <> old.name and why is null then false else name_flag end,
    region = case when (p ->> 'region') ~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$' then p ->> 'region' else region end,
    trainer_level = least(50, greatest(1, coalesce((p ->> 'level')::int, trainer_level))),
    xp = least(50000000, greatest(0, coalesce((p ->> 'xp')::int, xp))),
    species = sp[1:3000],
    species_count = least(3000, coalesce(array_length(sp, 1), 0)),
    trials_cleared = least(100, greatest(0, coalesce((p ->> 'trials')::int, trials_cleared))),
    lens = case when (p ->> 'lens') ~ '^[a-z0-9-]{1,24}$' then p ->> 'lens' else lens end,
    qr_wins = least(100000, greatest(0, coalesce((p ->> 'qr_wins')::int, qr_wins))),
    team = case when tm is null then team when tm ~ '^[A-Za-z0-9_-]{4,600}$' then tm else team end,
    last_seen = now()
  where id = p_id returning * into cur;
  return public.bq_public(cur) || jsonb_build_object('name_flag', cur.name_flag, 'name_error', why);
end $$;

create function public.bq_leave(p_id uuid, p_secret text) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.bq_auth(p_id, p_secret); delete from public.bq_players where id = p_id; end $$;

create function public.bq_player(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as
$$ select public.bq_public(p) from public.bq_players p where p.id = p_id $$;

-- Search by friend code (exact) or name (starts with). Empty query: players near your level who have a team posted.
create function public.bq_find(p_query text, p_me uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := public.bq_clean_name(p_query); lv int; pat text;
begin
  select trainer_level into lv from public.bq_players where id = p_me;
  if q = '' then
    return coalesce((select jsonb_agg(public.bq_public(s.x) order by s.ord) from (
      select x, row_number() over (order by abs(x.trainer_level - coalesce(lv, x.trainer_level)), x.last_seen desc) as ord
      from public.bq_players x where x.team is not null and x.id is distinct from p_me and x.last_seen > now() - interval '60 days'
      order by ord limit 20) s), '[]');
  end if;
  pat := replace(replace(replace(lower(q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((select jsonb_agg(public.bq_public(s.x) order by s.ord) from (
    select x, row_number() over (order by (x.friend_code = upper(q)) desc, lower(x.name)) as ord
    from public.bq_players x where x.id is distinct from p_me and (x.friend_code = upper(q) or lower(x.name) like pat)
    order by ord limit 20) s), '[]');
end $$;

-- A finished online duel (the challenger's app reports it). Counts toward stats for the first 3 a day between two players.
create function public.bq_record_duel(p_id uuid, p_secret text, p_foe uuid, p_won boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int; counted boolean;
begin
  perform public.bq_auth(p_id, p_secret);
  if p_foe = p_id or not exists (select 1 from public.bq_players where id = p_foe) then raise exception 'no_such_player' using errcode = 'P0001'; end if;
  if not public.bq_allow('duel:' || p_id, 80, interval '1 day') then raise exception 'slow_down' using errcode = 'P0001'; end if;
  select count(*) into n from public.bq_duels d where d.created_at > now() - interval '1 day' and d.counted
    and ((d.challenger = p_id and d.defender = p_foe) or (d.challenger = p_foe and d.defender = p_id));
  counted := n < 3;
  insert into public.bq_duels (challenger, defender, challenger_won, counted) values (p_id, p_foe, p_won, counted);
  if counted then
    update public.bq_players set duel_wins = duel_wins + (case when p_won then 1 else 0 end), duel_losses = duel_losses + (case when p_won then 0 else 1 end) where id = p_id;
    update public.bq_players set duel_wins = duel_wins + (case when p_won then 0 else 1 end), duel_losses = duel_losses + (case when p_won then 1 else 0 end) where id = p_foe;
  end if;
  insert into public.bq_friends (player_id, friend_id) values (p_id, p_foe), (p_foe, p_id) on conflict do nothing;
  return jsonb_build_object('counted', counted);
end $$;

-- Your recent duels: ones you started and ones where someone challenged your team.
create function public.bq_inbox(p_id uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.bq_auth(p_id, p_secret);
  return coalesce((select jsonb_agg(r order by r.at desc) from (
    select d.created_at as at, (d.defender = p_id) as defended,
           case when d.defender = p_id then not d.challenger_won else d.challenger_won end as won,
           public.bq_public(o) as other
    from public.bq_duels d join public.bq_players o on o.id = case when d.defender = p_id then d.challenger else d.defender end
    where d.challenger = p_id or d.defender = p_id order by d.created_at desc limit 30) r), '[]');
end $$;

create function public.bq_friends_list(p_id uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.bq_auth(p_id, p_secret);
  return coalesce((select jsonb_agg(public.bq_public(p) order by lower(p.name))
    from public.bq_friends f join public.bq_players p on p.id = f.friend_id where f.player_id = p_id), '[]');
end $$;

create function public.bq_add_friend(p_id uuid, p_secret text, p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare f public.bq_players;
begin
  perform public.bq_auth(p_id, p_secret);
  select * into f from public.bq_players where friend_code = upper(trim(p_code));
  if f.id is null then raise exception 'no_such_code' using errcode = 'P0001'; end if;
  if f.id = p_id then raise exception 'own_code' using errcode = 'P0001'; end if;
  insert into public.bq_friends (player_id, friend_id) values (p_id, f.id) on conflict do nothing;
  return public.bq_public(f);
end $$;

create function public.bq_remove_friend(p_id uuid, p_secret text, p_friend uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.bq_auth(p_id, p_secret); delete from public.bq_friends where player_id = p_id and friend_id = p_friend; end $$;

-- Report a name. After 3 different players report it, the name resets to "Birder <code>" and its owner is asked to pick a new one.
create function public.bq_report(p_id uuid, p_secret text, p_player uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.bq_auth(p_id, p_secret);
  if p_player = p_id then return; end if;
  if not public.bq_allow('report:' || p_id, 10, interval '1 day') then raise exception 'slow_down' using errcode = 'P0001'; end if;
  insert into public.bq_reports (reporter, player, reason) values (p_id, p_player, left(p_reason, 200)) on conflict do nothing;
  if (select count(*) from public.bq_reports where player = p_player) >= 3 then
    update public.bq_players set name = 'Birder ' || friend_code, name_flag = true where id = p_player;
    delete from public.bq_reports where player = p_player;
  end if;
end $$;

-- Leaderboard. p_stat: level | species | wins | trials. p_period: all | week.
-- Filters (all optional): p_country ('US'), p_region ('US-IL'), p_bird (a species id they've discovered), p_friends with p_me.
create function public.bq_board(p_stat text, p_period text default 'all', p_country text default null, p_region text default null,
    p_bird text default null, p_me uuid default null, p_friends boolean default false, p_limit int default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare wk date := public.bq_week(); lim int := least(100, greatest(1, coalesce(p_limit, 50)));
begin
  return (with base as (
      select p as pl, p.id, p.trainer_level, p.xp, p.created_at,
        case when p_period = 'week' then case p_stat
            when 'species' then p.species_count - coalesce(w.species_count, p.species_count)
            when 'wins' then (p.duel_wins + p.qr_wins) - coalesce(w.wins, p.duel_wins + p.qr_wins)
            when 'trials' then p.trials_cleared - coalesce(w.trials_cleared, p.trials_cleared)
            else p.xp - coalesce(w.xp, p.xp) end
          else case p_stat
            when 'species' then p.species_count
            when 'wins' then p.duel_wins + p.qr_wins
            when 'trials' then p.trials_cleared
            else p.xp end end as value
      from public.bq_players p left join public.bq_weeks w on w.player_id = p.id and w.week = wk
      where (p_country is null or p.country = p_country)
        and (p_region is null or p.region = p_region)
        and (p_bird is null or p.species @> array[p_bird])
        and (not coalesce(p_friends, false) or p.id = p_me or p.id in (select f.friend_id from public.bq_friends f where f.player_id = p_me))
    ), ranked as (
      select b.*, row_number() over (order by b.value desc, b.trainer_level desc, b.xp desc, b.created_at) as rank
      from base b where p_period <> 'week' or b.value > 0
    )
    select jsonb_build_object(
      'week_start', wk,
      'total', (select count(*) from ranked),
      'rows', coalesce((select jsonb_agg(public.bq_public(r.pl) || jsonb_build_object('rank', r.rank, 'value', r.value) order by r.rank)
                        from (select * from ranked order by rank limit lim) r), '[]'),
      'me', (select public.bq_public(r.pl) || jsonb_build_object('rank', r.rank, 'value', r.value) from ranked r where r.id = p_me)));
end $$;

-- ── permissions: the app may only call the API functions ───────────────────────────────────────
-- (only BirdlyQuest's own bq_* functions: other apps share this project)
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'bq\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.bq_check_name(text), public.bq_register(text, text, text), public.bq_sync(uuid, text, jsonb),
  public.bq_leave(uuid, text), public.bq_player(uuid), public.bq_find(text, uuid), public.bq_record_duel(uuid, text, uuid, boolean),
  public.bq_inbox(uuid, text), public.bq_friends_list(uuid, text), public.bq_add_friend(uuid, text, text),
  public.bq_remove_friend(uuid, text, uuid), public.bq_report(uuid, text, uuid, text),
  public.bq_board(text, text, text, text, text, uuid, boolean, int) to anon, authenticated;
