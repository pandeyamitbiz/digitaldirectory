-- AlterTable
ALTER TABLE "business_claims" ADD COLUMN     "proof_ciphertext" BYTEA;

-- AlterTable
ALTER TABLE "contact_requests" ADD COLUMN     "phone_consent_id" UUID;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "pending_change" JSONB,
ADD COLUMN     "pending_change_at" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "verification_records" ADD COLUMN     "proof_ciphertext" BYTEA,
ADD COLUMN     "reminded_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "organization_invites" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "phone_hash" TEXT NOT NULL,
    "phone_masked" TEXT NOT NULL,
    "role" "org_member_role" NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_views" (
    "entity_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "listing_views_pkey" PRIMARY KEY ("entity_id","day")
);

-- CreateIndex
CREATE INDEX "organization_invites_phone_hash_idx" ON "organization_invites"("phone_hash");

-- CreateIndex
CREATE INDEX "organization_invites_expires_at_idx" ON "organization_invites"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "organization_invites_organization_id_phone_hash_key" ON "organization_invites"("organization_id", "phone_hash");

-- CreateIndex
CREATE INDEX "contact_requests_phone_consent_id_idx" ON "contact_requests"("phone_consent_id");

-- AddForeignKey
ALTER TABLE "organization_invites" ADD CONSTRAINT "organization_invites_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_views" ADD CONSTRAINT "listing_views_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_phone_consent_id_fkey" FOREIGN KEY ("phone_consent_id") REFERENCES "consent_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Rules Prisma cannot express ------------------------------------------------
CREATE UNIQUE INDEX one_open_claim
  ON business_claims (organization_id, claimant_id) WHERE status IN ('SUBMITTED', 'IN_REVIEW');

-- A phone number is shared this way with a business only. Between people it goes through contact_permissions.
ALTER TABLE contact_requests ADD CONSTRAINT phone_shared_with_business_only
  CHECK (phone_consent_id IS NULL OR recipient_user_id IS NULL);

ALTER TABLE organizations ADD CONSTRAINT pending_change_has_time
  CHECK ((pending_change IS NULL) = (pending_change_at IS NULL));

-- Messages to businesses count apart from requests to people.
INSERT INTO abuse_limits (id, tier, key, value, updated_at)
SELECT gen_random_uuid(), tier::trust_tier, 'business_enquiries_per_day', value, now()
FROM (VALUES ('UNVERIFIED', 0), ('NEWLY_VERIFIED', 5), ('ESTABLISHED', 20), ('SUSPICIOUS', 0)) AS proposed (tier, value)
ON CONFLICT (tier, key) DO NOTHING;
