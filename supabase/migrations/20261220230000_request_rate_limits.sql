-- Rate limits for the two public edge functions.
--
-- `place-order` and `chat` are open by design: a customer checks out and asks
-- the assistant without an account. Nothing in front of them counts requests —
-- Cloudflare's rate limiting rules only apply to a zone, and a Pages project's
-- *.pages.dev hostname is not one, while the browser calls these functions on
-- <project>.supabase.co directly. So the counter lives here.
--
-- One row per bucket, subject and fixed window. The edge function calls
-- rate_limit_hit() before doing any work and answers 429 when it says no.

create table if not exists public.request_limits (
  bucket text not null,
  subject text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, subject, window_start)
);

alter table public.request_limits enable row level security;

-- Only the edge functions (service role) touch this table. Revoking from
-- `public` is not enough on Supabase: new tables carry a default grant to anon
-- and authenticated, so both are named here as well.
revoke all on table public.request_limits from public;
revoke all on table public.request_limits from anon, authenticated;

create or replace function public.rate_limit_hit(
  p_bucket text,
  p_subject text,
  p_limit int,
  p_window_seconds int
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz;
  v_hits int;
begin
  -- No subject (a request without a client address): let it through rather
  -- than count every anonymous caller into one bucket and block them all.
  if p_subject is null or btrim(p_subject) = '' then
    return true;
  end if;

  v_window := to_timestamp(
    floor(extract(epoch from now()) / greatest(coalesce(p_window_seconds, 600), 1))
    * greatest(coalesce(p_window_seconds, 600), 1)
  );

  insert into public.request_limits (bucket, subject, window_start, hits)
  values (left(p_bucket, 64), left(p_subject, 128), v_window, 1)
  on conflict (bucket, subject, window_start)
  do update set hits = public.request_limits.hits + 1
  returning hits into v_hits;

  -- Housekeeping, on roughly one call in a hundred: windows older than a day
  -- can never be read again.
  if random() < 0.01 then
    delete from public.request_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= greatest(coalesce(p_limit, 1), 1);
end;
$$;

revoke all on function public.rate_limit_hit(text, text, int, int) from public;
revoke all on function public.rate_limit_hit(text, text, int, int) from anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, int, int) to service_role;
