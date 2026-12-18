-- GlowUp veritabanı şeması
-- Supabase panelinde: SQL Editor → New query → bu dosyanın tamamını yapıştır → Run

-- 1) Tüm uygulama verisi tek tabloda: her kayıt (rutin, günlük kayıt, antrenman, ölçü, profil...) bir satır
create table if not exists public.records (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  kind       text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create index if not exists records_user_updated on public.records (user_id, updated_at);

-- Sunucu saatini kullan (eşitleme imleci için)
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.touch_updated_at();

alter table public.records enable row level security;
drop policy if exists "own records" on public.records;
create policy "own records" on public.records
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 2) Bildirim abonelikleri (her cihaz bir satır)
create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references auth.users on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own subs read" on public.push_subscriptions;
create policy "own subs read" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists "own subs delete" on public.push_subscriptions;
create policy "own subs delete" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- Aynı cihazda başka biri giriş yaparsa abonelik ona geçer
create or replace function public.register_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language sql security definer set search_path = public as $$
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
$$;
revoke all on function public.register_push(text, text, text) from public, anon;
grant execute on function public.register_push(text, text, text) to authenticated;

-- 3) Gönderilen bildirimler (aynı hatırlatma iki kez gitmesin) ve sunucu anahtarları
--    RLS açık ve politika yok: sadece sunucu fonksiyonu (service role) erişir.
create table if not exists public.notification_log (
  user_id uuid not null,
  ref     text not null,
  day     date not null,
  slot    text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, ref, day, slot)
);
alter table public.notification_log enable row level security;

create table if not exists public.app_secrets (
  key   text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
