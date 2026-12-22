-- AlterTable
ALTER TABLE "responsibilities" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;


-- Rules Prisma cannot express ------------------------------------------------
-- The same rule as for listings: no permission from the source, not public.
CREATE FUNCTION check_responsibility_permission() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'PUBLISHED'
     AND NOT (SELECT publish_allowed FROM data_sources WHERE id = NEW.source_id) THEN
    RAISE EXCEPTION 'The source has not given permission to publish' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER responsibility_publish_permission BEFORE INSERT OR UPDATE OF status, source_id
  ON responsibilities FOR EACH ROW EXECUTE FUNCTION check_responsibility_permission();
