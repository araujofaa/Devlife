/*
  Warnings:

  - You are about to drop the column `name` on the `project_members` table. All the data in the column will be lost.
  - Added the required column `user_id` to the `project_members` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "project_members" DROP COLUMN "name",
ADD COLUMN     "user_id" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "project_members_user_id_idx" ON "project_members"("user_id");

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
