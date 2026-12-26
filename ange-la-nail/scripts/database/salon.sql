CREATE SCHEMA nail_studio;
REVOKE ALL ON SCHEMA nail_studio FROM PUBLIC;
CREATE TABLE nail_studio.settings(
  id smallint PRIMARY KEY CHECK(id=1),config jsonb NOT NULL,password text NOT NULL
);
CREATE TABLE nail_studio.visits(
  id text PRIMARY KEY,request_id text UNIQUE NOT NULL,day date NOT NULL,payload jsonb NOT NULL
);
CREATE INDEX visit_day ON nail_studio.visits(day);
CREATE UNIQUE INDEX review_token ON nail_studio.visits((payload->>'reviewKey'))
  WHERE payload ? 'reviewKey';
CREATE INDEX visit_account ON nail_studio.visits((payload->>'customerId')) WHERE payload ? 'customerId';
CREATE TABLE nail_studio.records(
  bucket text NOT NULL, id text NOT NULL, owner text NOT NULL, payload jsonb NOT NULL,
  expires bigint, PRIMARY KEY(bucket,id)
);
CREATE INDEX record_owner ON nail_studio.records(bucket,owner);
CREATE INDEX record_expiry ON nail_studio.records(expires) WHERE expires IS NOT NULL;
CREATE TABLE nail_studio.photos(
  id text PRIMARY KEY,content bytea NOT NULL CHECK(octet_length(content)<=2400000),created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE nail_studio.sessions(
  digest text PRIMARY KEY,expires_ms bigint NOT NULL,version text NOT NULL
);
CREATE TABLE nail_studio.counters(
  digest text PRIMARY KEY,hits integer NOT NULL,expires timestamptz NOT NULL
);
CREATE INDEX counter_expiry ON nail_studio.counters(expires);
REVOKE ALL ON ALL TABLES IN SCHEMA nail_studio FROM PUBLIC;
ALTER TABLE nail_studio.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE nail_studio.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE nail_studio.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE nail_studio.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE nail_studio.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nail_studio.counters ENABLE ROW LEVEL SECURITY;
