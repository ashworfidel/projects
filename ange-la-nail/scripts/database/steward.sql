-- Only the website project uses these tables. No visitor account or booking data lives here.
CREATE SCHEMA steward;
REVOKE ALL ON SCHEMA steward FROM PUBLIC;
CREATE TABLE steward.contact (
  id smallint PRIMARY KEY CHECK (id = 1),
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  facebook text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0)
);
INSERT INTO steward.contact(id) VALUES (1);
CREATE TABLE steward.enquiries (
  id text PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
  reference text NOT NULL UNIQUE,
  name text NOT NULL,
  phone text NOT NULL,
  business text NOT NULL DEFAULT '',
  website_type text NOT NULL,
  timing text NOT NULL,
  brief text NOT NULL CHECK (char_length(brief) BETWEEN 5 AND 1200),
  status text NOT NULL CHECK (status IN ('new', 'contacted', 'archived')),
  tracking jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(tracking) = 'object'),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at)
);
CREATE INDEX enquiries_expiry ON steward.enquiries(expires_at);
REVOKE ALL ON ALL TABLES IN SCHEMA steward FROM PUBLIC;
ALTER TABLE steward.contact ENABLE ROW LEVEL SECURITY;
ALTER TABLE steward.enquiries ENABLE ROW LEVEL SECURITY;
