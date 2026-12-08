CREATE TABLE content_intakes (
  id uuid PRIMARY KEY, owner_id text NOT NULL REFERENCES users, source text NOT NULL CHECK(source IN ('ai','pptx')),
  target_id text REFERENCES presentations, target_rid text REFERENCES deck_revisions, target_version integer,
  expires_at timestamptz NOT NULL DEFAULT now()+interval '30 minutes',
  draft jsonb, result_id text REFERENCES presentations, result_rid text REFERENCES deck_revisions,
  confirmation text,
  CHECK ((target_id IS NULL AND target_rid IS NULL AND target_version IS NULL) OR
         (target_id IS NOT NULL AND target_rid IS NOT NULL AND target_version IS NOT NULL)),
  CHECK ((draft IS NOT NULL AND result_id IS NULL AND confirmation IS NULL) OR
         (draft IS NULL AND result_id IS NOT NULL AND confirmation IS NOT NULL))
);
CREATE INDEX intake_expiry ON content_intakes(expires_at) WHERE result_id IS NULL;
CREATE TABLE ai_generation_requests (
  owner_id text NOT NULL REFERENCES users, request_id uuid NOT NULL, signature text NOT NULL,
  lease uuid NOT NULL, leased_until timestamptz NOT NULL, preview_id uuid REFERENCES content_intakes ON DELETE CASCADE,
  PRIMARY KEY(owner_id,request_id)
);
CREATE TABLE content_intake_media (
  intake uuid NOT NULL REFERENCES content_intakes ON DELETE CASCADE,
  asset_id uuid NOT NULL, mime text NOT NULL CHECK(mime IN ('image/png','image/jpeg','image/webp')),
  bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 4194304), PRIMARY KEY(intake,asset_id)
);
CREATE TABLE ai_slide_reviews (
  rid text NOT NULL, slide_id text NOT NULL, approved_digest text NOT NULL, source_slide_id text, PRIMARY KEY(rid,slide_id),
  FOREIGN KEY(rid,slide_id) REFERENCES slides(rid,slide_id) DEFERRABLE INITIALLY DEFERRED
);
CREATE VIEW ai_slide_content AS SELECT s.rid,s.slide_id,
  encode(sha256(convert_to(jsonb_build_array(s.title,s.layout,s.elements,s.notes,s.visual-'number')::text,'UTF8')),'hex') AS digest
  FROM slides s;
