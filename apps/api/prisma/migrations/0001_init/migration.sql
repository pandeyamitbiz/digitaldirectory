-- Digital Directory: first migration. Extensions first, then the SQL Prisma generates from schema.prisma.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'RESTRICTED', 'SUSPENDED', 'DELETION_PENDING', 'DELETED');

-- CreateEnum
CREATE TYPE "trust_tier" AS ENUM ('UNVERIFIED', 'NEWLY_VERIFIED', 'ESTABLISHED', 'SUSPICIOUS');

-- CreateEnum
CREATE TYPE "otp_purpose" AS ENUM ('LOGIN', 'PHONE_CHANGE', 'ACCOUNT_DELETION');

-- CreateEnum
CREATE TYPE "credential_type" AS ENUM ('GOOGLE', 'APPLE', 'PASSKEY', 'TOTP', 'RECOVERY_CODE');

-- CreateEnum
CREATE TYPE "admin_status" AS ENUM ('INVITED', 'ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "actor_type" AS ENUM ('USER', 'ADMIN', 'SYSTEM');

-- CreateEnum
CREATE TYPE "location_type" AS ENUM ('COUNTRY', 'STATE', 'DISTRICT', 'SUBDISTRICT', 'CITY', 'GRAM_PANCHAYAT', 'WARD', 'VILLAGE', 'LOCALITY');

-- CreateEnum
CREATE TYPE "category_kind" AS ENUM ('PROFESSIONAL', 'BUSINESS', 'RESPONSIBILITY', 'EMERGENCY', 'RESOURCE');

-- CreateEnum
CREATE TYPE "entity_type" AS ENUM ('PROFILE', 'ORGANIZATION', 'DEPARTMENT', 'DESIGNATION', 'HELPLINE', 'RESOURCE');

-- CreateEnum
CREATE TYPE "entity_status" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'SUSPENDED', 'EXPIRED', 'REMOVED');

-- CreateEnum
CREATE TYPE "channel_kind" AS ENUM ('PHONE', 'WHATSAPP', 'EMAIL', 'WEBSITE', 'COMPLAINT_PORTAL');

-- CreateEnum
CREATE TYPE "channel_visibility" AS ENUM ('PUBLIC', 'PERMISSIONED', 'PRIVATE');

-- CreateEnum
CREATE TYPE "profile_type" AS ENUM ('PERSONAL', 'PROFESSIONAL');

-- CreateEnum
CREATE TYPE "profile_field_key" AS ENUM ('DISPLAY_NAME', 'PHOTO', 'PROFESSION', 'SKILLS', 'QUALIFICATIONS', 'EXPERIENCE', 'LOCATION', 'LANGUAGES', 'AVAILABILITY', 'PRICING', 'PORTFOLIO');

-- CreateEnum
CREATE TYPE "field_visibility" AS ENUM ('PRIVATE', 'CONNECTIONS', 'DISCOVERABLE');

-- CreateEnum
CREATE TYPE "service_mode" AS ENUM ('ON_SITE', 'REMOTE', 'BOTH');

-- CreateEnum
CREATE TYPE "request_purpose" AS ENUM ('HIRE_SERVICE', 'PROFESSIONAL_ENQUIRY', 'MENTORSHIP', 'RECONNECT', 'COMMUNITY', 'OFFICIAL', 'COMMERCIAL_OFFER');

-- CreateEnum
CREATE TYPE "organization_kind" AS ENUM ('BUSINESS', 'HOSPITAL', 'AMBULANCE_PROVIDER', 'SCHOOL', 'NGO', 'INSTITUTION', 'UTILITY', 'OTHER');

-- CreateEnum
CREATE TYPE "claim_state" AS ENUM ('UNCLAIMED', 'CLAIM_PENDING', 'CLAIMED');

-- CreateEnum
CREATE TYPE "org_member_role" AS ENUM ('OWNER', 'MANAGER', 'STAFF');

-- CreateEnum
CREATE TYPE "membership_status" AS ENUM ('INVITED', 'REQUESTED', 'ACTIVE', 'REMOVED');

-- CreateEnum
CREATE TYPE "review_status" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "emergency_class" AS ENUM ('OFFICIAL', 'COMMERCIAL');

-- CreateEnum
CREATE TYPE "consent_purpose" AS ENUM ('DISCOVERABILITY', 'FIELD_VISIBILITY', 'CONTACT_SHARING', 'COMMERCIAL_CONTACT', 'MARKETING', 'COMMUNITY_VISIBILITY', 'CONTACT_SYNC', 'AI_ASSISTANT');

-- CreateEnum
CREATE TYPE "consent_status" AS ENUM ('GRANTED', 'WITHDRAWN', 'EXPIRED');

-- CreateEnum
CREATE TYPE "request_status" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED');

-- CreateEnum
CREATE TYPE "verification_type" AS ENUM ('PHONE', 'IDENTITY', 'CREDENTIAL', 'BUSINESS', 'OFFICIAL_SOURCE');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "report_reason" AS ENUM ('HARASSMENT', 'IMPERSONATION', 'SPAM', 'FRAUD', 'WRONG_INFORMATION', 'CHILD_SAFETY', 'PRIVACY', 'MALICIOUS_LINK', 'OTHER');

-- CreateEnum
CREATE TYPE "case_severity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "case_status" AS ENUM ('OPEN', 'IN_PROGRESS', 'ACTIONED', 'DISMISSED', 'APPEALED', 'CLOSED');

