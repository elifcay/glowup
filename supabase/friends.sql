-- GlowUp: Arkadaşlar (arkadaş ekleme, rutin gönderme, profil fotoğrafı)
-- Supabase panelinde: SQL Editor → New query → bu dosyanın tamamını yapıştır → Run. Tekrar çalıştırmak zararsızdır.
--
-- Gizlilik: buradaki tabloların hiçbirini uygulama doğrudan okuyamaz (RLS açık, politika yok).
-- Her şey aşağıdaki fonksiyonlardan geçer. Arkadaşlar sadece kullanıcı adını ve fotoğrafı görür;
-- records tablosunun (rutinler, kayıtlar, ölçüler) "herkes sadece kendi verisi" kuralı değişmez.

create table if not exists public.friendships (
  requester  uuid not null references auth.users on delete cascade,
  addressee  uuid not null references auth.users on delete cascade,
  accepted   boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee);

create table if not exists public.friend_blocks (
  blocker    uuid not null references auth.users on delete cascade,
  blocked    uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

create table if not exists public.avatars (
  user_id    uuid primary key references auth.users on delete cascade,
  img        text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.routine_shares (
  id         uuid primary key default gen_random_uuid(),
  sender     uuid not null references auth.users on delete cascade,
  recipient  uuid not null references auth.users on delete cascade,
  payload    jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists routine_shares_recipient on public.routine_shares (recipient);

alter table public.friendships    enable row level security;
alter table public.friend_blocks  enable row level security;
alter table public.avatars        enable row level security;
alter table public.routine_shares enable row level security;
revoke all on public.friendships, public.friend_blocks, public.avatars, public.routine_shares from anon, authenticated;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from friendships where accepted and ((requester = a and addressee = b) or (requester = b and addressee = a)));
$$;

-- Kullanıcı adıyla istek. Engellenmiş olmak ile "böyle biri yok" aynı cevabı verir.
create or replace function public.friend_request(p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other uuid; f friendships;
begin
  if me is null then return 'error'; end if;
  select user_id into other from usernames where lower(username) = lower(trim(p_username));
  if other is null then return 'not_found'; end if;
  if other = me then return 'self'; end if;
  if exists (select 1 from friend_blocks where blocker = me and blocked = other) then return 'you_blocked'; end if;
  if exists (select 1 from friend_blocks where blocker = other and blocked = me) then return 'not_found'; end if;
  select * into f from friendships where (requester = me and addressee = other) or (requester = other and addressee = me);
  if found then
    if f.accepted then return 'already'; end if;
    if f.requester = me then return 'pending'; end if;
    update friendships set accepted = true where requester = other and addressee = me;
    return 'accepted';
  end if;
  if (select count(*) from friendships where requester = me and not accepted) >= 30
     or (select count(*) from friendships where requester = me or addressee = me) >= 200 then return 'limit'; end if;
  insert into friendships (requester, addressee) values (me, other) on conflict do nothing;
  return 'sent';
end $$;

-- Gelen isteğe cevap: sadece isteğin gönderildiği kişi kabul edebilir
create or replace function public.friend_respond(p_user uuid, p_accept boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_accept then
    update friendships set accepted = true where requester = p_user and addressee = auth.uid() and not accepted;
  else
    delete from friendships where requester = p_user and addressee = auth.uid() and not accepted;
  end if;
  return found;
end $$;

-- Arkadaştan çıkar ya da gönderdiğim isteği geri al; aradaki bekleyen rutinler de silinir
create or replace function public.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from friendships where (requester = me and addressee = p_user) or (requester = p_user and addressee = me);
  delete from routine_shares where (sender = me and recipient = p_user) or (sender = p_user and recipient = me);
end $$;

create or replace function public.friend_block(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_user = auth.uid() then return; end if;
  -- Sadece istek gönderen ya da arkadaş olan biri engellenebilir
  if not exists (select 1 from friendships where (requester = auth.uid() and addressee = p_user) or (requester = p_user and addressee = auth.uid())) then return; end if;
  insert into friend_blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  perform friend_remove(p_user);
end $$;

create or replace function public.friend_unblock(p_user uuid) returns void
language sql security definer set search_path = public as $$
  delete from friend_blocks where blocker = auth.uid() and blocked = p_user;
$$;

-- Fotoğraf: uygulama 256 piksele küçültüp gönderir; null = kaldır
create or replace function public.set_avatar(p_img text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if p_img is null then delete from avatars where user_id = auth.uid(); return true; end if;
  if length(p_img) > 80000 or p_img !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$' then return false; end if;
  insert into avatars (user_id, img) values (auth.uid(), p_img)
    on conflict (user_id) do update set img = excluded.img, updated_at = clock_timestamp();
  return true;
end $$;

-- Sadece kendi fotoğrafım ve kabul edilmiş arkadaşlarımınki
create or replace function public.friend_avatars(p_ids uuid[]) returns table (user_id uuid, img text, updated_at timestamptz)
language sql security definer set search_path = public stable as $$
  select a.user_id, a.img, a.updated_at from avatars a
  where a.user_id = any(p_ids) and (a.user_id = auth.uid() or are_friends(auth.uid(), a.user_id));
$$;

-- Rutin gönder: sadece kabul edilmiş arkadaşlara. Kaç kişiye gittiğini döndürür.
create or replace function public.share_send(p_to uuid[], p_payload jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n integer;
begin
  if me is null or p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 100000 then return 0; end if;
  insert into routine_shares (sender, recipient, payload)
    select me, x.u, p_payload from (select distinct unnest(p_to) as u) x
    where are_friends(me, x.u) and (select count(*) from routine_shares s where s.sender = me and s.recipient = x.u) < 20;
  get diagnostics n = row_count;
  return n;
end $$;

-- Gelen paketi listeden düş. Paket hâlâ duruyorsa true (aynı paket iki kez eklenmesin)
create or replace function public.share_dismiss(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from routine_shares where id = p_id and recipient = auth.uid();
  return found;
end $$;

-- Arkadaşlar ekranının ihtiyacı olan her şey tek çağrıda
create or replace function public.social_overview() returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'me', jsonb_build_object('id', auth.uid(), 'name', (select username from usernames where user_id = auth.uid()), 'avatar_at', (select updated_at from avatars where user_id = auth.uid())),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', u.user_id, 'name', u.username, 'avatar_at', a.updated_at) order by lower(u.username))
      from friendships f join usernames u on u.user_id = case when f.requester = auth.uid() then f.addressee else f.requester end
      left join avatars a on a.user_id = u.user_id
      where f.accepted and auth.uid() in (f.requester, f.addressee)), '[]'),
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', u.user_id, 'name', u.username) order by f.created_at)
      from friendships f join usernames u on u.user_id = f.requester where not f.accepted and f.addressee = auth.uid()), '[]'),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', u.user_id, 'name', u.username) order by f.created_at)
      from friendships f join usernames u on u.user_id = f.addressee where not f.accepted and f.requester = auth.uid()), '[]'),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', u.user_id, 'name', u.username) order by lower(u.username))
      from friend_blocks b join usernames u on u.user_id = b.blocked where b.blocker = auth.uid()), '[]'),
    'shares', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'from', s.sender, 'name', u.username, 'payload', s.payload, 'at', s.created_at) order by s.created_at desc)
      from routine_shares s join usernames u on u.user_id = s.sender where s.recipient = auth.uid()), '[]')
  );
$$;

-- Yetkiler: giriş yapmamış kimse çağıramaz; are_friends sadece içeriden kullanılır
revoke all on function public.are_friends(uuid, uuid) from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['friend_request(text)', 'friend_respond(uuid, boolean)', 'friend_remove(uuid)', 'friend_block(uuid)', 'friend_unblock(uuid)',
    'set_avatar(text)', 'friend_avatars(uuid[])', 'share_send(uuid[], jsonb)', 'share_dismiss(uuid)', 'social_overview()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
