-- Only trusted Dany administrators may inspect all submissions and approve/reject them.
drop policy if exists "admins can review all mini apps" on public.mini_apps;
create policy "admins can review all mini apps"
 on public.mini_apps for select to authenticated
 using (public.is_dany_admin());

drop policy if exists "admins can approve or reject mini apps" on public.mini_apps;
create policy "admins can approve or reject mini apps"
 on public.mini_apps for update to authenticated
 using (public.is_dany_admin())
 with check (public.is_dany_admin());
