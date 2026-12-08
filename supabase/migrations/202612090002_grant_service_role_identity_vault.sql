-- =============================================================================
-- CareDose Migration 0012: Grant service_role privileges on Identity Vault tables
-- =============================================================================
-- Additive migration granting backend service_role access to
-- identity_vault.organization_contacts and identity_vault.staff_identities
-- while keeping PUBLIC, anon, and authenticated completely revoked.
-- =============================================================================

GRANT USAGE ON SCHEMA identity_vault TO service_role;

REVOKE ALL PRIVILEGES ON TABLE identity_vault.organization_contacts FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE identity_vault.organization_contacts TO service_role;

REVOKE ALL PRIVILEGES ON TABLE identity_vault.staff_identities FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE identity_vault.staff_identities TO service_role;

NOTIFY pgrst, 'reload schema';
