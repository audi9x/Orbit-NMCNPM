-- Stable revision order and immutable per-revision presentation metadata.
ALTER TABLE deck_revisions
  ADD COLUMN version_no integer NOT NULL DEFAULT 1 CHECK (version_no > 0),
  ADD COLUMN edit_version integer NOT NULL DEFAULT 1 CHECK (edit_version > 0),
  ADD COLUMN title text, ADD COLUMN subject text, ADD COLUMN theme text;
WITH numbered AS (
  SELECT rid, row_number() OVER (PARTITION BY presentation_id ORDER BY (status='Working'),rid) AS n
  FROM deck_revisions
)
UPDATE deck_revisions r SET version_no=n.n, title=p.title, subject=p.subject, theme=p.theme
FROM numbered n,presentations p WHERE n.rid=r.rid AND p.presentation_id=r.presentation_id;
CREATE UNIQUE INDEX revision_sequence ON deck_revisions(presentation_id,version_no);
ALTER TABLE slides DROP CONSTRAINT slides_schema_version_check;
ALTER TABLE slides ADD CONSTRAINT slides_schema_version_check CHECK (
  (schema_version=1 AND visual IS NULL) OR
  (schema_version IN (2,3) AND visual IS NOT NULL AND jsonb_typeof(visual)='object')
);
CREATE TABLE presentation_media (
  asset_id uuid PRIMARY KEY, presentation_id text NOT NULL REFERENCES presentations,
  mime text NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp')),
  bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 4194304)
);
