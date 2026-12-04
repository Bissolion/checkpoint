-- Checkpoint v2 — rede social de jogos da família Steam
-- Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo quando houver atualização: ele não apaga dados.

create extension if not exists pg_net with schema extensions;

-- ============================================================ TABELAS

create table if not exists public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  display_name      text not null,
  avatar_url        text,
  bio               text,
  steam_id          text,
  steam_name        text,
  library_synced_at timestamptz,
  created_at        timestamptz not null default now()
);

create table if not exists public.games (
  appid bigint primary key,
  name  text not null
);
alter table public.games add column if not exists genres           text[];
alter table public.games add column if not exists categories       text[];
alter table public.games add column if not exists multiplayer      boolean;
alter table public.games add column if not exists coop             boolean;
alter table public.games add column if not exists metacritic       int;
alter table public.games add column if not exists description      text;
alter table public.games add column if not exists release_date     text;
alter table public.games add column if not exists is_free          boolean;
alter table public.games add column if not exists price_final      int;
alter table public.games add column if not exists price_initial    int;
alter table public.games add column if not exists discount_percent int default 0;
alter table public.games add column if not exists price_updated_at timestamptz;
alter table public.games add column if not exists details_at       timestamptz;
alter table public.games add column if not exists platform         text;   -- preenchido só em jogos fora da Steam
-- Capas oficiais (jogos novos da Steam guardam a capa num endereço com código, que só a API informa)
alter table public.games add column if not exists cover_url        text;   -- capa vertical 600x900
alter table public.games add column if not exists header_url       text;   -- imagem horizontal do topo da loja
alter table public.games add column if not exists assets_at        timestamptz;
-- Preços do IsThereAnyDeal (preenchidos pela função steam, ação "prices")
alter table public.games add column if not exists itad_id          text;
alter table public.games add column if not exists itad_url         text;   -- página do jogo no IsThereAnyDeal
alter table public.games add column if not exists itad_price       numeric; -- menor preço agora
alter table public.games add column if not exists itad_regular     numeric; -- preço cheio nessa loja
alter table public.games add column if not exists itad_cut         int;     -- % de desconto
alter table public.games add column if not exists itad_shop        text;
alter table public.games add column if not exists itad_deal_url    text;
alter table public.games add column if not exists itad_low         numeric; -- menor preço histórico
alter table public.games add column if not exists itad_low_shop    text;
alter table public.games add column if not exists itad_currency    text;
alter table public.games add column if not exists itad_at          timestamptz;

create table if not exists public.library (
  user_id          uuid   not null references public.profiles(id) on delete cascade,
  appid            bigint not null references public.games(appid) on delete cascade,
  playtime_minutes int    not null default 0,
  last_played      timestamptz,
  primary key (user_id, appid)
);
alter table public.library add column if not exists playtime_2weeks int not null default 0;
alter table public.library add column if not exists ach_checked_minutes int;  -- horas na última checagem de conquistas

create table if not exists public.entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid   not null references public.profiles(id) on delete cascade,
  appid      bigint not null references public.games(appid) on delete cascade,
  status     text check (status in ('quero','jogando','pausado','zerado','platinado','abandonado')),
  rating     numeric(2,1) check (rating is null or (rating between 0.5 and 5 and rating * 2 = floor(rating * 2))),
  review     text check (review is null or char_length(review) <= 10000),
  spoiler    boolean not null default false,
  favorite   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, appid)
);
-- preenchido quando o "zerado" foi detectado pela conquista de final do jogo (nome da conquista)
alter table public.entries add column if not exists auto_finish text;

