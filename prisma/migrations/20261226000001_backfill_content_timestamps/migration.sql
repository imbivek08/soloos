-- Backfill timestamps for records that reached their final status before the
-- completion/publish timestamp fields existed. updatedAt is the best available
-- approximation and keeps existing done/published items visible in reviews.
UPDATE "Task"
SET "completedAt" = "updatedAt"
WHERE "status" = 'DONE' AND "completedAt" IS NULL;

UPDATE "ContentIdea"
SET "publishedAt" = "updatedAt"
WHERE "status" = 'PUBLISHED' AND "publishedAt" IS NULL;
