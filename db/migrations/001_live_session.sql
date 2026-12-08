CREATE TABLE users (
  user_id text PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text NOT NULL
);
CREATE TABLE auth_sessions (
  token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users, expires_at timestamptz NOT NULL
);
CREATE TABLE presentations (
  presentation_id text PRIMARY KEY, owner_id text NOT NULL REFERENCES users, title text NOT NULL
);
CREATE TABLE deck_revisions (
  rid text PRIMARY KEY, presentation_id text NOT NULL REFERENCES presentations, status text NOT NULL CHECK (status IN ('Working','Sealed'))
);
CREATE UNIQUE INDEX one_working_revision ON deck_revisions (presentation_id) WHERE status='Working';
CREATE TABLE slides (
  rid text NOT NULL REFERENCES deck_revisions, slide_id text NOT NULL, position integer NOT NULL CHECK (position>0),
  schema_version integer NOT NULL CHECK (schema_version=1), layout text NOT NULL CHECK (layout IN ('title','content','quiz')),
  title text NOT NULL, elements jsonb NOT NULL CHECK (jsonb_typeof(elements)='array'), notes text NOT NULL DEFAULT '',
  PRIMARY KEY (rid,slide_id), UNIQUE (rid,position)
);
CREATE TABLE presentation_sessions (
  sid uuid PRIMARY KEY, rid text NOT NULL REFERENCES deck_revisions, creator_id text NOT NULL REFERENCES users,
  start_request_id uuid NOT NULL, join_code text NOT NULL UNIQUE, status text NOT NULL CHECK (status IN ('Active','Ended')),
  current_slide_id text NOT NULL, qr_visible boolean NOT NULL DEFAULT true, control_version integer NOT NULL DEFAULT 1,
  presenter_rev integer NOT NULL DEFAULT 1, guest_rev integer NOT NULL DEFAULT 1, projector_rev integer NOT NULL DEFAULT 1,
  UNIQUE (creator_id,start_request_id), UNIQUE (sid,rid)
);
CREATE TABLE session_published_slides (
  sid uuid NOT NULL, rid text NOT NULL, slide_id text NOT NULL, first_published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sid,slide_id), FOREIGN KEY (sid,rid) REFERENCES presentation_sessions(sid,rid),
  FOREIGN KEY (rid,slide_id) REFERENCES slides(rid,slide_id)
);
ALTER TABLE presentation_sessions ADD CONSTRAINT current_is_published FOREIGN KEY (sid,current_slide_id)
  REFERENCES session_published_slides(sid,slide_id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE session_participants (
  sid uuid NOT NULL REFERENCES presentation_sessions, participant_id uuid NOT NULL, guest_key_hash text NOT NULL,
  PRIMARY KEY (sid,participant_id), UNIQUE (sid,guest_key_hash)
);
CREATE TABLE projector_grants (
  grant_id uuid PRIMARY KEY, sid uuid NOT NULL REFERENCES presentation_sessions, ticket_hash text NOT NULL UNIQUE,
  token_hash text UNIQUE, ticket_expires_at timestamptz NOT NULL, redeemed_at timestamptz, expires_at timestamptz NOT NULL
);
CREATE TABLE command_receipts (
  sid uuid NOT NULL REFERENCES presentation_sessions, actor_key text NOT NULL, request_id uuid NOT NULL,
  payload_hash text NOT NULL, ack jsonb NOT NULL, PRIMARY KEY (sid,actor_key,request_id)
);
