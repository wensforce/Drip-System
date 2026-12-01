-- AlterTable
ALTER TABLE "drip_logs" ADD COLUMN "meta" JSONB;

-- CreateIndex
CREATE INDEX "drip_logs_lead_id_drip_id_step_order_idx" ON "drip_logs"("lead_id", "drip_id", "step_order");
