-- AlterTable
ALTER TABLE "milestones" ADD COLUMN     "reminder_sent" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "reminder_sent" BOOLEAN NOT NULL DEFAULT false;
