CREATE TABLE quiz_definitions (
  qid uuid PRIMARY KEY, rid text NOT NULL REFERENCES deck_revisions, head integer NOT NULL DEFAULT 0,
  UNIQUE(qid,rid)
);
CREATE TABLE quiz_editions (
  eid uuid PRIMARY KEY, qid uuid NOT NULL, rid text NOT NULL, version integer NOT NULL CHECK(version>0),
  title text NOT NULL, seconds integer NOT NULL CHECK(seconds BETWEEN 0 AND 86400),
  approved boolean NOT NULL, author text NOT NULL REFERENCES users, saved_at timestamptz NOT NULL DEFAULT now(),
  request_id uuid NOT NULL, digest text NOT NULL,
  FOREIGN KEY(qid,rid) REFERENCES quiz_definitions(qid,rid),
  UNIQUE(qid,version), UNIQUE(qid,request_id), UNIQUE(eid,rid), UNIQUE(eid,qid,rid)
);
CREATE TABLE quiz_questions (
  eid uuid NOT NULL REFERENCES quiz_editions, id uuid NOT NULL, position integer NOT NULL,
  stem text NOT NULL, explanation text NOT NULL, points integer NOT NULL CHECK(points BETWEEN 1 AND 1000),
  correct smallint CHECK(correct BETWEEN 0 AND 3), PRIMARY KEY(eid,id), UNIQUE(eid,position)
);
CREATE TABLE quiz_options (
  eid uuid NOT NULL, question uuid NOT NULL, choice smallint NOT NULL CHECK(choice BETWEEN 0 AND 3),
  label text NOT NULL, PRIMARY KEY(eid,question,choice), FOREIGN KEY(eid,question) REFERENCES quiz_questions(eid,id)
);
ALTER TABLE quiz_questions ADD FOREIGN KEY(eid,id,correct) REFERENCES quiz_options(eid,question,choice) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE quiz_sources (
  eid uuid NOT NULL, question uuid NOT NULL, rid text NOT NULL, slide_id text NOT NULL,
  PRIMARY KEY(eid,question,slide_id), FOREIGN KEY(eid,question) REFERENCES quiz_questions(eid,id),
  FOREIGN KEY(eid,rid) REFERENCES quiz_editions(eid,rid), FOREIGN KEY(rid,slide_id) REFERENCES slides(rid,slide_id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE quiz_runs (
  run_id uuid PRIMARY KEY, sid uuid NOT NULL, rid text NOT NULL, qid uuid NOT NULL, eid uuid NOT NULL,
  state text NOT NULL CHECK(state IN ('Open','Closed','Published')), personal boolean NOT NULL DEFAULT false,
  opened_at timestamptz NOT NULL, deadline timestamptz, closed_at timestamptz, published_at timestamptz,
  closer text CHECK(closer IN ('host','deadline','end')), online_at_close integer,
  FOREIGN KEY(sid,rid) REFERENCES presentation_sessions(sid,rid), FOREIGN KEY(eid,qid,rid) REFERENCES quiz_editions(eid,qid,rid),
  UNIQUE(sid,run_id), UNIQUE(run_id,eid), UNIQUE(sid,qid)
);
CREATE UNIQUE INDEX quiz_one_open ON quiz_runs(sid) WHERE state='Open';
CREATE INDEX quiz_due ON quiz_runs(deadline) WHERE state='Open' AND deadline IS NOT NULL;
CREATE TABLE quiz_guest_eligibility (
  sid uuid NOT NULL, run_id uuid NOT NULL, participant uuid NOT NULL,
  PRIMARY KEY(run_id,participant), FOREIGN KEY(sid,run_id) REFERENCES quiz_runs(sid,run_id),
  FOREIGN KEY(sid,participant) REFERENCES session_participants(sid,participant_id)
);
CREATE TABLE quiz_entries (
  sid uuid NOT NULL, run_id uuid NOT NULL, participant uuid NOT NULL, started_at timestamptz NOT NULL,
  PRIMARY KEY(run_id,participant), FOREIGN KEY(sid,run_id) REFERENCES quiz_runs(sid,run_id),
  FOREIGN KEY(sid,participant) REFERENCES session_participants(sid,participant_id)
);
CREATE TABLE quiz_submissions (
  id uuid PRIMARY KEY, sid uuid NOT NULL, run_id uuid NOT NULL, eid uuid NOT NULL, participant uuid NOT NULL,
  accepted_at timestamptz NOT NULL, elapsed_ms bigint NOT NULL CHECK(elapsed_ms>=0),
  score integer NOT NULL, correct integer NOT NULL, UNIQUE(run_id,participant), UNIQUE(id,eid),
  FOREIGN KEY(run_id,participant) REFERENCES quiz_entries, FOREIGN KEY(sid,run_id) REFERENCES quiz_runs(sid,run_id),
  FOREIGN KEY(sid,participant) REFERENCES session_participants(sid,participant_id), FOREIGN KEY(run_id,eid) REFERENCES quiz_runs(run_id,eid)
);
CREATE TABLE quiz_answers (
  submission uuid NOT NULL, eid uuid NOT NULL, question uuid NOT NULL, choice smallint NOT NULL,
  PRIMARY KEY(submission,question), FOREIGN KEY(submission,eid) REFERENCES quiz_submissions(id,eid),
  FOREIGN KEY(eid,question,choice) REFERENCES quiz_options(eid,question,choice)
);
CREATE TABLE quiz_bonuses (
  id uuid PRIMARY KEY, sid uuid NOT NULL, participant uuid NOT NULL, awarded_by text NOT NULL REFERENCES users,
  points integer NOT NULL CHECK(points BETWEEN 1 AND 1000), awarded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(sid,participant) REFERENCES session_participants(sid,participant_id)
);
CREATE TABLE quiz_room (
  sid uuid PRIMARY KEY REFERENCES presentation_sessions, scene text NOT NULL DEFAULT 'slide'
    CHECK(scene IN ('slide','qr','invite','prompt','answer','chart','top')),
  run_id uuid, question integer NOT NULL DEFAULT 0, top_n integer NOT NULL DEFAULT 3 CHECK(top_n IN (3,5)),
  ended_at timestamptz, online_at_end integer,
  FOREIGN KEY(sid,run_id) REFERENCES quiz_runs(sid,run_id)
);
CREATE VIEW quiz_content AS
  SELECT q.*, ARRAY(SELECT o.label FROM quiz_options o WHERE o.eid=q.eid AND o.question=q.id ORDER BY o.choice) AS options,
    ARRAY(SELECT s.slide_id FROM quiz_sources s WHERE s.eid=q.eid AND s.question=q.id ORDER BY s.slide_id) AS sources
  FROM quiz_questions q;
