CREATE TABLE discussion_messages (
  sid uuid NOT NULL REFERENCES presentation_sessions,
  message_id uuid NOT NULL,
  position bigint GENERATED ALWAYS AS IDENTITY,
  author_id uuid, private_to uuid, parent_id uuid, slide_id text,
  body text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  pinned boolean NOT NULL DEFAULT false, deleted boolean NOT NULL DEFAULT false,
  PRIMARY KEY(sid,message_id),
  FOREIGN KEY(sid,author_id) REFERENCES session_participants(sid,participant_id),
  FOREIGN KEY(sid,private_to) REFERENCES session_participants(sid,participant_id),
  FOREIGN KEY(sid,parent_id) REFERENCES discussion_messages(sid,message_id),
  FOREIGN KEY(sid,slide_id) REFERENCES session_published_slides(sid,slide_id),
  CHECK(parent_id IS NULL OR (private_to IS NOT NULL AND author_id IS NULL)),
  CHECK(private_to IS NULL OR parent_id IS NOT NULL OR (author_id IS NOT NULL AND author_id=private_to))
);
CREATE INDEX discussion_thread ON discussion_messages(sid,private_to,position) WHERE NOT deleted;
CREATE TABLE discussion_settings (
  sid uuid PRIMARY KEY REFERENCES presentation_sessions, locked boolean NOT NULL DEFAULT false,
  projected uuid, FOREIGN KEY(sid,projected) REFERENCES discussion_messages(sid,message_id)
);
CREATE TABLE discussion_mutes (
  sid uuid NOT NULL, participant_id uuid NOT NULL, PRIMARY KEY(sid,participant_id),
  FOREIGN KEY(sid,participant_id) REFERENCES session_participants(sid,participant_id)
);
CREATE TABLE discussion_reactions (
  sid uuid NOT NULL, message_id uuid NOT NULL, actor text NOT NULL, emoji text NOT NULL CHECK(emoji IN ('👍','💡')),
  PRIMARY KEY(sid,message_id,actor,emoji),
  FOREIGN KEY(sid,message_id) REFERENCES discussion_messages(sid,message_id)
);
CREATE TABLE discussion_quick (
  sid uuid NOT NULL, slide_id text NOT NULL, emoji text NOT NULL CHECK(emoji IN ('👍','❤️','😂','😮','👏')),
  total integer NOT NULL, PRIMARY KEY(sid,slide_id,emoji),
  FOREIGN KEY(sid,slide_id) REFERENCES session_published_slides(sid,slide_id)
);
CREATE TABLE discussion_receipts (
  sid uuid NOT NULL REFERENCES presentation_sessions, actor text NOT NULL, request_id uuid NOT NULL,
  kind text NOT NULL, digest text NOT NULL, ack jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(sid,actor,request_id)
);
CREATE INDEX discussion_actor_rate ON discussion_receipts(sid,actor,kind,created_at DESC);
