-- Review-only additive migration for location CSV/JSON idempotence.
-- UUID primary and foreign key types are deliberately unchanged.
-- Existing FK chain remains:
--   districts.state_id -> states.id
--   mandals.district_id -> districts.id
--   villages.mandal_id -> mandals.id
-- The live schema does not have villages.district_id, so it is not added.
BEGIN;

ALTER TABLE states ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE districts ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE mandals ADD COLUMN IF NOT EXISTS source_key varchar(160);
ALTER TABLE villages ADD COLUMN IF NOT EXISTS source_key varchar(160);

CREATE UNIQUE INDEX IF NOT EXISTS states_source_key_unique
  ON states(source_key);
CREATE UNIQUE INDEX IF NOT EXISTS districts_state_source_key_unique
  ON districts(state_id, source_key);
CREATE UNIQUE INDEX IF NOT EXISTS mandals_district_source_key_unique
  ON mandals(district_id, source_key);
CREATE UNIQUE INDEX IF NOT EXISTS villages_mandal_source_key_unique
  ON villages(mandal_id, source_key);

COMMIT;
