-- Kullanıcı adları: giriş kullanıcı adıyla yapılabilsin diye (e-posta gizli kalır)
-- SQL Editor → New query → bu dosyanın tamamını yapıştır → Run
create table if not exists public.usernames (
  user_id  uuid primary key references auth.users on delete cascade,
  username text not null
);
create unique index if not exists usernames_lower on public.usernames (lower(username));
-- RLS açık, politika yok: tabloyu doğrudan kimse okuyamaz, sadece aşağıdaki fonksiyonlar ve sunucu
alter table public.usernames enable row level security;

-- Kayıt olurken (signUp options.data.username) otomatik yazılır
create or replace function public.handle_new_user_username() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text := nullif(trim(new.raw_user_meta_data->>'username'), '');
begin
  if u is not null then
    insert into public.usernames (user_id, username) values (new.id, u);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_username on auth.users;
create trigger on_auth_user_username after insert on auth.users
  for each row execute function public.handle_new_user_username();

-- Kayıt ekranı: bu kullanıcı adı boşta mı?
create or replace function public.username_available(u text) returns boolean
language sql security definer set search_path = public stable as $$
  select not exists (select 1 from public.usernames where lower(username) = lower(trim(u)));
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Profil: kendi kullanıcı adını değiştir (başkasınınki alınamaz)
create or replace function public.set_username(u text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or nullif(trim(u), '') is null then return false; end if;
  if exists (select 1 from public.usernames where lower(username) = lower(trim(u)) and user_id <> auth.uid()) then return false; end if;
  insert into public.usernames (user_id, username) values (auth.uid(), trim(u))
    on conflict (user_id) do update set username = excluded.username;
  return true;
end $$;
revoke all on function public.set_username(text) from public, anon;
grant execute on function public.set_username(text) to authenticated;
