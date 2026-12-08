CREATE TABLE teaching_classes (
  class_id uuid PRIMARY KEY, owner_id text NOT NULL REFERENCES users, name text NOT NULL
);
CREATE INDEX teaching_classes_owner ON teaching_classes(owner_id,name);
CREATE TABLE class_members (
  member_id uuid PRIMARY KEY, class_id uuid NOT NULL REFERENCES teaching_classes,
  student_code text COLLATE "C" NOT NULL, name text NOT NULL,
  group_name text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', note text NOT NULL DEFAULT '',
  UNIQUE(class_id,student_code)
);
CREATE TABLE roster_imports (
  import_id uuid PRIMARY KEY, class_id uuid NOT NULL REFERENCES teaching_classes,
  input_rows jsonb NOT NULL, proposal jsonb NOT NULL, confirmed_at timestamptz
);
ALTER TABLE presentation_sessions ADD COLUMN class_id uuid REFERENCES teaching_classes,
  ADD COLUMN class_name text, ADD COLUMN allow_guests boolean NOT NULL DEFAULT true;
CREATE TABLE session_roster (
  sid uuid NOT NULL REFERENCES presentation_sessions, member_id uuid NOT NULL REFERENCES class_members,
  student_code text COLLATE "C" NOT NULL, name text NOT NULL,
  PRIMARY KEY(sid,member_id), UNIQUE(sid,student_code)
);
ALTER TABLE session_participants ADD COLUMN member_id uuid,
  ADD CONSTRAINT participant_in_snapshot FOREIGN KEY(sid,member_id) REFERENCES session_roster(sid,member_id);
CREATE UNIQUE INDEX one_claim_per_session_member ON session_participants(sid,member_id) WHERE member_id IS NOT NULL;
