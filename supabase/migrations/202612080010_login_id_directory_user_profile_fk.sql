-- =============================================================================
-- CareDose Migration 0010: Link login_id_directory.user_id to user_profiles(id)
-- =============================================================================
-- Additive migration enabling PostgREST relationship resolution between
-- public.login_id_directory and public.user_profiles while preserving the
-- existing auth.users(id) foreign key and strict service_role-only RLS.
-- =============================================================================

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'login_id_directory_user_profile_fkey'
      AND conrelid = 'public.login_id_directory'::regclass
  ) THEN
    ALTER TABLE public.login_id_directory
      ADD CONSTRAINT login_id_directory_user_profile_fkey
      FOREIGN KEY (user_id)
      REFERENCES public.user_profiles(id)
      ON DELETE CASCADE;
  END IF;
END $$;

-- Reload PostgREST schema cache so the new relationship is immediately visible
NOTIFY pgrst, 'reload schema';
