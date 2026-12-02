-- Preserve all member rows and relations while making unprovisioned credentials explicit.
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP DEFAULT;
UPDATE "users" SET "password_hash" = NULL WHERE "password_hash" = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinval';
CREATE TABLE "credential_setups" (
  "user_id" INTEGER PRIMARY KEY REFERENCES "users"("user_id") ON DELETE CASCADE,
  "token_hash" CHAR(64) NOT NULL UNIQUE,
  "expires_at" TIMESTAMPTZ(6) NOT NULL
);
