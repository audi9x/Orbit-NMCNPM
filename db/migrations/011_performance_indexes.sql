-- Additive foreign-key and hot-query indexes aligned with Architecture §4.
CREATE INDEX auth_sessions_user ON auth_sessions (user_id);
CREATE INDEX auth_sessions_expires ON auth_sessions (expires_at);
CREATE INDEX presentations_owner_updated ON presentations (owner_id, updated_at DESC NULLS LAST);
CREATE INDEX presentation_media_deck ON presentation_media (presentation_id);
CREATE INDEX presentation_sessions_rid_status ON presentation_sessions (rid, status);
CREATE INDEX presentation_sessions_class ON presentation_sessions (class_id) WHERE class_id IS NOT NULL;
CREATE INDEX projector_grants_sid ON projector_grants (sid);
CREATE INDEX projector_grants_expires ON projector_grants (expires_at);
CREATE INDEX roster_imports_class ON roster_imports (class_id);
CREATE INDEX quiz_definitions_rid ON quiz_definitions (rid);
CREATE INDEX quiz_editions_rid ON quiz_editions (rid);
CREATE INDEX quiz_sources_slide ON quiz_sources (rid, slide_id);
CREATE INDEX quiz_runs_eid ON quiz_runs (eid);
CREATE INDEX quiz_bonuses_sid ON quiz_bonuses (sid, awarded_at, id);
CREATE INDEX content_intakes_owner ON content_intakes (owner_id);
CREATE INDEX content_intakes_target ON content_intakes (target_id) WHERE target_id IS NOT NULL;
CREATE INDEX content_intakes_result ON content_intakes (result_id) WHERE result_id IS NOT NULL;
