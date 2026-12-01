/*
  Warnings:

  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "log_status" AS ENUM ('pending', 'sent', 'failed', 'skipped');

-- CreateEnum
CREATE TYPE "DripStatus" AS ENUM ('pending', 'approved', 'rejected', 'disabled');

-- DropTable
DROP TABLE "User";

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'user',
    "refresh_token_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drips" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "thumbnail" TEXT NOT NULL,
    "status" "DripStatus" NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drip_steps" (
    "id" TEXT NOT NULL,
    "drip_id" TEXT NOT NULL,
    "step_order" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "delay_minutes" INTEGER NOT NULL,
    "day_number" TEXT NOT NULL,
    "send_time" TEXT NOT NULL,
    "template_name" TEXT NOT NULL,
    "header" JSONB,
    "variables" JSONB,
    "buttons" JSONB,
    "card" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drip_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drip_logs" (
    "id" SERIAL NOT NULL,
    "lead_id" VARCHAR(50) NOT NULL,
    "mobile" VARCHAR(20) NOT NULL,
    "drip_id" TEXT NOT NULL,
    "step_id" TEXT NOT NULL,
    "step_order" INTEGER NOT NULL,
    "template_name" VARCHAR(150) NOT NULL,
    "timezone" VARCHAR(50) NOT NULL,
    "status" "log_status" NOT NULL,
    "provider_message_id" VARCHAR(100),
    "error" TEXT,
    "next_step_order" INTEGER,
    "next_run_at" TIMESTAMPTZ(6),
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "request_payload" JSONB,

    CONSTRAINT "drip_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "drip_steps_drip_id_step_order_key" ON "drip_steps"("drip_id", "step_order");

-- AddForeignKey
ALTER TABLE "drips" ADD CONSTRAINT "drips_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drips" ADD CONSTRAINT "drips_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drip_steps" ADD CONSTRAINT "drip_steps_drip_id_fkey" FOREIGN KEY ("drip_id") REFERENCES "drips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drip_logs" ADD CONSTRAINT "drip_logs_drip_id_fkey" FOREIGN KEY ("drip_id") REFERENCES "drips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drip_logs" ADD CONSTRAINT "drip_logs_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "drip_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