-- CreateEnum
CREATE TYPE "privacy_request_type" AS ENUM ('ACCESS', 'CORRECTION', 'ERASURE', 'GRIEVANCE', 'NOMINATION');

-- CreateEnum
CREATE TYPE "privacy_request_status" AS ENUM ('RECEIVED', 'IDENTITY_CHECK', 'IN_PROGRESS', 'COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "subscription_status" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "phone_ciphertext" BYTEA,
    "phone_hash" TEXT,
    "phone_verified_at" TIMESTAMPTZ(3),
    "email_ciphertext" BYTEA,
    "email_hash" TEXT,
    "email_verified_at" TIMESTAMPTZ(3),
    "adult_declared_at" TIMESTAMPTZ(3),
    "preferred_locale" TEXT NOT NULL DEFAULT 'en',
    "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    "trust_tier" "trust_tier" NOT NULL DEFAULT 'UNVERIFIED',
    "trust_tier_changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "home_location_id" UUID,
    "deletion_requested_at" TIMESTAMPTZ(3),
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL,
    "phone_hash" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "purpose" "otp_purpose" NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "ip_hash" TEXT,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "device_name" TEXT,
    "push_token" TEXT,
    "last_used_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_credentials" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "credential_type" NOT NULL,
    "external_id" TEXT NOT NULL,
    "secret_ciphertext" BYTEA,
    "last_used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "status" "admin_status" NOT NULL DEFAULT 'INVITED',
    "mfa_enrolled_at" TIMESTAMPTZ(3),
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_roles" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "admin_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_permissions" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "admin_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,

    CONSTRAINT "admin_role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "admin_user_roles" (
    "id" UUID NOT NULL,
    "admin_user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "scope_location_id" UUID,
    "scope_department_id" UUID,
    "granted_by_id" UUID,
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_type" "actor_type" NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "object_type" TEXT NOT NULL,
    "object_id" UUID,
    "reason" TEXT,
    "request_id" TEXT,
    "ip_hash" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL,
    "parent_id" UUID,
    "type" "location_type" NOT NULL,
    "name" TEXT NOT NULL,
    "name_hi" TEXT,
    "lgd_code" TEXT,
    "pincode" TEXT,
    "path" TEXT NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "parent_id" UUID,
    "kind" "category_kind" NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_hi" TEXT,
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skills" (
    "id" UUID NOT NULL,
    "category_id" UUID,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_hi" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "term_aliases" (
    "id" UUID NOT NULL,
    "term" TEXT NOT NULL,
    "normalized_term" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "skill_id" UUID,
    "category_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "term_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "directory_entities" (
    "id" UUID NOT NULL,
    "type" "entity_type" NOT NULL,
    "status" "entity_status" NOT NULL DEFAULT 'DRAFT',
    "display_name" TEXT NOT NULL,
    "display_name_hi" TEXT,
    "summary" TEXT,
    "summary_hi" TEXT,
    "slug" TEXT,
    "location_id" UUID,
    "is_discoverable" BOOLEAN NOT NULL DEFAULT false,
    "source_id" UUID,
    "source_reference" TEXT,
    "source_collected_at" TIMESTAMPTZ(3),
    "permitted_use" TEXT,
    "last_verified_at" TIMESTAMPTZ(3),
    "next_review_at" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "directory_entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entity_categories" (
    "entity_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "entity_categories_pkey" PRIMARY KEY ("entity_id","category_id")
);

-- CreateTable
CREATE TABLE "directory_identifiers" (
    "id" UUID NOT NULL,
    "entity_id" UUID,
    "code" TEXT NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retired_at" TIMESTAMPTZ(3),

    CONSTRAINT "directory_identifiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_channels" (
    "id" UUID NOT NULL,
    "entity_id" UUID NOT NULL,
    "entity_type" "entity_type" NOT NULL,
    "branch_id" UUID,
    "kind" "channel_kind" NOT NULL,
    "visibility" "channel_visibility" NOT NULL DEFAULT 'PRIVATE',
    "label" TEXT,
    "public_value" TEXT,
    "value_ciphertext" BYTEA,
    "value_hash" TEXT,
    "last_confirmed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_documents" (
    "entity_id" UUID NOT NULL,
    "entity_type" "entity_type" NOT NULL,
    "title" TEXT NOT NULL,
    "title_hi" TEXT,
    "body" TEXT NOT NULL,
    "body_hi" TEXT,
    "category_ids" UUID[],
    "skill_ids" UUID[],
    "language_codes" TEXT[],
    "location_path" TEXT,
    "is_guest_visible" BOOLEAN NOT NULL DEFAULT false,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "freshness_at" TIMESTAMPTZ(3),
    "indexed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tsv" tsvector,

    CONSTRAINT "search_documents_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "entity_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "profile_type" NOT NULL,
    "headline" TEXT,
    "profession" TEXT,
    "about" TEXT,
    "qualifications" JSONB,
    "experience_years" INTEGER,
    "photo_asset_id" UUID,
    "language_codes" TEXT[],
    "service_mode" "service_mode",
    "price_min_paise" INTEGER,
    "price_max_paise" INTEGER,
    "price_unit" TEXT,
    "portfolio_urls" TEXT[],
    "accepts_requests" BOOLEAN NOT NULL DEFAULT true,
    "accepted_purposes" "request_purpose"[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "profile_fields" (
    "profile_id" UUID NOT NULL,
    "field_key" "profile_field_key" NOT NULL,
    "visibility" "field_visibility" NOT NULL DEFAULT 'PRIVATE',
    "consent_record_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "profile_fields_pkey" PRIMARY KEY ("profile_id","field_key")
);

-- CreateTable
CREATE TABLE "profile_skills" (
    "profile_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    "years_experience" INTEGER,

    CONSTRAINT "profile_skills_pkey" PRIMARY KEY ("profile_id","skill_id")
);

-- CreateTable
CREATE TABLE "profile_service_areas" (
    "profile_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,

    CONSTRAINT "profile_service_areas_pkey" PRIMARY KEY ("profile_id","location_id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" UUID NOT NULL,
    "entity_id" UUID NOT NULL,
    "category_id" UUID,
    "name" TEXT NOT NULL,
    "name_hi" TEXT,
    "description" TEXT,
    "mode" "service_mode",
    "price_min_paise" INTEGER,
    "price_max_paise" INTEGER,
    "price_unit" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability" (
    "id" UUID NOT NULL,
    "entity_id" UUID NOT NULL,
    "branch_id" UUID,
    "day_of_week" INTEGER,
    "special_date" DATE,
    "opens_minute" INTEGER,
    "closes_minute" INTEGER,
    "is_closed" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "entity_id" UUID NOT NULL,
    "kind" "organization_kind" NOT NULL,
    "legal_name" TEXT,
    "registration_ciphertext" BYTEA,
    "website" TEXT,
    "claim_state" "claim_state" NOT NULL DEFAULT 'UNCLAIMED',
    "is_appointment_only" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "organization_branches" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address_line" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "org_member_role" NOT NULL,
    "status" "membership_status" NOT NULL DEFAULT 'INVITED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_claims" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "claimant_id" UUID NOT NULL,
    "status" "review_status" NOT NULL DEFAULT 'SUBMITTED',
    "verification_id" UUID,
    "decision_note" TEXT,
    "decided_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "business_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "entity_id" UUID NOT NULL,
    "parent_id" UUID,
    "abbreviation" TEXT,
    "office_address" TEXT,
    "complaint_procedure" TEXT,
    "complaint_procedure_hi" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "jurisdictions" (
    "id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "label" TEXT,
    "boundary" geometry(MultiPolygon, 4326),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "jurisdictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "designations" (
    "entity_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "jurisdiction_id" UUID,
    "reports_to_id" UUID,
    "title" TEXT NOT NULL,
    "title_hi" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "designations_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "role_assignments" (
    "id" UUID NOT NULL,
    "designation_id" UUID NOT NULL,
    "officer_name" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "source_id" UUID NOT NULL,
    "source_reference" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsibilities" (
    "id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "designation_id" UUID,
    "jurisdiction_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "title_hi" TEXT,
    "procedure" TEXT,
    "procedure_hi" TEXT,
    "complaint_url" TEXT,
    "status" "entity_status" NOT NULL DEFAULT 'DRAFT',
    "source_id" UUID NOT NULL,
    "source_reference" TEXT NOT NULL,
    "last_verified_at" TIMESTAMPTZ(3),
    "next_review_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "responsibilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_steps" (
    "id" UUID NOT NULL,
    "responsibility_id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "designation_id" UUID NOT NULL,
    "after_days" INTEGER,
    "note" TEXT,

    CONSTRAINT "escalation_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_listings" (
    "entity_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "service_class" "emergency_class" NOT NULL,
    "is_national" BOOLEAN NOT NULL DEFAULT false,
    "is24x7" BOOLEAN NOT NULL DEFAULT false,
    "offline_eligible" BOOLEAN NOT NULL DEFAULT false,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "emergency_listings_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "resources" (
    "entity_id" UUID NOT NULL,
    "owner_organization_id" UUID,
    "offer_type" TEXT NOT NULL,
    "terms" TEXT,
    "price_min_paise" INTEGER,
    "price_unit" TEXT,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "resources_pkey" PRIMARY KEY ("entity_id")
);

-- CreateTable
CREATE TABLE "policy_documents" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "effective_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_records" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "consent_purpose" NOT NULL,
    "scope" JSONB NOT NULL,
    "policy_id" UUID NOT NULL,
    "status" "consent_status" NOT NULL DEFAULT 'GRANTED',
    "source" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ(3),

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_requests" (
    "id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "recipient_user_id" UUID,
    "target_entity_id" UUID NOT NULL,
    "purpose" "request_purpose" NOT NULL,
    "message" VARCHAR(300),
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "responded_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connections" (
    "id" UUID NOT NULL,
    "contact_request_id" UUID,
    "user_low_id" UUID NOT NULL,
    "user_high_id" UUID NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "revoked_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_permissions" (
    "id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "grantor_id" UUID NOT NULL,
    "grantee_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "consent_record_id" UUID NOT NULL,
    "purpose" "request_purpose" NOT NULL,
    "expires_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "contact_request_id" UUID NOT NULL,
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_participants" (
    "conversation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "last_read_at" TIMESTAMPTZ(3),
    "left_at" TIMESTAMPTZ(3),

    CONSTRAINT "conversation_participants_pkey" PRIMARY KEY ("conversation_id","user_id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocked_users" (
    "blocker_id" UUID NOT NULL,
    "blocked_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blocked_users_pkey" PRIMARY KEY ("blocker_id","blocked_id")
);

-- CreateTable
CREATE TABLE "contact_groups" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_favorites" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_group_members" (
    "group_id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,

    CONSTRAINT "contact_group_members_pkey" PRIMARY KEY ("group_id","connection_id")
);

-- CreateTable
CREATE TABLE "share_links" (
    "id" UUID NOT NULL,
    "entity_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "channel_ids" UUID[],
    "expires_at" TIMESTAMPTZ(3),
    "max_views" INTEGER,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "share_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_records" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "entity_id" UUID,
    "type" "verification_type" NOT NULL,
    "scope" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "status" "verification_status" NOT NULL DEFAULT 'SUBMITTED',
    "evidence_asset_id" UUID,
    "reviewer_id" UUID,
    "decision_reason" TEXT,
    "verified_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verification_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "owner_id" UUID,
    "storage_key" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "is_restricted" BOOLEAN NOT NULL DEFAULT false,
    "scan_status" TEXT NOT NULL DEFAULT 'pending',
    "delete_after" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "url" TEXT,
    "permitted_use" TEXT NOT NULL,
    "review_interval_days" INTEGER NOT NULL DEFAULT 180,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_imports" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "imported_by_id" UUID NOT NULL,
    "file_name" TEXT,
    "status" "review_status" NOT NULL DEFAULT 'SUBMITTED',
    "row_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "data_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_import_rows" (
    "id" UUID NOT NULL,
    "import_id" UUID NOT NULL,
    "row_number" INTEGER NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "review_status" NOT NULL DEFAULT 'SUBMITTED',
    "duplicate_of_id" UUID,
    "entity_id" UUID,
    "errors" JSONB,

    CONSTRAINT "data_import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abuse_reports" (
    "id" UUID NOT NULL,
    "reporter_id" UUID,
    "reported_user_id" UUID,
    "entity_id" UUID,
    "message_id" UUID,
    "case_id" UUID,
    "reason" "report_reason" NOT NULL,
    "details" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "abuse_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderation_cases" (
    "id" UUID NOT NULL,
    "subject_user_id" UUID,
    "subject_entity_id" UUID,
    "assignee_id" UUID,
    "severity" "case_severity" NOT NULL,
    "status" "case_status" NOT NULL DEFAULT 'OPEN',
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "resolution" TEXT,
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "moderation_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abuse_limits" (
    "id" UUID NOT NULL,
    "tier" "trust_tier" NOT NULL,
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "abuse_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_signals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "risk_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "privacy_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "type" "privacy_request_type" NOT NULL,
    "status" "privacy_request_status" NOT NULL DEFAULT 'RECEIVED',
    "details" TEXT,
    "assignee_id" UUID,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "resolution" TEXT,
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "privacy_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "template_key" TEXT NOT NULL,
    "data" JSONB,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "dlt_template_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "user_id" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id","topic","channel")
);

-- CreateTable
CREATE TABLE "cms_pages" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "aggregate_id" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "processed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_query_logs" (
    "id" UUID NOT NULL,
    "sanitized_query" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "location_id" UUID,
    "result_count" INTEGER NOT NULL,
    "clicked_position" INTEGER,
    "marked_helpful" BOOLEAN,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_query_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communities" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "description" TEXT,
    "owner_id" UUID NOT NULL,
    "location_id" UUID,
    "status" "entity_status" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "communities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_members" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "status" "membership_status" NOT NULL DEFAULT 'REQUESTED',
    "is_listed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "community_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_listings" (
    "community_id" UUID NOT NULL,
    "entity_id" UUID NOT NULL,
    "note" TEXT,

    CONSTRAINT "community_listings_pkey" PRIMARY KEY ("community_id","entity_id")
);

-- CreateTable
CREATE TABLE "community_announcements" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "interval" TEXT NOT NULL,
    "features" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organization_id" UUID,
    "community_id" UUID,
    "status" "subscription_status" NOT NULL,
    "gateway_ref" TEXT,
    "current_period_end" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "subscription_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "status" "payment_status" NOT NULL,
    "gateway_ref" TEXT NOT NULL,
    "invoice_number" TEXT,
    "paid_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_hash_key" ON "users"("phone_hash");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_hash_key" ON "users"("email_hash");

-- CreateIndex
CREATE INDEX "users_home_location_id_idx" ON "users"("home_location_id");

-- CreateIndex
CREATE INDEX "otp_challenges_phone_hash_created_at_idx" ON "otp_challenges"("phone_hash", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_refresh_token_hash_key" ON "user_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "user_sessions_family_id_idx" ON "user_sessions"("family_id");

-- CreateIndex
CREATE INDEX "user_sessions_user_id_idx" ON "user_sessions"("user_id");

-- CreateIndex
CREATE INDEX "user_credentials_user_id_idx" ON "user_credentials"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_credentials_type_external_id_key" ON "user_credentials"("type", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_email_key" ON "admin_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "admin_roles_key_key" ON "admin_roles"("key");

-- CreateIndex
CREATE UNIQUE INDEX "admin_permissions_key_key" ON "admin_permissions"("key");

-- CreateIndex
CREATE INDEX "admin_role_permissions_permission_id_idx" ON "admin_role_permissions"("permission_id");

-- CreateIndex
CREATE INDEX "admin_user_roles_admin_user_id_role_id_idx" ON "admin_user_roles"("admin_user_id", "role_id");

-- CreateIndex
CREATE INDEX "admin_user_roles_role_id_idx" ON "admin_user_roles"("role_id");

-- CreateIndex
CREATE INDEX "admin_user_roles_scope_location_id_idx" ON "admin_user_roles"("scope_location_id");

-- CreateIndex
CREATE INDEX "admin_user_roles_scope_department_id_idx" ON "admin_user_roles"("scope_department_id");

-- CreateIndex
CREATE INDEX "admin_user_roles_granted_by_id_idx" ON "admin_user_roles"("granted_by_id");

-- CreateIndex
CREATE INDEX "audit_logs_object_type_object_id_created_at_idx" ON "audit_logs"("object_type", "object_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "locations_path_idx" ON "locations"("path");

-- CreateIndex
CREATE INDEX "locations_parent_id_idx" ON "locations"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "locations_type_lgd_code_key" ON "locations"("type", "lgd_code");

-- CreateIndex
CREATE INDEX "categories_parent_id_idx" ON "categories"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_kind_slug_key" ON "categories"("kind", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "skills_slug_key" ON "skills"("slug");

-- CreateIndex
CREATE INDEX "skills_category_id_idx" ON "skills"("category_id");

-- CreateIndex
CREATE INDEX "term_aliases_normalized_term_idx" ON "term_aliases" USING GIN ("normalized_term" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "term_aliases_skill_id_idx" ON "term_aliases"("skill_id");

-- CreateIndex
CREATE INDEX "term_aliases_category_id_idx" ON "term_aliases"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "directory_entities_slug_key" ON "directory_entities"("slug");

-- CreateIndex
CREATE INDEX "directory_entities_type_status_is_discoverable_idx" ON "directory_entities"("type", "status", "is_discoverable");

-- CreateIndex
CREATE INDEX "directory_entities_next_review_at_idx" ON "directory_entities"("next_review_at");

-- CreateIndex
CREATE INDEX "directory_entities_location_id_idx" ON "directory_entities"("location_id");

-- CreateIndex
CREATE INDEX "directory_entities_source_id_idx" ON "directory_entities"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "directory_entities_id_type_key" ON "directory_entities"("id", "type");

-- CreateIndex
CREATE INDEX "entity_categories_category_id_idx" ON "entity_categories"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "directory_identifiers_entity_id_key" ON "directory_identifiers"("entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "directory_identifiers_code_key" ON "directory_identifiers"("code");

-- CreateIndex
CREATE INDEX "contact_channels_entity_id_idx" ON "contact_channels"("entity_id");

-- CreateIndex
CREATE INDEX "contact_channels_value_hash_idx" ON "contact_channels"("value_hash");

-- CreateIndex
CREATE INDEX "contact_channels_branch_id_idx" ON "contact_channels"("branch_id");

-- CreateIndex
CREATE INDEX "search_documents_location_path_idx" ON "search_documents"("location_path");

-- CreateIndex
CREATE INDEX "search_documents_tsv_idx" ON "search_documents" USING GIN ("tsv");

-- CreateIndex
CREATE INDEX "search_documents_title_idx" ON "search_documents" USING GIN ("title" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "search_documents_category_ids_idx" ON "search_documents" USING GIN ("category_ids");

-- CreateIndex
CREATE INDEX "search_documents_skill_ids_idx" ON "search_documents" USING GIN ("skill_ids");

-- CreateIndex
CREATE UNIQUE INDEX "search_documents_entity_id_entity_type_key" ON "search_documents"("entity_id", "entity_type");

-- CreateIndex
CREATE INDEX "profiles_photo_asset_id_idx" ON "profiles"("photo_asset_id");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_user_id_type_key" ON "profiles"("user_id", "type");

-- CreateIndex
CREATE INDEX "profile_fields_consent_record_id_idx" ON "profile_fields"("consent_record_id");

-- CreateIndex
CREATE INDEX "profile_skills_skill_id_idx" ON "profile_skills"("skill_id");

-- CreateIndex
CREATE INDEX "profile_service_areas_location_id_idx" ON "profile_service_areas"("location_id");

-- CreateIndex
CREATE INDEX "services_entity_id_idx" ON "services"("entity_id");

-- CreateIndex
CREATE INDEX "services_category_id_idx" ON "services"("category_id");

-- CreateIndex
CREATE INDEX "availability_entity_id_idx" ON "availability"("entity_id");

-- CreateIndex
CREATE INDEX "availability_branch_id_idx" ON "availability"("branch_id");

-- CreateIndex
CREATE INDEX "organization_branches_organization_id_idx" ON "organization_branches"("organization_id");

-- CreateIndex
CREATE INDEX "organization_branches_location_id_idx" ON "organization_branches"("location_id");

-- CreateIndex
CREATE INDEX "organization_members_user_id_idx" ON "organization_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organization_id_user_id_key" ON "organization_members"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "business_claims_status_created_at_idx" ON "business_claims"("status", "created_at");

-- CreateIndex
CREATE INDEX "business_claims_organization_id_idx" ON "business_claims"("organization_id");

-- CreateIndex
CREATE INDEX "business_claims_claimant_id_idx" ON "business_claims"("claimant_id");

-- CreateIndex
CREATE INDEX "business_claims_verification_id_idx" ON "business_claims"("verification_id");

-- CreateIndex
CREATE INDEX "departments_parent_id_idx" ON "departments"("parent_id");

-- CreateIndex
CREATE INDEX "jurisdictions_boundary_idx" ON "jurisdictions" USING GIST ("boundary");

-- CreateIndex
CREATE INDEX "jurisdictions_location_id_idx" ON "jurisdictions"("location_id");

-- CreateIndex
CREATE UNIQUE INDEX "jurisdictions_department_id_location_id_key" ON "jurisdictions"("department_id", "location_id");

-- CreateIndex
CREATE INDEX "designations_department_id_idx" ON "designations"("department_id");

-- CreateIndex
CREATE INDEX "designations_jurisdiction_id_idx" ON "designations"("jurisdiction_id");

-- CreateIndex
CREATE INDEX "designations_reports_to_id_idx" ON "designations"("reports_to_id");

-- CreateIndex
CREATE INDEX "role_assignments_designation_id_idx" ON "role_assignments"("designation_id");

-- CreateIndex
CREATE INDEX "role_assignments_source_id_idx" ON "role_assignments"("source_id");

-- CreateIndex
CREATE INDEX "responsibilities_category_id_jurisdiction_id_status_idx" ON "responsibilities"("category_id", "jurisdiction_id", "status");

-- CreateIndex
CREATE INDEX "responsibilities_department_id_idx" ON "responsibilities"("department_id");

-- CreateIndex
CREATE INDEX "responsibilities_designation_id_idx" ON "responsibilities"("designation_id");

-- CreateIndex
CREATE INDEX "responsibilities_jurisdiction_id_idx" ON "responsibilities"("jurisdiction_id");

-- CreateIndex
CREATE INDEX "responsibilities_source_id_idx" ON "responsibilities"("source_id");

-- CreateIndex
CREATE INDEX "escalation_steps_designation_id_idx" ON "escalation_steps"("designation_id");

-- CreateIndex
CREATE UNIQUE INDEX "escalation_steps_responsibility_id_level_key" ON "escalation_steps"("responsibility_id", "level");

-- CreateIndex
CREATE INDEX "emergency_listings_category_id_idx" ON "emergency_listings"("category_id");

-- CreateIndex
CREATE INDEX "emergency_listings_approved_by_id_idx" ON "emergency_listings"("approved_by_id");

-- CreateIndex
CREATE INDEX "resources_owner_organization_id_idx" ON "resources"("owner_organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "policy_documents_key_version_locale_key" ON "policy_documents"("key", "version", "locale");

-- CreateIndex
CREATE INDEX "consent_records_user_id_purpose_status_idx" ON "consent_records"("user_id", "purpose", "status");

-- CreateIndex
CREATE INDEX "consent_records_policy_id_idx" ON "consent_records"("policy_id");

-- CreateIndex
CREATE INDEX "contact_requests_recipient_user_id_status_created_at_idx" ON "contact_requests"("recipient_user_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "contact_requests_requester_id_created_at_idx" ON "contact_requests"("requester_id", "created_at");

-- CreateIndex
CREATE INDEX "contact_requests_target_entity_id_idx" ON "contact_requests"("target_entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "connections_contact_request_id_key" ON "connections"("contact_request_id");

-- CreateIndex
CREATE INDEX "connections_user_high_id_idx" ON "connections"("user_high_id");

-- CreateIndex
CREATE INDEX "connections_user_low_id_idx" ON "connections"("user_low_id");

-- CreateIndex
CREATE INDEX "contact_permissions_grantee_id_channel_id_idx" ON "contact_permissions"("grantee_id", "channel_id");

-- CreateIndex
CREATE INDEX "contact_permissions_connection_id_idx" ON "contact_permissions"("connection_id");

-- CreateIndex
CREATE INDEX "contact_permissions_grantor_id_idx" ON "contact_permissions"("grantor_id");

-- CreateIndex
CREATE INDEX "contact_permissions_channel_id_idx" ON "contact_permissions"("channel_id");

-- CreateIndex
CREATE INDEX "contact_permissions_consent_record_id_idx" ON "contact_permissions"("consent_record_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_contact_request_id_key" ON "conversations"("contact_request_id");

-- CreateIndex
CREATE INDEX "conversation_participants_user_id_idx" ON "conversation_participants"("user_id");

-- CreateIndex
CREATE INDEX "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "messages_sender_id_idx" ON "messages"("sender_id");

-- CreateIndex
CREATE INDEX "blocked_users_blocked_id_idx" ON "blocked_users"("blocked_id");

-- CreateIndex
CREATE INDEX "contact_groups_owner_id_idx" ON "contact_groups"("owner_id");

-- CreateIndex
CREATE INDEX "contact_group_members_connection_id_idx" ON "contact_group_members"("connection_id");

-- CreateIndex
CREATE UNIQUE INDEX "share_links_token_hash_key" ON "share_links"("token_hash");

-- CreateIndex
CREATE INDEX "share_links_entity_id_idx" ON "share_links"("entity_id");

-- CreateIndex
CREATE INDEX "share_links_created_by_id_idx" ON "share_links"("created_by_id");

-- CreateIndex
CREATE INDEX "verification_records_status_created_at_idx" ON "verification_records"("status", "created_at");

-- CreateIndex
CREATE INDEX "verification_records_entity_id_type_status_idx" ON "verification_records"("entity_id", "type", "status");

-- CreateIndex
CREATE INDEX "verification_records_expires_at_idx" ON "verification_records"("expires_at");

-- CreateIndex
CREATE INDEX "verification_records_user_id_idx" ON "verification_records"("user_id");

-- CreateIndex
CREATE INDEX "verification_records_evidence_asset_id_idx" ON "verification_records"("evidence_asset_id");

-- CreateIndex
CREATE INDEX "verification_records_reviewer_id_idx" ON "verification_records"("reviewer_id");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

-- CreateIndex
CREATE INDEX "media_assets_owner_id_idx" ON "media_assets"("owner_id");

-- CreateIndex
CREATE INDEX "data_imports_source_id_idx" ON "data_imports"("source_id");

-- CreateIndex
CREATE INDEX "data_imports_imported_by_id_idx" ON "data_imports"("imported_by_id");

-- CreateIndex
CREATE INDEX "data_import_rows_duplicate_of_id_idx" ON "data_import_rows"("duplicate_of_id");

-- CreateIndex
CREATE INDEX "data_import_rows_entity_id_idx" ON "data_import_rows"("entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "data_import_rows_import_id_row_number_key" ON "data_import_rows"("import_id", "row_number");

-- CreateIndex
CREATE INDEX "abuse_reports_reporter_id_idx" ON "abuse_reports"("reporter_id");

-- CreateIndex
CREATE INDEX "abuse_reports_reported_user_id_idx" ON "abuse_reports"("reported_user_id");

-- CreateIndex
CREATE INDEX "abuse_reports_entity_id_idx" ON "abuse_reports"("entity_id");

-- CreateIndex
CREATE INDEX "abuse_reports_message_id_idx" ON "abuse_reports"("message_id");

-- CreateIndex
CREATE INDEX "abuse_reports_case_id_idx" ON "abuse_reports"("case_id");

-- CreateIndex
CREATE INDEX "moderation_cases_status_due_at_idx" ON "moderation_cases"("status", "due_at");

-- CreateIndex
CREATE INDEX "moderation_cases_subject_user_id_idx" ON "moderation_cases"("subject_user_id");

-- CreateIndex
CREATE INDEX "moderation_cases_subject_entity_id_idx" ON "moderation_cases"("subject_entity_id");

-- CreateIndex
CREATE INDEX "moderation_cases_assignee_id_idx" ON "moderation_cases"("assignee_id");

-- CreateIndex
CREATE INDEX "abuse_limits_updated_by_id_idx" ON "abuse_limits"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "abuse_limits_tier_key_key" ON "abuse_limits"("tier", "key");

-- CreateIndex
CREATE INDEX "risk_signals_user_id_created_at_idx" ON "risk_signals"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "privacy_requests_status_due_at_idx" ON "privacy_requests"("status", "due_at");

-- CreateIndex
CREATE INDEX "privacy_requests_user_id_idx" ON "privacy_requests"("user_id");

-- CreateIndex
CREATE INDEX "privacy_requests_assignee_id_idx" ON "privacy_requests"("assignee_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_key_channel_locale_key" ON "notification_templates"("key", "channel", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "cms_pages_slug_locale_key" ON "cms_pages"("slug", "locale");

-- CreateIndex
CREATE INDEX "outbox_events_processed_at_created_at_idx" ON "outbox_events"("processed_at", "created_at");

-- CreateIndex
CREATE INDEX "search_query_logs_created_at_idx" ON "search_query_logs"("created_at");

-- CreateIndex
CREATE INDEX "search_query_logs_location_id_idx" ON "search_query_logs"("location_id");

-- CreateIndex
CREATE INDEX "communities_owner_id_idx" ON "communities"("owner_id");

-- CreateIndex
CREATE INDEX "communities_location_id_idx" ON "communities"("location_id");

-- CreateIndex
CREATE INDEX "community_members_user_id_idx" ON "community_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "community_members_community_id_user_id_key" ON "community_members"("community_id", "user_id");

-- CreateIndex
CREATE INDEX "community_listings_entity_id_idx" ON "community_listings"("entity_id");

-- CreateIndex
CREATE INDEX "community_announcements_community_id_idx" ON "community_announcements"("community_id");

-- CreateIndex
CREATE INDEX "community_announcements_author_id_idx" ON "community_announcements"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "plans_key_key" ON "plans"("key");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_gateway_ref_key" ON "subscriptions"("gateway_ref");

-- CreateIndex
CREATE INDEX "subscriptions_plan_id_idx" ON "subscriptions"("plan_id");

-- CreateIndex
CREATE INDEX "subscriptions_user_id_idx" ON "subscriptions"("user_id");

-- CreateIndex
CREATE INDEX "subscriptions_organization_id_idx" ON "subscriptions"("organization_id");

-- CreateIndex
CREATE INDEX "subscriptions_community_id_idx" ON "subscriptions"("community_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_gateway_ref_key" ON "payments"("gateway_ref");

-- CreateIndex
CREATE UNIQUE INDEX "payments_invoice_number_key" ON "payments"("invoice_number");

-- CreateIndex
CREATE INDEX "payments_subscription_id_idx" ON "payments"("subscription_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_home_location_id_fkey" FOREIGN KEY ("home_location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_credentials" ADD CONSTRAINT "user_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_role_permissions" ADD CONSTRAINT "admin_role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "admin_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_role_permissions" ADD CONSTRAINT "admin_role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "admin_permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "admin_roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_scope_location_id_fkey" FOREIGN KEY ("scope_location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_scope_department_id_fkey" FOREIGN KEY ("scope_department_id") REFERENCES "departments"("entity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "locations" ADD CONSTRAINT "locations_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skills" ADD CONSTRAINT "skills_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "term_aliases" ADD CONSTRAINT "term_aliases_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "term_aliases" ADD CONSTRAINT "term_aliases_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "directory_entities" ADD CONSTRAINT "directory_entities_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "directory_entities" ADD CONSTRAINT "directory_entities_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_categories" ADD CONSTRAINT "entity_categories_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_categories" ADD CONSTRAINT "entity_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "directory_identifiers" ADD CONSTRAINT "directory_identifiers_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_channels" ADD CONSTRAINT "contact_channels_entity_id_entity_type_fkey" FOREIGN KEY ("entity_id", "entity_type") REFERENCES "directory_entities"("id", "type") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_channels" ADD CONSTRAINT "contact_channels_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "organization_branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_documents" ADD CONSTRAINT "search_documents_entity_id_entity_type_fkey" FOREIGN KEY ("entity_id", "entity_type") REFERENCES "directory_entities"("id", "type") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_photo_asset_id_fkey" FOREIGN KEY ("photo_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_fields" ADD CONSTRAINT "profile_fields_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_fields" ADD CONSTRAINT "profile_fields_consent_record_id_fkey" FOREIGN KEY ("consent_record_id") REFERENCES "consent_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_skills" ADD CONSTRAINT "profile_skills_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_skills" ADD CONSTRAINT "profile_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_service_areas" ADD CONSTRAINT "profile_service_areas_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_service_areas" ADD CONSTRAINT "profile_service_areas_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability" ADD CONSTRAINT "availability_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability" ADD CONSTRAINT "availability_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "organization_branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_branches" ADD CONSTRAINT "organization_branches_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_branches" ADD CONSTRAINT "organization_branches_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_claims" ADD CONSTRAINT "business_claims_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_claims" ADD CONSTRAINT "business_claims_claimant_id_fkey" FOREIGN KEY ("claimant_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_claims" ADD CONSTRAINT "business_claims_verification_id_fkey" FOREIGN KEY ("verification_id") REFERENCES "verification_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "departments"("entity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurisdictions" ADD CONSTRAINT "jurisdictions_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurisdictions" ADD CONSTRAINT "jurisdictions_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designations" ADD CONSTRAINT "designations_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designations" ADD CONSTRAINT "designations_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("entity_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designations" ADD CONSTRAINT "designations_jurisdiction_id_fkey" FOREIGN KEY ("jurisdiction_id") REFERENCES "jurisdictions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designations" ADD CONSTRAINT "designations_reports_to_id_fkey" FOREIGN KEY ("reports_to_id") REFERENCES "designations"("entity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_designation_id_fkey" FOREIGN KEY ("designation_id") REFERENCES "designations"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("entity_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_designation_id_fkey" FOREIGN KEY ("designation_id") REFERENCES "designations"("entity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_jurisdiction_id_fkey" FOREIGN KEY ("jurisdiction_id") REFERENCES "jurisdictions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_steps" ADD CONSTRAINT "escalation_steps_responsibility_id_fkey" FOREIGN KEY ("responsibility_id") REFERENCES "responsibilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_steps" ADD CONSTRAINT "escalation_steps_designation_id_fkey" FOREIGN KEY ("designation_id") REFERENCES "designations"("entity_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_listings" ADD CONSTRAINT "emergency_listings_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_listings" ADD CONSTRAINT "emergency_listings_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_listings" ADD CONSTRAINT "emergency_listings_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_owner_organization_id_fkey" FOREIGN KEY ("owner_organization_id") REFERENCES "organizations"("entity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "policy_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_target_entity_id_fkey" FOREIGN KEY ("target_entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_contact_request_id_fkey" FOREIGN KEY ("contact_request_id") REFERENCES "contact_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_user_low_id_fkey" FOREIGN KEY ("user_low_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_user_high_id_fkey" FOREIGN KEY ("user_high_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_permissions" ADD CONSTRAINT "contact_permissions_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_permissions" ADD CONSTRAINT "contact_permissions_grantor_id_fkey" FOREIGN KEY ("grantor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_permissions" ADD CONSTRAINT "contact_permissions_grantee_id_fkey" FOREIGN KEY ("grantee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_permissions" ADD CONSTRAINT "contact_permissions_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "contact_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_permissions" ADD CONSTRAINT "contact_permissions_consent_record_id_fkey" FOREIGN KEY ("consent_record_id") REFERENCES "consent_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_contact_request_id_fkey" FOREIGN KEY ("contact_request_id") REFERENCES "contact_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocked_users" ADD CONSTRAINT "blocked_users_blocker_id_fkey" FOREIGN KEY ("blocker_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocked_users" ADD CONSTRAINT "blocked_users_blocked_id_fkey" FOREIGN KEY ("blocked_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_groups" ADD CONSTRAINT "contact_groups_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_group_members" ADD CONSTRAINT "contact_group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "contact_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_group_members" ADD CONSTRAINT "contact_group_members_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_evidence_asset_id_fkey" FOREIGN KEY ("evidence_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_imports" ADD CONSTRAINT "data_imports_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_imports" ADD CONSTRAINT "data_imports_imported_by_id_fkey" FOREIGN KEY ("imported_by_id") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_import_rows" ADD CONSTRAINT "data_import_rows_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "data_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_import_rows" ADD CONSTRAINT "data_import_rows_duplicate_of_id_fkey" FOREIGN KEY ("duplicate_of_id") REFERENCES "directory_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_import_rows" ADD CONSTRAINT "data_import_rows_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_reported_user_id_fkey" FOREIGN KEY ("reported_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "moderation_cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_subject_user_id_fkey" FOREIGN KEY ("subject_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_subject_entity_id_fkey" FOREIGN KEY ("subject_entity_id") REFERENCES "directory_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_limits" ADD CONSTRAINT "abuse_limits_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_signals" ADD CONSTRAINT "risk_signals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_query_logs" ADD CONSTRAINT "search_query_logs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communities" ADD CONSTRAINT "communities_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communities" ADD CONSTRAINT "communities_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_members" ADD CONSTRAINT "community_members_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_members" ADD CONSTRAINT "community_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_listings" ADD CONSTRAINT "community_listings_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_listings" ADD CONSTRAINT "community_listings_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "directory_entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_announcements" ADD CONSTRAINT "community_announcements_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_announcements" ADD CONSTRAINT "community_announcements_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("entity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

