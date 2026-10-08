-- Owner control DB. Subscription dates are NOT stored here: the source of truth
-- is each tenant's own system_settings table (read/written via the D1 REST API).

CREATE TABLE tenants (
  slug              TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  base_url          TEXT NOT NULL,
  pages_project     TEXT,
  d1_database_name  TEXT NOT NULL,
  d1_database_id    TEXT UNIQUE,                 -- null until provisioning creates the D1
  -- 'ready' for registered/finished tenants; 'provisioning'/'failed' while the pipeline runs
  provision_status  TEXT NOT NULL DEFAULT 'ready'
                    CHECK (provision_status IN ('provisioning','ready','failed')),
  provision_step    TEXT,                        -- last completed step
  provision_error   TEXT,
  admin_email       TEXT,                        -- first superadmin (provisioned tenants)
  trial_days        INTEGER,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

-- Raw probe results, kept 7 days.
CREATE TABLE health_checks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_slug  TEXT NOT NULL REFERENCES tenants(slug),
  checked_at   INTEGER NOT NULL,
  api_ok       INTEGER NOT NULL,
  db_ok        INTEGER NOT NULL,
  http_status  INTEGER,
  latency_ms   INTEGER,
  tenant_status TEXT,
  error        TEXT
);
CREATE INDEX health_checks_tenant_time_idx ON health_checks(tenant_slug, checked_at);

-- Daily rollup (WITA dates), kept permanently.
CREATE TABLE uptime_daily (
  tenant_slug     TEXT NOT NULL REFERENCES tenants(slug),
  date            TEXT NOT NULL,
  checks_total    INTEGER NOT NULL,
  api_ok_count    INTEGER NOT NULL,
  db_ok_count     INTEGER NOT NULL,
  avg_latency_ms  INTEGER,
  PRIMARY KEY (tenant_slug, date)
);

CREATE TABLE incidents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_slug  TEXT NOT NULL REFERENCES tenants(slug),
  kind         TEXT NOT NULL CHECK (kind IN ('api_down','db_down')),
  started_at   INTEGER NOT NULL,
  resolved_at  INTEGER,
  last_error   TEXT
);
CREATE INDEX incidents_open_idx ON incidents(tenant_slug, resolved_at);

-- Manual payment records. Append-only.
CREATE TABLE payments (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_slug        TEXT NOT NULL REFERENCES tenants(slug),
  plan               TEXT NOT NULL,
  amount             INTEGER NOT NULL,
  months             INTEGER NOT NULL,
  period_end_before  INTEGER,
  period_end_after   INTEGER NOT NULL,
  method             TEXT NOT NULL,
  reference          TEXT,
  recorded_by        TEXT NOT NULL,
  created_at         INTEGER NOT NULL
);
CREATE INDEX payments_tenant_idx ON payments(tenant_slug, created_at);

CREATE TABLE owner_audit_log (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email  TEXT NOT NULL,
  action       TEXT NOT NULL,
  tenant_slug  TEXT,
  detail       TEXT,
  created_at   INTEGER NOT NULL
);
CREATE INDEX owner_audit_log_created_idx ON owner_audit_log(created_at);
