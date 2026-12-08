ALTER TABLE presentation_sessions ADD COLUMN last_guest_number integer NOT NULL DEFAULT 0 CHECK (last_guest_number >= 0);
-- Older participants retain the label used by their original session.
ALTER TABLE session_participants ADD COLUMN guest_number integer CHECK (guest_number IS NULL OR (guest_number > 0 AND member_id IS NULL));
CREATE UNIQUE INDEX session_guest_number ON session_participants(sid,guest_number) WHERE guest_number IS NOT NULL;
