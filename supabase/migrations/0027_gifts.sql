-- Julegaver: hva vi har tenkt å kjøpe til hvem, og om det er kjøpt.
-- Mottaker er et familiemedlem (member_id) eller et navn (recipient_name, f.eks. «Farmor»).
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete cascade,
  recipient_name text check (recipient_name is null or char_length(recipient_name) between 1 and 60),
  title text not null default '' check (char_length(title) <= 200),
  note text check (note is null or char_length(note) <= 500),
  price int check (price is null or price between 0 and 1000000),
  bought boolean not null default false,
  bought_at timestamptz,
  created_at timestamptz not null default now(),
  constraint gifts_recipient check (member_id is not null or recipient_name is not null)
);
create index if not exists gifts_recipient_idx on public.gifts (member_id, recipient_name, created_at);
alter table public.gifts enable row level security;
drop policy if exists "family all gifts" on public.gifts;
create policy "family all gifts" on public.gifts
  for all to authenticated using (public.is_family()) with check (public.is_family());
