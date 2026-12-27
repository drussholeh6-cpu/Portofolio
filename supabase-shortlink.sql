create table if not exists public.short_links (
  code text primary key,
  url text not null check (url ~* '^https?://' and length(url) <= 2000),
  created_at timestamptz not null default now()
);
-- tanpa policy: tabel tidak bisa dibaca/ditulis langsung, hanya lewat dua fungsi di bawah
alter table public.short_links enable row level security;

create or replace function public.create_link(target text) returns text
language plpgsql security definer set search_path = public as $$
declare c text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
begin
  insert into short_links(code, url) values (c, target);
  return c;
end $$;

create or replace function public.get_link(link_code text) returns text
language sql security definer set search_path = public as
$$ select url from short_links where code = link_code $$;

grant execute on function public.create_link(text), public.get_link(text) to anon;
