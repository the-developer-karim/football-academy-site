-- Admin panel support. Run once in the Supabase SQL editor (after schema.sql).
-- profiles.role / approved cannot be edited directly by anyone (column grants), so admins use these functions.

create or replace function public.admin_set_approval(p_id uuid, p_approved boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update profiles set approved = p_approved where id = p_id and role = 'coach';
  if not found then raise exception 'coach not found'; end if;
end $$;

create or replace function public.admin_set_role(p_id uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_id = auth.uid() then raise exception 'you cannot change your own role'; end if;
  if p_role not in ('player','parent','coach','admin') then raise exception 'bad role'; end if;
  update profiles set role = p_role, approved = true where id = p_id;
  if not found then raise exception 'profile not found'; end if;
end $$;

revoke execute on function public.admin_set_approval(uuid, boolean) from public, anon;
revoke execute on function public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.admin_set_approval(uuid, boolean) to authenticated;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
