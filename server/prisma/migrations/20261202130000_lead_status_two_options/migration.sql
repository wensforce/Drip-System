-- Replace lead_status values with two options: deck_sent, estimation_approval.
-- Existing rows: send_deck / package_deck -> deck_sent, send_estimation -> estimation_approval.

ALTER TYPE "lead_status" RENAME TO "lead_status_old";

CREATE TYPE "lead_status" AS ENUM ('deck_sent', 'estimation_approval');

ALTER TABLE "drips"
  ALTER COLUMN "lead_status" TYPE "lead_status"
  USING (
    CASE "lead_status"::text
      WHEN 'send_estimation' THEN 'estimation_approval'
      ELSE 'deck_sent'
    END
  )::"lead_status";

DROP TYPE "lead_status_old";
