-- AlterEnum
ALTER TYPE "PlatformName" ADD VALUE 'TIDAL';

-- AlterTable
ALTER TABLE "PlatformLink" ADD COLUMN     "matchType" TEXT NOT NULL DEFAULT 'id';
