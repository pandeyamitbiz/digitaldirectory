-- Digital Directory: rules Prisma cannot express.
-- Add this file as a second, hand-written migration, after init.sql.

-- 1. Contact privacy -------------------------------------------------------
-- A person's contact channel can never be public, and a non-public channel
-- can never hold a readable value. (PRD 14.2, SEC-012, SEC-014)
ALTER TABLE contact_channels
  ADD CONSTRAINT channel_profile_never_public
    CHECK (entity_type <> 'PROFILE' OR visibility <> 'PUBLIC'),
  ADD CONSTRAINT channel_value_matches_visibility
    CHECK (
      (visibility = 'PUBLIC' AND public_value IS NOT NULL AND value_ciphertext IS NULL)
      OR (visibility <> 'PUBLIC' AND public_value IS NULL AND value_ciphertext IS NOT NULL)
    );

-- Search text for a person can never contain an email address or a run of
-- ten or more digits, even if they typed one into their bio.
CREATE FUNCTION contains_contact_detail(t text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(
    t ~ '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+'
    OR regexp_replace(translate(t, '०१२३४५६७८९', '0123456789'), '[[:space:]().+-]', '', 'g') ~ '[0-9]{10}',
    false)
$$;

ALTER TABLE search_documents
  ADD CONSTRAINT search_no_personal_contact
    CHECK (entity_type <> 'PROFILE' OR NOT contains_contact_detail(
      concat_ws(' | ', title, title_hi, body, body_hi))),
  -- Guests never see people, only public listings. (PRD 12)
  ADD CONSTRAINT search_profiles_hidden_from_guests
    CHECK (entity_type <> 'PROFILE' OR is_guest_visible = false);

-- 2. Search ----------------------------------------------------------------
-- 'simple' configuration: PostgreSQL ships no Hindi stemmer, so synonyms and
-- word forms come from term_aliases.
-- A trigger, not a generated column, keeps `prisma migrate` from reporting drift.
CREATE FUNCTION set_search_tsv() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.tsv :=
    setweight(to_tsvector('simple', concat_ws(' ', NEW.title, NEW.title_hi)), 'A') ||
    setweight(to_tsvector('simple', concat_ws(' ', NEW.body, NEW.body_hi)), 'B');
  RETURN NEW;
END $$;
CREATE TRIGGER search_documents_tsv BEFORE INSERT OR UPDATE ON search_documents
  FOR EACH ROW EXECUTE FUNCTION set_search_tsv();

-- Prefix indexes for "everything in this district" filters.
CREATE INDEX locations_path_prefix ON locations (path text_pattern_ops);
CREATE INDEX search_documents_path_prefix ON search_documents (location_path text_pattern_ops);

ALTER TABLE term_aliases ADD CONSTRAINT alias_one_target
  CHECK (num_nonnulls(skill_id, category_id) = 1);

-- 3. Requests and connections ----------------------------------------------
CREATE UNIQUE INDEX one_pending_request
  ON contact_requests (requester_id, target_entity_id) WHERE status = 'PENDING';
ALTER TABLE contact_requests ADD CONSTRAINT no_self_request
  CHECK (requester_id IS DISTINCT FROM recipient_user_id);

ALTER TABLE connections ADD CONSTRAINT connection_order CHECK (user_low_id < user_high_id);
CREATE UNIQUE INDEX one_active_connection
  ON connections (user_low_id, user_high_id) WHERE revoked_at IS NULL;

ALTER TABLE contact_permissions ADD CONSTRAINT no_self_grant CHECK (grantor_id <> grantee_id);
CREATE UNIQUE INDEX one_active_permission
  ON contact_permissions (grantee_id, channel_id) WHERE revoked_at IS NULL;

ALTER TABLE blocked_users ADD CONSTRAINT no_self_block CHECK (blocker_id <> blocked_id);

-- 4. Consent and verification ----------------------------------------------
ALTER TABLE consent_records ADD CONSTRAINT withdrawal_has_time
  CHECK ((status = 'WITHDRAWN') = (withdrawn_at IS NOT NULL));
ALTER TABLE verification_records
  ADD CONSTRAINT verification_one_subject CHECK (num_nonnulls(user_id, entity_id) = 1),
  ADD CONSTRAINT verified_has_date CHECK (status <> 'VERIFIED' OR verified_at IS NOT NULL);
ALTER TABLE profile_fields ADD CONSTRAINT visible_field_needs_consent
  CHECK (visibility = 'PRIVATE' OR consent_record_id IS NOT NULL);

-- 5. Public responsibility and emergency -----------------------------------
CREATE UNIQUE INDEX one_current_holder ON role_assignments (designation_id) WHERE ends_on IS NULL;
ALTER TABLE role_assignments ADD CONSTRAINT assignment_dates CHECK (ends_on IS NULL OR ends_on >= starts_on);
-- Only approved official listings can be cached offline.
ALTER TABLE emergency_listings ADD CONSTRAINT offline_only_official_approved
  CHECK (NOT offline_eligible OR (service_class = 'OFFICIAL' AND approved_at IS NOT NULL));

ALTER TABLE availability ADD CONSTRAINT availability_shape CHECK (
  num_nonnulls(day_of_week, special_date) = 1
  AND (day_of_week IS NULL OR day_of_week BETWEEN 0 AND 6)
  AND (is_closed OR (opens_minute BETWEEN 0 AND 1439 AND closes_minute BETWEEN 1 AND 2880 AND closes_minute > opens_minute))
);

-- 6. Money -----------------------------------------------------------------
ALTER TABLE payments ADD CONSTRAINT payment_positive CHECK (amount_paise > 0);
ALTER TABLE subscriptions ADD CONSTRAINT subscription_one_subject
  CHECK (num_nonnulls(organization_id, community_id) <= 1);

-- 7. Append-only audit log -------------------------------------------------
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();
