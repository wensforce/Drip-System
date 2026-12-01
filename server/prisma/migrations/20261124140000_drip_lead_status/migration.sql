-- CreateEnum
CREATE TYPE "lead_status" AS ENUM ('send_deck', 'package_deck', 'send_estimation');

-- AlterTable
ALTER TABLE "drips" ADD COLUMN "lead_status" "lead_status" NOT NULL DEFAULT 'send_deck';

-- Drop default after backfill so creates must set lead_status explicitly
ALTER TABLE "drips" ALTER COLUMN "lead_status" DROP DEFAULT;