create table if not exists public.likes (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  entry_id   uuid not null references public.entries(id)  on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

create table if not exists public.reactions (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  entry_id   uuid not null references public.entries(id)  on delete cascade,
  kind       text not null check (kind in ('concordo','discordo','haha','uau')),
  created_at timestamptz not null default now(),
  primary key (user_id, entry_id, kind)
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  entry_id   uuid not null references public.entries(id)  on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- Linha do tempo: horas jogadas na Steam (detectadas na sincronização) e mudanças de status
create table if not exists public.activity (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  appid       bigint references public.games(appid) on delete cascade,
  kind        text not null check (kind in ('played','status','import')),
  minutes     int,
  from_status text,
  to_status   text,
  created_at  timestamptz not null default now()
);

-- Diário de sessões ("joguei 2 h hoje")
create table if not exists public.sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid   not null references public.profiles(id) on delete cascade,
  appid      bigint not null references public.games(appid) on delete cascade,
  played_on  date   not null default current_date,
  minutes    int    not null check (minutes between 1 and 1440),
  note       text   check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('like','comment','reaction','rec','review_owned','sale')),
  entry_id   uuid references public.entries(id) on delete cascade,
  appid      bigint references public.games(appid) on delete cascade,
  extra      text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.recommendations (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid   not null references public.profiles(id) on delete cascade,
  to_user    uuid   not null references public.profiles(id) on delete cascade,
  appid      bigint not null references public.games(appid) on delete cascade,
  note       text check (note is null or char_length(note) <= 500),
  status     text not null default 'pendente' check (status in ('pendente','aceita','dispensada')),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

create table if not exists public.lists (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  ranked      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.list_items (
  list_id  uuid   not null references public.lists(id) on delete cascade,
  appid    bigint not null references public.games(appid) on delete cascade,
  position int    not null default 0,
  note     text,
  primary key (list_id, appid)
);

create table if not exists public.wishlist (
  user_id  uuid   not null references public.profiles(id) on delete cascade,
  appid    bigint not null references public.games(appid) on delete cascade,
  priority int,
  added_at timestamptz,
  primary key (user_id, appid)
);

-- Lista de desejos do próprio Checkpoint (independente da wishlist da Steam)
create table if not exists public.wants (
  user_id    uuid   not null default auth.uid() references public.profiles(id) on delete cascade,
  appid      bigint not null references public.games(appid) on delete cascade,
  note       text,
  created_at timestamptz not null default now(),
  primary key (user_id, appid)
);

create table if not exists public.achievements (
  user_id    uuid   not null references public.profiles(id) on delete cascade,
  appid      bigint not null references public.games(appid) on delete cascade,
  unlocked   int not null default 0,
  total      int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, appid)
);

create table if not exists public.challenges (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 120),
  kind       text not null check (kind in ('terminar','backlog','horas','reviews')),
  goal       int  not null check (goal > 0),
  starts_at  date not null default current_date,
  ends_at    date not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists entries_updated_idx  on public.entries (updated_at desc);
create index if not exists entries_appid_idx    on public.entries (appid);
create index if not exists library_appid_idx    on public.library (appid);
create index if not exists comments_entry_idx   on public.comments (entry_id);
create index if not exists likes_entry_idx      on public.likes (entry_id);
create index if not exists reactions_entry_idx  on public.reactions (entry_id);
create index if not exists activity_created_idx on public.activity (created_at desc);
create index if not exists sessions_created_idx on public.sessions (created_at desc);
create index if not exists notif_user_idx       on public.notifications (user_id, created_at desc);
create index if not exists list_items_list_idx  on public.list_items (list_id);
create index if not exists wishlist_appid_idx   on public.wishlist (appid);
create index if not exists wants_appid_idx      on public.wants (appid);

-- Configurações privadas (não ficam acessíveis pelo site)
create schema if not exists private;
create table if not exists private.settings (key text primary key, value text);
revoke all on schema private from anon, authenticated;

-- ============================================================ GATILHOS

-- Perfil automático ao criar conta
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)));
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Histórico de mudanças de status (alimenta os desafios)
create or replace function public.log_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare prev text := case when tg_op = 'UPDATE' then old.status end;
begin
  if new.status is not null and new.status is distinct from prev then
    insert into public.activity (user_id, appid, kind, from_status, to_status, created_at)
    values (new.user_id, new.appid, 'status', prev, new.status,
            case when new.auto_finish is not null then new.updated_at else now() end);  -- automático: data da conquista
  end if;
  return new;
end; $$;
drop trigger if exists entries_log_status on public.entries;
create trigger entries_log_status after insert or update of status on public.entries
  for each row execute procedure public.log_status();

-- Notificações
create or replace function public.notify_like()
returns trigger language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select user_id, appid into e from public.entries where id = new.entry_id;
  if e.user_id is not null and e.user_id <> new.user_id then
    insert into public.notifications (user_id, actor_id, kind, entry_id, appid)
    values (e.user_id, new.user_id, 'like', new.entry_id, e.appid);
  end if;
  return new;
end; $$;
drop trigger if exists likes_notify on public.likes;
create trigger likes_notify after insert on public.likes for each row execute procedure public.notify_like();

