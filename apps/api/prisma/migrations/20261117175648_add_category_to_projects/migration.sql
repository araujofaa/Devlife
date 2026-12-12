-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "category_id" TEXT;

-- CreateIndex
CREATE INDEX "projects_category_id_idx" ON "projects"("category_id");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
