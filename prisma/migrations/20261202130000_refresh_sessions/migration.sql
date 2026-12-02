CREATE TABLE "auth_sessions" ("id" UUID PRIMARY KEY, "user_id" INTEGER NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE, "revoked_at" TIMESTAMPTZ(6));
CREATE TABLE "refresh_tokens" ("id" UUID PRIMARY KEY, "session_id" UUID NOT NULL REFERENCES "auth_sessions"("id") ON DELETE CASCADE, "token_hash" CHAR(64) NOT NULL UNIQUE, "expires_at" TIMESTAMPTZ(6) NOT NULL, "used_at" TIMESTAMPTZ(6));
CREATE INDEX "refresh_tokens_session_id_idx" ON "refresh_tokens"("session_id");
