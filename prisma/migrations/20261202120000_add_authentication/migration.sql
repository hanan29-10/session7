-- Session 7 authentication. The temporary hash keeps pre-existing Session 6
-- member rows valid at the database level; those members must register/reset
-- credentials before they can sign in.
ALTER TABLE "users"
  ADD COLUMN "password_hash" VARCHAR(255) NOT NULL DEFAULT '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinval',
  ADD COLUMN "role" VARCHAR(10) NOT NULL DEFAULT 'USER';

ALTER TABLE "users"
  ADD CONSTRAINT "users_role_valid" CHECK ("role" IN ('USER', 'ADMIN'));
