-- GlowUp: Arkadaş ilerlemesi (bugün kaç iş bitti, seri, haftanın 7 noktası) ve alkış
-- Önce friends.sql çalıştırılmış olmalı. Sonra: SQL Editor → New query → bu dosyanın tamamını yapıştır → Run.
-- Tekrar çalıştırmak zararsızdır.
--
-- Gizlilik: friend_progress tablosunda satır olması = paylaşım açık. Kapatınca satır hemen silinir.
-- Satırda sadece sayılar vardır; rutin adı, ürün, not, ölçü ya da takviye için yer yoktur.
-- Tabloları uygulama doğrudan okuyamaz (RLS açık, politika yok); sadece kabul edilmiş arkadaşlar fonksiyonla görür.

create table if not exists public.friend_progress (
  user_id    uuid primary key references auth.users on delete cascade,
  day        date,
  done       smallint not null default 0,
  total      smallint not null default 0,
  streak     smallint not null default 0,
  week       text not null default '-------', -- pazartesiden pazara: 1 hepsi bitti, 0 bitmedi, - plan yok ya da gelecek
  updated_at timestamptz not null default now(),
  check (done between 0 and total and total <= 500 and streak between 0 and 5000 and week ~ '^[10-]{7}$')
);

create table if not exists public.friend_claps (
  sender     uuid not null references auth.users on delete cascade,
  recipient  uuid not null references auth.users on delete cascade,
  seen       boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (sender, recipient)
);
create index if not exists friend_claps_recipient on public.friend_claps (recipient);
-- Tepki türü: her tür ayrı satır (alkış, alev, go girl, hadi yaparsın, parlıyorsun, taç)
alter table public.friend_claps add column if not exists kind text not null default 'clap';
alter table public.friend_claps drop constraint if exists friend_claps_pkey;
alter table public.friend_claps add constraint friend_claps_pkey primary key (sender, recipient, kind);
alter table public.friend_claps drop constraint if exists friend_claps_kind;
alter table public.friend_claps add constraint friend_claps_kind check (kind in ('clap', 'fire', 'go', 'cheer', 'glow', 'crown'));

alter table public.friend_progress enable row level security;
alter table public.friend_claps    enable row level security;
revoke all on public.friend_progress, public.friend_claps from anon, authenticated;

-- Aç / kapat. Sadece kendi satırım.
create or replace function public.progress_share(p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_on is null then return false; end if;
  if p_on then insert into friend_progress (user_id) values (auth.uid()) on conflict do nothing;
  else delete from friend_progress where user_id = auth.uid(); end if;
  return true;
end $$;

-- Günün özeti. Paylaşım kapalıysa hiçbir şey yazmaz (başka cihazda kapatılmışsa yeniden açılmasın).
create or replace function public.progress_push(p_day date, p_done integer, p_total integer, p_streak integer, p_week text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_day is null or p_day not between current_date - 1 and current_date + 1 then return false; end if;
  if p_total is null or p_total not between 0 and 500 or p_done is null or p_done not between 0 and p_total
     or p_streak is null or p_streak not between 0 and 5000 or p_week is null or p_week !~ '^[10-]{7}$' then return false; end if;
  update friend_progress set day = p_day, done = p_done, total = p_total, streak = p_streak, week = p_week, updated_at = now()
    where user_id = auth.uid();
  return found;
end $$;

-- Tepki gönder: sadece ilerlemesini paylaşan arkadaşa, aynı tepkiyi aynı kişiye 12 saatte bir
drop function if exists public.clap_send(uuid);
create or replace function public.clap_send(p_user uuid, p_kind text default 'clap') returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not coalesce(are_friends(me, p_user), false) or not exists (select 1 from friend_progress where user_id = p_user) then return false; end if;
  if p_kind is null or p_kind not in ('clap', 'fire', 'go', 'cheer', 'glow', 'crown') then return false; end if;
  insert into friend_claps as c (sender, recipient, kind) values (me, p_user, p_kind)
    on conflict (sender, recipient, kind) do update set created_at = now(), seen = false where c.created_at < now() - interval '12 hours';
  return found;
end $$;

-- Gelen alkışları gördüm
create or replace function public.claps_seen() returns void
language sql security definer set search_path = public as $$
  update friend_claps set seen = true where recipient = auth.uid() and not seen;
$$;

-- Arkadaşlık bitince (çıkarma, engelleme) aradaki alkışlar da silinir
create or replace function public.clean_claps() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from friend_claps where (sender = old.requester and recipient = old.addressee) or (sender = old.addressee and recipient = old.requester);
  return old;
end $$;
drop trigger if exists on_friendship_end on public.friendships;
create trigger on_friendship_end after delete on public.friendships for each row execute function public.clean_claps();

create or replace function public.progress_overview() returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'on', exists (select 1 from friend_progress where user_id = auth.uid()),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'day', p.day, 'done', p.done, 'total', p.total, 'streak', p.streak, 'week', p.week) order by p.user_id)
      from friend_progress p where are_friends(auth.uid(), p.user_id)), '[]'),
    'claps', coalesce((select jsonb_agg(jsonb_build_object('id', c.sender, 'name', u.username, 'kind', c.kind) order by c.created_at desc)
      from friend_claps c join usernames u on u.user_id = c.sender where c.recipient = auth.uid() and not c.seen and are_friends(auth.uid(), c.sender)), '[]'),
    'clapped', coalesce((select jsonb_agg(distinct c.recipient) from friend_claps c where c.sender = auth.uid() and c.created_at >= now() - interval '12 hours'), '[]'),
    'sent', coalesce((select jsonb_agg(c.recipient || ':' || c.kind order by c.recipient, c.kind) from friend_claps c where c.sender = auth.uid() and c.created_at >= now() - interval '12 hours'), '[]')
  );
$$;

-- Yetkiler: giriş yapmamış kimse çağıramaz
revoke all on function public.clean_claps() from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['progress_share(boolean)', 'progress_push(date, integer, integer, integer, text)', 'clap_send(uuid, text)', 'claps_seen()', 'progress_overview()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
