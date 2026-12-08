-- Preserve v1 records and allow the two reviewed read-only display templates.
ALTER TABLE presentations ADD COLUMN subject text,
  ADD COLUMN theme text CHECK (theme IN ('space','waves','geometry','spectrum')),
  ADD COLUMN updated_at timestamptz;
ALTER TABLE slides ADD COLUMN visual jsonb;
ALTER TABLE slides DROP CONSTRAINT slides_schema_version_check;
ALTER TABLE slides ADD CONSTRAINT slides_schema_version_check CHECK (
  (schema_version = 1 AND visual IS NULL) OR
  (schema_version = 2 AND visual IS NOT NULL AND jsonb_typeof(visual) = 'object')
);
