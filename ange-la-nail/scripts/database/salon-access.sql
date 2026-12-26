-- Run as schema owner after creating a dedicated login with no administrative roles.
GRANT USAGE ON SCHEMA nail_studio TO nail_studio_app;
GRANT SELECT, UPDATE ON nail_studio.settings TO nail_studio_app;
GRANT SELECT, INSERT, UPDATE ON nail_studio.visits TO nail_studio_app;
GRANT SELECT, INSERT, DELETE ON nail_studio.photos, nail_studio.sessions TO nail_studio_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON nail_studio.records, nail_studio.counters TO nail_studio_app;
CREATE POLICY server_access ON nail_studio.settings FOR ALL TO nail_studio_app
  USING (current_user = 'nail_studio_app') WITH CHECK (current_user = 'nail_studio_app');
CREATE POLICY server_access ON nail_studio.records FOR ALL TO nail_studio_app
  USING (current_user = 'nail_studio_app') WITH CHECK (current_user = 'nail_studio_app');
CREATE POLICY server_access ON nail_studio.visits FOR ALL TO nail_studio_app
  USING (current_user = 'nail_studio_app') WITH CHECK (current_user = 'nail_studio_app');
CREATE POLICY server_access ON nail_studio.photos FOR ALL TO nail_studio_app
  USING (current_user = 'nail_studio_app') WITH CHECK (current_user = 'nail_studio_app');
CREATE POLICY server_access ON nail_studio.sessions FOR ALL TO nail_studio_app
  USING (current_user = 'nail_studio_app') WITH CHECK (current_user = 'nail_studio_app');
CREATE POLICY server_access ON nail_studio.counters FOR ALL TO nail_studio_app
  USING (current_user = 'nail_studio_app') WITH CHECK (current_user = 'nail_studio_app');
