CREATE TABLE session_slide_notes (
  sid uuid NOT NULL, rid text NOT NULL, slide_id text NOT NULL,
  notes text NOT NULL CHECK (length(notes) <= 32000),
  PRIMARY KEY (sid,slide_id),
  FOREIGN KEY (sid,rid) REFERENCES presentation_sessions(sid,rid),
  FOREIGN KEY (rid,slide_id) REFERENCES slides(rid,slide_id)
);
-- A revision retained by a historical session can outlive its library entry.
ALTER TABLE deck_revisions ALTER COLUMN presentation_id DROP NOT NULL;
ALTER TABLE deck_revisions ADD CHECK (presentation_id IS NOT NULL OR status='Sealed');
CREATE TABLE historical_slide_media (
  asset_id uuid PRIMARY KEY, mime text NOT NULL, bytes bytea NOT NULL
);
CREATE TABLE historical_revision_media (
  rid text NOT NULL REFERENCES deck_revisions, asset_id uuid NOT NULL REFERENCES historical_slide_media,
  PRIMARY KEY(rid,asset_id)
);