create or replace function public.notify_reaction()
returns trigger language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select user_id, appid into e from public.entries where id = new.entry_id;
  if e.user_id is not null and e.user_id <> new.user_id then
    insert into public.notifications (user_id, actor_id, kind, entry_id, appid, extra)
    values (e.user_id, new.user_id, 'reaction', new.entry_id, e.appid, new.kind);
  end if;
  return new;
end; $$;
drop trigger if exists reactions_notify on public.reactions;
create trigger reactions_notify after insert on public.reactions for each row execute procedure public.notify_reaction();

create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select user_id, appid into e from public.entries where id = new.entry_id;
  insert into public.notifications (user_id, actor_id, kind, entry_id, appid, extra)
  select distinct u, new.user_id, 'comment', new.entry_id, e.appid, left(new.body, 140)
  from (select e.user_id as u union select c.user_id from public.comments c where c.entry_id = new.entry_id) t
  where u is not null and u <> new.user_id;
  return new;
end; $$;
drop trigger if exists comments_notify on public.comments;
create trigger comments_notify after insert on public.comments for each row execute procedure public.notify_comment();

create or replace function public.notify_rec()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, actor_id, kind, appid, extra)
  values (new.to_user, new.from_user, 'rec', new.appid, new.note);
  return new;
end; $$;
drop trigger if exists recs_notify on public.recommendations;
create trigger recs_notify after insert on public.recommendations for each row execute procedure public.notify_rec();

-- Avisa quem também tem o jogo quando alguém escreve uma review
create or replace function public.notify_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.review is not null and (tg_op = 'INSERT' or old.review is null) then
    insert into public.notifications (user_id, actor_id, kind, entry_id, appid)
    select l.user_id, new.user_id, 'review_owned', new.id, new.appid
    from public.library l where l.appid = new.appid and l.user_id <> new.user_id;
  end if;
  return new;
end; $$;
drop trigger if exists entries_notify_review on public.entries;
create trigger entries_notify_review after insert or update of review on public.entries
  for each row execute procedure public.notify_review();

-- Discord: posta no canal quando alguém termina um jogo ou escreve review
create or replace function public.discord_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare url text; site text; uname text; gname text; verb text; msg text;
begin
  select value into url from private.settings where key = 'discord_webhook';
  if url is null or url = '' then return new; end if;
  -- "zerado" detectado pela conquista: não posta (evita enxurrada na primeira sincronização)
  if new.auto_finish is not null and (tg_op = 'INSERT' or old.auto_finish is null) then return new; end if;
  if new.status in ('zerado','platinado','abandonado') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    verb := case new.status when 'zerado' then 'zerou' when 'platinado' then 'fez 100% em' else 'abandonou' end;
  elsif new.review is not null and (tg_op = 'INSERT' or old.review is null) then
    verb := 'escreveu sobre';
  else
    return new;
  end if;
  select display_name into uname from public.profiles where id = new.user_id;
  select name into gname from public.games where appid = new.appid;
  select value into site from private.settings where key = 'site_url';
  msg := format('**%s** %s **%s**', uname, verb, gname);
  if new.rating is not null then
    msg := msg || ' ' || repeat('★', floor(new.rating)::int) || case when new.rating % 1 > 0 then '½' else '' end;
  end if;
  if new.review is not null and not new.spoiler then
    msg := msg || E'\n> ' || left(replace(new.review, E'\n', ' '), 280);
  elsif new.review is not null then
    msg := msg || E'\n> ||review com spoiler||';
  end if;
  if site is not null and site <> '' then msg := msg || E'\n' || rtrim(site, '/') || '/#jogo-' || new.appid; end if;
  perform net.http_post(url := url, body := jsonb_build_object('content', msg, 'username', 'Checkpoint'));
  return new;
exception when others then
  return new;
end; $$;
drop trigger if exists entries_discord on public.entries;
create trigger entries_discord after insert or update on public.entries
  for each row execute procedure public.discord_notify();

-- ============================================================ SEGURANÇA (RLS)
-- Quem tem conta vê tudo da família; cada um só mexe no que é seu.

alter table public.profiles        enable row level security;
alter table public.games           enable row level security;
alter table public.library         enable row level security;
alter table public.entries         enable row level security;
alter table public.likes           enable row level security;
alter table public.reactions       enable row level security;
alter table public.comments        enable row level security;
alter table public.activity        enable row level security;
alter table public.sessions        enable row level security;
alter table public.notifications   enable row level security;
alter table public.recommendations enable row level security;
alter table public.lists           enable row level security;
alter table public.list_items      enable row level security;
alter table public.wishlist        enable row level security;
alter table public.wants           enable row level security;
alter table public.achievements    enable row level security;
alter table public.challenges      enable row level security;

