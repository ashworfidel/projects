-- Run as schema owner after creating a dedicated login with no administrative roles.
GRANT USAGE ON SCHEMA steward TO steward_app;
GRANT SELECT, UPDATE ON steward.contact TO steward_app;
GRANT SELECT, INSERT, DELETE, UPDATE (status, version, tracking) ON steward.enquiries TO steward_app;
CREATE POLICY server_access ON steward.contact FOR ALL TO steward_app
  USING (current_user = 'steward_app') WITH CHECK (current_user = 'steward_app');
CREATE POLICY server_access ON steward.enquiries FOR ALL TO steward_app
  USING (current_user = 'steward_app') WITH CHECK (current_user = 'steward_app');

-- Project access. Only the owner API uses this login. A payment can be voided, never overwritten.
GRANT SELECT, INSERT, UPDATE (updated_at, version, is_demo, price_cents, currency, due_on, completed, history)
  ON steward.projects TO steward_app;
GRANT SELECT, INSERT, UPDATE (voided_at, void_reason) ON steward.payments TO steward_app;
CREATE POLICY server_access ON steward.projects FOR ALL TO steward_app
  USING (current_user = 'steward_app') WITH CHECK (current_user = 'steward_app');
CREATE POLICY server_access ON steward.payments FOR ALL TO steward_app
  USING (current_user = 'steward_app') WITH CHECK (current_user = 'steward_app');
