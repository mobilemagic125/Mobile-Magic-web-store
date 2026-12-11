-- Tighten two tables that kept the table-level UPDATE privilege Supabase
-- grants to new tables. Nothing used it: the shop only reads these, and the
-- desk writes them as the signed-in owner, whose column grants are untouched.
-- Without this, row level security was the only thing refusing an anonymous
-- update, which is a single line of defence rather than two.

revoke update on public.categories from anon;
revoke update on public.shipping_rates from anon;
