-- REVIEW ONLY. Do not apply until the missing original Drizzle migration
-- history is restored/reconciled and this script is reviewed against staging.
-- This is additive: it does not drop, rename, truncate, or delete existing data.
BEGIN;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_status') THEN
    CREATE TYPE verification_status AS ENUM ('DRAFT', 'PENDING', 'VERIFIED', 'REJECTED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'career_status') THEN
    CREATE TYPE career_status AS ENUM ('PREPARING', 'APPLIED', 'IN_PROGRESS', 'SELECTED', 'JOINED');
  END IF;
END $$;

-- Application identity is separate from Better Auth's public."user" table.
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  email varchar(320) NOT NULL,
  display_name varchar(160) NOT NULL,
  status varchar(30) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT users_auth_user_unique UNIQUE(auth_user_id)
);
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(100) NOT NULL,
  slug varchar(120) NOT NULL, description text,
  status varchar(30) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roles_slug_unique UNIQUE(slug)
);
CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(140) NOT NULL,
  resource varchar(100) NOT NULL, action varchar(80) NOT NULL, description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT permissions_resource_action_unique UNIQUE(resource, action)
);
CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  assigned_by uuid REFERENCES users(id) ON DELETE SET NULL, expires_at timestamptz,
  PRIMARY KEY(user_id, role_id)
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS service_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  force_id uuid NOT NULL REFERENCES forces(id) ON DELETE RESTRICT,
  title varchar(120) NOT NULL, category varchar(80) NOT NULL,
  status varchar(30) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT service_roles_force_title_unique UNIQUE(force_id, title),
  CONSTRAINT service_roles_force_id_id_unique UNIQUE(force_id, id)
);

-- Preserve old jobs and copy them into the normalized service role catalog.
INSERT INTO service_roles (id, force_id, title, category, status, created_at, updated_at)
SELECT id, force_id, title, category, 'ACTIVE', created_at, updated_at FROM jobs
ON CONFLICT (force_id, title) DO NOTHING;

CREATE TABLE IF NOT EXISTS student_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  house_no varchar(80) NOT NULL,
  village_id uuid NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
-- Backfill one-to-one addresses without removing the legacy addresses rows.
INSERT INTO student_addresses (student_id, house_no, village_id)
SELECT s.id, a.house_no, a.village_id
FROM students s JOIN addresses a ON a.id = s.address_id
ON CONFLICT (student_id) DO NOTHING;

ALTER TABLE states ADD COLUMN IF NOT EXISTS code varchar(30);
ALTER TABLE states ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE districts ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE mandals ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE villages ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE states ADD COLUMN IF NOT EXISTS status varchar(30) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE districts ADD COLUMN IF NOT EXISTS status varchar(30) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE villages ADD COLUMN IF NOT EXISTS status varchar(30) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE villages ADD COLUMN IF NOT EXISTS category varchar(60);

ALTER TABLE states ADD COLUMN IF NOT EXISTS verification_status verification_status NOT NULL DEFAULT 'DRAFT';
ALTER TABLE states ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE states ADD COLUMN IF NOT EXISTS verified_at timestamptz;
ALTER TABLE states ADD COLUMN IF NOT EXISTS rejection_reason varchar(1000);
ALTER TABLE districts ADD COLUMN IF NOT EXISTS verification_status verification_status NOT NULL DEFAULT 'DRAFT';
ALTER TABLE districts ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE districts ADD COLUMN IF NOT EXISTS verified_at timestamptz;
ALTER TABLE districts ADD COLUMN IF NOT EXISTS rejection_reason varchar(1000);
ALTER TABLE mandals ADD COLUMN IF NOT EXISTS verification_status verification_status NOT NULL DEFAULT 'DRAFT';
ALTER TABLE mandals ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE mandals ADD COLUMN IF NOT EXISTS verified_at timestamptz;
ALTER TABLE mandals ADD COLUMN IF NOT EXISTS rejection_reason varchar(1000);
ALTER TABLE villages ADD COLUMN IF NOT EXISTS verification_status verification_status NOT NULL DEFAULT 'DRAFT';
ALTER TABLE villages ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE villages ADD COLUMN IF NOT EXISTS verified_at timestamptz;
ALTER TABLE villages ADD COLUMN IF NOT EXISTS rejection_reason varchar(1000);

