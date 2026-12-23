-- AlterTable
ALTER TABLE "contact_requests" ADD COLUMN     "idempotency_key" UUID;

-- AlterTable
ALTER TABLE "otp_challenges" ADD COLUMN     "phone_ciphertext" BYTEA NOT NULL;

-- AlterTable
ALTER TABLE "search_documents" ADD COLUMN     "area_paths" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "profile_views" (
    "viewer_id" UUID NOT NULL,
    "profile_hash" TEXT NOT NULL,
    "seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_views_pkey" PRIMARY KEY ("viewer_id","profile_hash")
);

-- CreateIndex
CREATE INDEX "profile_views_seen_at_idx" ON "profile_views"("seen_at");

-- CreateIndex
CREATE UNIQUE INDEX "contact_requests_requester_id_idempotency_key_key" ON "contact_requests"("requester_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "otp_challenges_ip_hash_created_at_idx" ON "otp_challenges"("ip_hash", "created_at");

-- AddForeignKey
ALTER TABLE "profile_views" ADD CONSTRAINT "profile_views_viewer_id_fkey" FOREIGN KEY ("viewer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules Prisma cannot express ------------------------------------------------
-- A person is listed only while they choose to be found. Holds even if application code has a bug.
ALTER TABLE directory_entities ADD CONSTRAINT listed_person_is_discoverable
  CHECK (type <> 'PROFILE' OR status <> 'PUBLISHED' OR is_discoverable);

-- The limits proposed in the PRD, section 8.3. Administrators change them under Risk and limits.
INSERT INTO abuse_limits (id, tier, key, value, updated_at)
SELECT gen_random_uuid(), tier::trust_tier, key, value, now()
FROM (VALUES
  ('UNVERIFIED',     'contact_requests_per_day', 0),
  ('NEWLY_VERIFIED', 'contact_requests_per_day', 3),
  ('ESTABLISHED',    'contact_requests_per_day', 10),
  ('SUSPICIOUS',     'contact_requests_per_day', 0),
  -- Different people one account may be shown in a day, in search and on profiles.
  ('UNVERIFIED',     'people_seen_per_day', 20),
  ('NEWLY_VERIFIED', 'people_seen_per_day', 80),
  ('ESTABLISHED',    'people_seen_per_day', 80),
  ('SUSPICIOUS',     'people_seen_per_day', 20)
) AS proposed (tier, key, value)
ON CONFLICT (tier, key) DO NOTHING;
