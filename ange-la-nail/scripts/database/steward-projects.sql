-- Add to Steward's database only. Projects keep the enquiry ID for navigation, without an
-- expiring foreign key or copies of private contact details, original briefs or reply links.
CREATE TABLE steward.projects (
  id text PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
  reference text NOT NULL UNIQUE,
  client_name text NOT NULL,
  business text NOT NULL,
  website_type text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  is_demo boolean NOT NULL DEFAULT false,
  price_cents bigint CHECK (price_cents BETWEEN 1 AND 999999999999),
  currency text NOT NULL DEFAULT '',
  due_on date,
  completed jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(completed) = 'array' AND jsonb_array_length(completed) <= 6),
  history jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(history) = 'array'),
  CHECK ((price_cents IS NULL AND currency = '') OR (price_cents IS NOT NULL AND currency IN ('USD','LRD')))
);
CREATE TABLE steward.payments (
  project_id text NOT NULL REFERENCES steward.projects(id) ON DELETE RESTRICT,
  payment_key text NOT NULL CHECK (payment_key ~ '^[0-9a-f]{32}$'),
  amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 1 AND 999999999999),
  currency text NOT NULL CHECK (currency IN ('USD','LRD')),
  paid_on date NOT NULL,
  method text NOT NULL CHECK (method IN ('Mobile money','Bank transfer','Cash','Card','Other')),
  receipt text NOT NULL DEFAULT '' CHECK (char_length(receipt) <= 80),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 800),
  created_at timestamptz NOT NULL,
  voided_at timestamptz,
  void_reason text NOT NULL DEFAULT '' CHECK (char_length(void_reason) <= 240),
  PRIMARY KEY (project_id, payment_key),
  CHECK ((voided_at IS NULL AND void_reason = '') OR (voided_at IS NOT NULL AND char_length(trim(void_reason)) > 0))
);
CREATE UNIQUE INDEX payments_active_receipt ON steward.payments (project_id, lower(receipt))
  WHERE voided_at IS NULL AND receipt <> '';
REVOKE ALL ON steward.projects, steward.payments FROM PUBLIC;
ALTER TABLE steward.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE steward.payments ENABLE ROW LEVEL SECURITY;

-- Start existing wins without treating a quote as an agreed fee or an actual receipt.
INSERT INTO steward.projects(id, reference, client_name, business, website_type, created_at, updated_at)
SELECT id, reference, name, business, website_type, now(), now() FROM steward.enquiries
WHERE expires_at > now() AND (tracking->>'stage' = 'won' OR (status = 'archived' AND tracking->>'previous' = 'won'))
ON CONFLICT (id) DO NOTHING;
