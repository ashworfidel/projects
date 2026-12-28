-- Run as schema owner after creating a dedicated login with no administrative roles.
GRANT USAGE ON SCHEMA steward TO steward_app;
GRANT SELECT, UPDATE ON steward.contact TO steward_app;
GRANT SELECT, INSERT, DELETE, UPDATE (status, version, tracking) ON steward.enquiries TO steward_app;
CREATE POLICY server_access ON steward.contact FOR ALL TO steward_app
  USING (current_user = 'steward_app') WITH CHECK (current_user = 'steward_app');
CREATE POLICY server_access ON steward.enquiries FOR ALL TO steward_app
  USING (current_user = 'steward_app') WITH CHECK (current_user = 'steward_app');
