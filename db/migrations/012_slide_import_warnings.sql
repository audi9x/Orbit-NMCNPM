-- Persist teacher-only PPTX import warnings per slide across revisions and saves.
CREATE TABLE slide_import_warnings (
  rid text NOT NULL,
  slide_id text NOT NULL,
  warnings jsonb NOT NULL CHECK (jsonb_typeof(warnings) = 'array' AND jsonb_array_length(warnings) > 0),
  PRIMARY KEY (rid, slide_id),
  FOREIGN KEY (rid, slide_id) REFERENCES slides (rid, slide_id) DEFERRABLE INITIALLY DEFERRED
);
