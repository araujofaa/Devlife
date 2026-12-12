-- CreateTable
CREATE TABLE "checklist_template_subtasks" (
    "id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "checklist_template_subtasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "checklist_template_subtasks_item_id_idx" ON "checklist_template_subtasks"("item_id");

-- AddForeignKey
ALTER TABLE "checklist_template_subtasks" ADD CONSTRAINT "checklist_template_subtasks_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "checklist_template_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
