/*
  Warnings:

  - The `type` column on the `drip_steps` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `day_number` column on the `drip_steps` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `send_time` column on the `drip_steps` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the column `type` on the `drips` table. All the data in the column will be lost.
  - Changed the type of `status` on the `drips` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "drip_status" AS ENUM ('pending', 'approved', 'rejected', 'disabled');

-- CreateEnum
CREATE TYPE "drip_type" AS ENUM ('fixed', 'delayed');

-- AlterTable
ALTER TABLE "drip_steps" DROP COLUMN "type",
ADD COLUMN     "type" "drip_type" NOT NULL DEFAULT 'fixed',
ALTER COLUMN "delay_minutes" DROP NOT NULL,
DROP COLUMN "day_number",
ADD COLUMN     "day_number" INTEGER,
DROP COLUMN "send_time",
ADD COLUMN     "send_time" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "drips" DROP COLUMN "type",
DROP COLUMN "status",
ADD COLUMN     "status" "drip_status" NOT NULL;

-- DropEnum
DROP TYPE "DripStatus";