ALTER TABLE forces ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE forces ADD COLUMN IF NOT EXISTS status varchar(30) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE forces ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE students ALTER COLUMN force_id DROP NOT NULL;
ALTER TABLE students ALTER COLUMN job_id DROP NOT NULL;
ALTER TABLE students ALTER COLUMN address_id DROP NOT NULL;
ALTER TABLE students ADD COLUMN IF NOT EXISTS service_role_id uuid;
ALTER TABLE students ADD COLUMN IF NOT EXISTS joining_year integer;
ALTER TABLE students ADD COLUMN IF NOT EXISTS target_force_id uuid REFERENCES forces(id) ON DELETE RESTRICT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS target_service_role_id uuid;
ALTER TABLE students ADD COLUMN IF NOT EXISTS career_status career_status NOT NULL DEFAULT 'PREPARING';
UPDATE students s SET service_role_id = j.id, joining_year = j.joining_year
FROM jobs j WHERE s.job_id = j.id AND s.service_role_id IS NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'students_service_role_force_fk') THEN
    ALTER TABLE students ADD CONSTRAINT students_service_role_force_fk
      FOREIGN KEY (force_id, service_role_id) REFERENCES service_roles(force_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'students_target_service_role_force_fk') THEN
    ALTER TABLE students ADD CONSTRAINT students_target_service_role_force_fk
      FOREIGN KEY (target_force_id, target_service_role_id) REFERENCES service_roles(force_id, id) ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS users_status_idx ON users(status);
CREATE INDEX IF NOT EXISTS users_email_idx ON users(email);
CREATE INDEX IF NOT EXISTS roles_status_idx ON roles(status);
CREATE INDEX IF NOT EXISTS permissions_resource_idx ON permissions(resource);
CREATE INDEX IF NOT EXISTS user_roles_role_idx ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS user_roles_expires_idx ON user_roles(expires_at);
CREATE INDEX IF NOT EXISTS role_permissions_permission_idx ON role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS states_code_idx ON states(code);
CREATE UNIQUE INDEX IF NOT EXISTS states_source_key_unique ON states(source_key);
CREATE INDEX IF NOT EXISTS states_lgd_code_idx ON states(lgd_code);
CREATE INDEX IF NOT EXISTS states_verification_status_idx ON states(verification_status);
CREATE INDEX IF NOT EXISTS states_verified_by_idx ON states(verified_by);
CREATE INDEX IF NOT EXISTS districts_state_idx ON districts(state_id);
CREATE UNIQUE INDEX IF NOT EXISTS districts_state_source_key_unique ON districts(state_id, source_key);
CREATE INDEX IF NOT EXISTS districts_lgd_code_idx ON districts(lgd_code);
CREATE INDEX IF NOT EXISTS districts_verification_status_idx ON districts(verification_status);
CREATE INDEX IF NOT EXISTS districts_verified_by_idx ON districts(verified_by);
CREATE INDEX IF NOT EXISTS mandals_district_idx ON mandals(district_id);
CREATE UNIQUE INDEX IF NOT EXISTS mandals_district_source_key_unique ON mandals(district_id, source_key);
CREATE INDEX IF NOT EXISTS mandals_lgd_code_idx ON mandals(lgd_code);
CREATE INDEX IF NOT EXISTS mandals_verification_status_idx ON mandals(verification_status);
CREATE INDEX IF NOT EXISTS mandals_verified_by_idx ON mandals(verified_by);
CREATE INDEX IF NOT EXISTS villages_mandal_idx ON villages(mandal_id);
CREATE UNIQUE INDEX IF NOT EXISTS villages_mandal_source_key_unique ON villages(mandal_id, source_key);
CREATE INDEX IF NOT EXISTS villages_lgd_code_idx ON villages(lgd_code);
CREATE INDEX IF NOT EXISTS villages_verification_status_idx ON villages(verification_status);
CREATE INDEX IF NOT EXISTS villages_verified_by_idx ON villages(verified_by);
CREATE INDEX IF NOT EXISTS forces_status_idx ON forces(status);
CREATE INDEX IF NOT EXISTS service_roles_force_idx ON service_roles(force_id);
CREATE INDEX IF NOT EXISTS service_roles_category_idx ON service_roles(category);
CREATE INDEX IF NOT EXISTS service_roles_status_idx ON service_roles(status);
CREATE INDEX IF NOT EXISTS addresses_village_idx ON addresses(village_id);
CREATE INDEX IF NOT EXISTS student_job_idx ON students(job_id);
CREATE INDEX IF NOT EXISTS student_address_idx ON students(address_id);
CREATE INDEX IF NOT EXISTS student_created_idx ON students(created_at);
CREATE INDEX IF NOT EXISTS student_service_role_idx ON students(service_role_id);
CREATE INDEX IF NOT EXISTS student_target_force_idx ON students(target_force_id);
CREATE INDEX IF NOT EXISTS student_target_service_role_idx ON students(target_service_role_id);
CREATE INDEX IF NOT EXISTS student_career_status_idx ON students(career_status);
CREATE INDEX IF NOT EXISTS student_addresses_village_idx ON student_addresses(village_id);
CREATE UNIQUE INDEX IF NOT EXISTS student_addresses_student_unique ON student_addresses(student_id);
CREATE INDEX IF NOT EXISTS student_education_student_idx ON student_education(student_id);
CREATE INDEX IF NOT EXISTS student_family_student_idx ON student_family(student_id);
CREATE INDEX IF NOT EXISTS leads_mobile_idx ON leads(mobile);

COMMIT;
