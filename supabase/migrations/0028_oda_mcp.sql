-- Oda via Odas offisielle MCP-server (oda.com/mcp) med OAuth i stedet for e-post og passord.
-- Én rad (id = 1): klienten appen registrerte hos Oda, og familiens tokens (krypterte).
-- Ingen policyer: kun serveren (service role) leser/skriver.
-- Den gamle tabellen oda_connection brukes ikke lenger; raden slettes når Oda kobles til på nytt.

create table if not exists public.oda_mcp_connection (
  id int primary key default 1 check (id = 1),
  client_id text not null,
  redirect_uri text not null,
  access_token_encrypted text,
  refresh_token_encrypted text,
  expires_at timestamptz,
  connected_at timestamptz,
  last_used_at timestamptz
);

alter table public.oda_mcp_connection enable row level security;
