
-- Revoke unnecessary privileges
REVOKE ALL PRIVILEGES
ON TABLE public.role_permissions
FROM PUBLIC, anon, authenticated;

-- Authenticated users can read permission definitions
GRANT SELECT
ON TABLE public.role_permissions
TO authenticated;

-- Enforce RLS for table owner as well
ALTER TABLE public.role_permissions
FORCE ROW LEVEL SECURITY;
