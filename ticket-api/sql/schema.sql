CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS offices (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        CITEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        CITEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_requests (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  isrf_no            VARCHAR(100),
  office             VARCHAR(255),
  contact_number     VARCHAR(50),
  name               VARCHAR(255),
  date               DATE,
  tag_number         VARCHAR(100),
  request_details    TEXT,
  with_power_cord    VARCHAR(10),
  level              VARCHAR(10),
  service_type       VARCHAR(255),
  category           VARCHAR(255),
  equipment          VARCHAR(255),
  diagnosis          TEXT,
  action             TEXT,
  accomplished_at    TIMESTAMPTZ,
  resolved           BOOLEAN NOT NULL DEFAULT false,
  parts_replacement  BOOLEAN NOT NULL DEFAULT false,
  parts_specify      TEXT,
  under_warranty     BOOLEAN NOT NULL DEFAULT false,
  disposal           BOOLEAN NOT NULL DEFAULT false,
  others             BOOLEAN NOT NULL DEFAULT false,
  tech_name          VARCHAR(255),
  tech_signature     VARCHAR(255),
  released_date      DATE,
  released_by        VARCHAR(255),
  status             VARCHAR(50) NOT NULL DEFAULT 'pending',
  accepted_at        TIMESTAMPTZ,
  accepted_by        VARCHAR(255),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS service_requests_created_at_idx ON service_requests (created_at DESC);

CREATE TABLE IF NOT EXISTS borrow_slips (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office           VARCHAR(255),
  name             VARCHAR(255),
  date             DATE,
  equipment_types  TEXT[] NOT NULL DEFAULT '{}',
  other_specify    VARCHAR(255),
  tag_number       VARCHAR(100),
  serial_number    VARCHAR(100),
  brand            VARCHAR(100),
  model            VARCHAR(100),
  par_number       VARCHAR(100),
  par_assigned_to  VARCHAR(255),
  amount           VARCHAR(50),
  activity         TEXT,
  activity_date    DATE,
  purpose          TEXT,
  borrowed_by      VARCHAR(255),
  returned_by      VARCHAR(255),
  returned_date    DATE,
  status           VARCHAR(50) NOT NULL DEFAULT 'borrowed',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS borrow_slips_created_at_idx ON borrow_slips (created_at DESC);

-- =====================================================================
-- Admin accounts + ticket workflow (safe to re-run on an existing database)
-- =====================================================================
CREATE TABLE IF NOT EXISTS sections (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        CITEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- roles: general_admin | section_supervisor | it_technician
CREATE TABLE IF NOT EXISTS users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username              CITEXT NOT NULL UNIQUE,
  full_name             VARCHAR(255) NOT NULL,
  role                  VARCHAR(30) NOT NULL CHECK (role IN ('general_admin', 'section_supervisor', 'it_technician')),
  section_id            UUID REFERENCES sections(id),
  password_hash         TEXT NOT NULL,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  must_change_password  BOOLEAN NOT NULL DEFAULT false,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS service_request_no_seq;
CREATE SEQUENCE IF NOT EXISTS borrow_request_no_seq;

-- Service Request Form flow: pending > accepted > assigned > in_progress > completed > received (or rejected)
ALTER TABLE service_requests
  ADD COLUMN IF NOT EXISTS ticket_no      VARCHAR(30) NOT NULL DEFAULT (
    'SR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('service_request_no_seq')::text, 4, '0') || '-' || upper(substr(md5(random()::text), 1, 5))),
  ADD COLUMN IF NOT EXISTS section_id     UUID REFERENCES sections(id),
  ADD COLUMN IF NOT EXISTS technician_id  UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS assigned_by    VARCHAR(255),
  ADD COLUMN IF NOT EXISTS assigned_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS started_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS remarks        TEXT,
  ADD COLUMN IF NOT EXISTS reject_reason  TEXT,
  ADD COLUMN IF NOT EXISTS rejected_by    VARCHAR(255),
  ADD COLUMN IF NOT EXISTS rejected_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS received_by    VARCHAR(255),
  ADD COLUMN IF NOT EXISTS received_at    TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS service_requests_ticket_no_idx ON service_requests (ticket_no);
CREATE INDEX IF NOT EXISTS service_requests_status_idx ON service_requests (status);

-- Borrow Slip flow: pending > accepted > slip_submitted > released > returned > client_signed > completed (or rejected)
CREATE TABLE IF NOT EXISTS borrow_requests (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_no               VARCHAR(30) NOT NULL UNIQUE DEFAULT (
    'BR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('borrow_request_no_seq')::text, 4, '0') || '-' || upper(substr(md5(random()::text), 1, 5))),
  office               VARCHAR(255) NOT NULL,
  name                 VARCHAR(255) NOT NULL,
  contact_number       VARCHAR(50),
  equipment_requested  TEXT NOT NULL,
  activity             TEXT NOT NULL,
  activity_date        DATE,
  return_date          DATE,
  purpose              TEXT,
  status               VARCHAR(30) NOT NULL DEFAULT 'pending',
  reviewed_by          VARCHAR(255),
  reviewed_at          TIMESTAMPTZ,
  reject_reason        TEXT,
  released_by          VARCHAR(255),
  released_at          TIMESTAMPTZ,
  returned_at          TIMESTAMPTZ,
  client_signed_by     VARCHAR(255),
  client_signed_at     TIMESTAMPTZ,
  received_by          VARCHAR(255),
  completed_at         TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS borrow_requests_status_idx ON borrow_requests (status);

ALTER TABLE borrow_slips ADD COLUMN IF NOT EXISTS borrow_request_id UUID REFERENCES borrow_requests(id);
CREATE INDEX IF NOT EXISTS borrow_slips_request_idx ON borrow_slips (borrow_request_id);
