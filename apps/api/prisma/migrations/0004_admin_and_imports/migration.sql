-- DropForeignKey
ALTER TABLE "admin_user_roles" DROP CONSTRAINT "admin_user_roles_scope_department_id_fkey";

-- DropForeignKey
ALTER TABLE "admin_user_roles" DROP CONSTRAINT "admin_user_roles_scope_location_id_fkey";

-- AlterTable
ALTER TABLE "admin_users" ADD COLUMN     "failed_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "locked_until" TIMESTAMPTZ(3),
ADD COLUMN     "password_hash" TEXT,
ADD COLUMN     "setup_code_hash" TEXT,
ADD COLUMN     "setup_expires_at" TIMESTAMPTZ(3),
ADD COLUMN     "totp_last_step" INTEGER,
ADD COLUMN     "totp_secret_ciphertext" BYTEA;

-- AlterTable
ALTER TABLE "data_import_rows" ADD COLUMN     "review_note" TEXT;

-- AlterTable
ALTER TABLE "data_imports" ADD COLUMN     "location_id" UUID,
ADD COLUMN     "record_type" TEXT NOT NULL DEFAULT 'ORGANIZATION';

-- AlterTable
ALTER TABLE "data_sources" ADD COLUMN     "key" TEXT,
ADD COLUMN     "permission_reference" TEXT,
ADD COLUMN     "publish_allowed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "directory_entities" ADD COLUMN     "source_key" TEXT;

-- AlterTable
ALTER TABLE "locations" ADD COLUMN     "source_key" TEXT;

-- CreateTable
CREATE TABLE "admin_sessions" (
    "id" UUID NOT NULL,
    "admin_user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "mfa_passed_at" TIMESTAMPTZ(3),
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_sessions_token_hash_key" ON "admin_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "admin_sessions_admin_user_id_idx" ON "admin_sessions"("admin_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_setup_code_hash_key" ON "admin_users"("setup_code_hash");

-- CreateIndex
CREATE INDEX "data_import_rows_import_id_status_idx" ON "data_import_rows"("import_id", "status");

-- CreateIndex
CREATE INDEX "data_imports_location_id_idx" ON "data_imports"("location_id");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_key_key" ON "data_sources"("key");

-- CreateIndex
CREATE UNIQUE INDEX "directory_entities_source_key_key" ON "directory_entities"("source_key");

-- CreateIndex
CREATE UNIQUE INDEX "locations_source_key_key" ON "locations"("source_key");

-- AddForeignKey
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_scope_location_id_fkey" FOREIGN KEY ("scope_location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_scope_department_id_fkey" FOREIGN KEY ("scope_department_id") REFERENCES "departments"("entity_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_imports" ADD CONSTRAINT "data_imports_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rules Prisma cannot express ------------------------------------------------
ALTER TABLE data_sources ADD CONSTRAINT permission_needs_reference
  CHECK (NOT publish_allowed OR coalesce(trim(permission_reference), '') <> '');

-- An official record needs a source, and no record can be public while its
-- source has not given permission. Holds even if application code has a bug.
CREATE FUNCTION check_publish_permission() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'PUBLISHED' THEN
    IF NEW.source_id IS NULL AND NEW.type IN ('DEPARTMENT', 'DESIGNATION', 'HELPLINE') THEN
      RAISE EXCEPTION 'An official record needs a source' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.source_id IS NOT NULL
       AND NOT (SELECT publish_allowed FROM data_sources WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'The source has not given permission to publish' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER entity_publish_permission BEFORE INSERT OR UPDATE OF status, source_id, type
  ON directory_entities FOR EACH ROW EXECUTE FUNCTION check_publish_permission();
