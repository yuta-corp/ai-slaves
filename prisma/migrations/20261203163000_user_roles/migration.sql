-- The sign-up stays open to everybody, but the access to the platform is
-- reserved to the members of the company: an administrator grants the role.
CREATE TYPE "UserRole" AS ENUM ('PENDING', 'EMPLOYEE', 'ADMIN');

ALTER TABLE "User" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'PENDING';
