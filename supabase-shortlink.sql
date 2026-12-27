create table if not exists public.short_links (
  code text primary key check (code ~ '^[A-Za-z0-9_-]{3,64}$'),
  url text not null check (url ~* '^https?://' and length(url) <= 2000),
  created_at timestamptz not null default now(),
  clicks bigint not null default 0
);

-- create table if not exists tidak mengubah tabel lama. Bagian ini mengupgrade tabel yang sudah ada.
alter table public.short_links
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists clicks bigint not null default 0,
  add column if not exists expires_at timestamptz;

-- Masa aktif 30 hari dihitung dari waktu pembuatan untuk data lama.
update public.short_links
set expires_at = coalesce(created_at, now()) + interval '30 days'
where expires_at is null;

alter table public.short_links
  alter column expires_at set default (now() + interval '30 days'),
  alter column expires_at set not null;

create table if not exists public.short_link_hits (
  id bigint generated always as identity primary key,
  code text not null references public.short_links(code) on delete cascade,
  clicked_at timestamptz not null default now()
);
-- tanpa policy: tabel tidak bisa dibaca/ditulis langsung, hanya lewat dua fungsi di bawah
alter table public.short_links enable row level security;
alter table public.short_link_hits enable row level security;

drop function if exists public.create_link(text);
drop function if exists public.create_link(text, text);
create or replace function public.create_link(target text, link_code text default null) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if target !~* '^https?://' or length(target) > 2000 then
    raise exception 'URL tidak valid';
  end if;
  c := coalesce(nullif(link_code, ''), substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  if c !~ '^[A-Za-z0-9_-]{3,64}$' then
    raise exception 'Nama shortlink harus 3-64 karakter dan hanya boleh huruf, angka, - atau _';
  end if;
  if exists (select 1 from short_links where code = c) then
    raise exception 'Nama shortlink sudah dipakai';
  end if;
  insert into short_links(code, url) values (c, target);
  return c;
end $$;

create or replace function public.get_link(link_code text) returns text
language plpgsql security definer set search_path = public as $$
declare target text;
begin
  select url into target
  from short_links
  where code = link_code and expires_at > now();
  if target is null then
    delete from short_links where code = link_code and expires_at <= now();
    return null;
  end if;
  update short_links set clicks = clicks + 1 where code = link_code;
  insert into short_link_hits(code) values (link_code);
  return target;
end $$;

drop function if exists public.get_link_stats(text);
create or replace function public.get_link_stats(link_code text)
returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'code', code,
    'url', url,
    'clicks', coalesce(clicks, 0),
    'expires_at', expires_at
  )
  from public.short_links
  where code = link_code and expires_at > now()
$$;

create or replace function public.cleanup_expired_links()
returns bigint
language plpgsql security definer set search_path = public as $$
declare deleted_count bigint;
begin
  delete from public.short_links where expires_at <= now();
  get diagnostics deleted_count = row_count;
  return deleted_count;
end $$;

-- Otomatis setiap hari pukul 03:00 bila pg_cron sudah diaktifkan.
do $$
begin
  if to_regnamespace('cron') is not null then
    if not exists (select 1 from cron.job where jobname = 'cleanup_expired_short_links') then
      perform cron.schedule(
        'cleanup_expired_short_links',
        '0 3 * * *',
        'select public.cleanup_expired_links();'
      );
    end if;
  end if;
end $$;

grant execute on function public.create_link(text, text), public.get_link(text), public.get_link_stats(text) to anon;