-- apaga políticas antigas para recriar (deixa o script re-executável)
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in
    ('profiles','games','library','entries','likes','reactions','comments','activity','sessions','notifications',
     'recommendations','lists','list_items','wishlist','wants','achievements','challenges')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- leitura liberada para quem tem conta
create policy ler on public.profiles        for select to authenticated using (true);
create policy ler on public.games           for select to authenticated using (true);
create policy ler on public.library         for select to authenticated using (true);
create policy ler on public.entries         for select to authenticated using (true);
create policy ler on public.likes           for select to authenticated using (true);
create policy ler on public.reactions       for select to authenticated using (true);
create policy ler on public.comments        for select to authenticated using (true);
create policy ler on public.activity        for select to authenticated using (true);
create policy ler on public.sessions        for select to authenticated using (true);
create policy ler on public.recommendations for select to authenticated using (true);
create policy ler on public.lists           for select to authenticated using (true);
create policy ler on public.list_items      for select to authenticated using (true);
create policy ler on public.wishlist        for select to authenticated using (true);
create policy ler on public.wants           for select to authenticated using (true);
create policy ler on public.achievements    for select to authenticated using (true);
create policy ler on public.challenges      for select to authenticated using (true);
create policy ler_minhas on public.notifications for select to authenticated using (user_id = (select auth.uid()));

-- escrita
create policy editar_meu on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy inserir on public.games for insert to authenticated with check (true);
create policy editar  on public.games for update to authenticated using (true) with check (true);

create policy inserir on public.library for insert to authenticated with check (user_id = (select auth.uid()));
create policy editar  on public.library for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy apagar  on public.library for delete to authenticated using (user_id = (select auth.uid()));

create policy inserir on public.entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy editar  on public.entries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy apagar  on public.entries for delete to authenticated using (user_id = (select auth.uid()));

create policy inserir on public.likes     for insert to authenticated with check (user_id = (select auth.uid()));
create policy apagar  on public.likes     for delete to authenticated using (user_id = (select auth.uid()));
create policy inserir on public.reactions for insert to authenticated with check (user_id = (select auth.uid()));
create policy apagar  on public.reactions for delete to authenticated using (user_id = (select auth.uid()));
create policy inserir on public.comments  for insert to authenticated with check (user_id = (select auth.uid()));
create policy apagar  on public.comments  for delete to authenticated using (user_id = (select auth.uid()));

create policy inserir on public.sessions for insert to authenticated with check (user_id = (select auth.uid()));
create policy editar  on public.sessions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy apagar  on public.sessions for delete to authenticated using (user_id = (select auth.uid()));

create policy editar_minhas on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy apagar_minhas on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

create policy inserir on public.recommendations for insert to authenticated with check (from_user = (select auth.uid()));
create policy editar  on public.recommendations for update to authenticated using ((select auth.uid()) in (from_user, to_user));
create policy apagar  on public.recommendations for delete to authenticated using (from_user = (select auth.uid()));

create policy inserir on public.lists for insert to authenticated with check (user_id = (select auth.uid()));
create policy editar  on public.lists for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy apagar  on public.lists for delete to authenticated using (user_id = (select auth.uid()));
create policy inserir on public.list_items for insert to authenticated with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy editar  on public.list_items for update to authenticated using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy apagar  on public.list_items for delete to authenticated using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));

create policy inserir on public.challenges for insert to authenticated with check (created_by = (select auth.uid()));
create policy editar  on public.challenges for update to authenticated using (created_by = (select auth.uid()));
create policy apagar  on public.challenges for delete to authenticated using (created_by = (select auth.uid()));

create policy inserir on public.wants for insert to authenticated with check (user_id = (select auth.uid()));
create policy editar  on public.wants for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy apagar  on public.wants for delete to authenticated using (user_id = (select auth.uid()));

-- activity, wishlist e achievements são escritos só pelo servidor (função steam e gatilhos)

-- ============================================================ TEMPO REAL
do $$ declare t text; begin
  foreach t in array array['entries','comments','likes','reactions','sessions','activity','notifications','recommendations','wants'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when others then null; end;
  end loop;
end $$;
