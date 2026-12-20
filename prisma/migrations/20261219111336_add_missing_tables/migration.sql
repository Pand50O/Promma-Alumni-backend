/*
  Warnings:

  - The values [archived] on the enum `news_status` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `image_url` on the `banners` table. All the data in the column will be lost.
  - Added the required column `media_id` to the `banners` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `banners` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "news_status_new" AS ENUM ('draft', 'published', 'scheduled');
ALTER TABLE "public"."news" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "news" ALTER COLUMN "status" TYPE "news_status_new" USING ("status"::text::"news_status_new");
ALTER TYPE "news_status" RENAME TO "news_status_old";
ALTER TYPE "news_status_new" RENAME TO "news_status";
DROP TYPE "public"."news_status_old";
ALTER TABLE "news" ALTER COLUMN "status" SET DEFAULT 'draft';
COMMIT;

-- AlterTable
ALTER TABLE "banners" DROP COLUMN "image_url",
ADD COLUMN     "media_id" INTEGER NOT NULL,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "display_order" SET DEFAULT 1;

-- CreateTable
CREATE TABLE "media_assets" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "file_type" "attachment_type" NOT NULL,
    "file_url" VARCHAR(500) NOT NULL,
    "original_file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "news_id" INTEGER,
    "sequence_no" INTEGER,
    "uploaded_by_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "featured_news" (
    "id" SERIAL NOT NULL,
    "news_id" INTEGER NOT NULL,
    "display_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "featured_news_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "popups" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(500),
    "media_id" INTEGER NOT NULL,
    "link_url" VARCHAR(500),
    "display_order" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "popups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "committee_members" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "position" VARCHAR(100) NOT NULL,
    "generation" VARCHAR(100),
    "image_url" VARCHAR(500),
    "bio" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "committee_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_assets_file_type_created_at_idx" ON "media_assets"("file_type", "created_at");

-- CreateIndex
CREATE INDEX "media_assets_news_id_idx" ON "media_assets"("news_id");

-- CreateIndex
CREATE UNIQUE INDEX "featured_news_news_id_key" ON "featured_news"("news_id");

-- CreateIndex
CREATE INDEX "featured_news_display_order_idx" ON "featured_news"("display_order");

-- CreateIndex
CREATE INDEX "popups_is_active_display_order_idx" ON "popups"("is_active", "display_order");

-- CreateIndex
CREATE INDEX "committee_members_is_active_display_order_idx" ON "committee_members"("is_active", "display_order");

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_news_id_fkey" FOREIGN KEY ("news_id") REFERENCES "news"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "banners" ADD CONSTRAINT "banners_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "featured_news" ADD CONSTRAINT "featured_news_news_id_fkey" FOREIGN KEY ("news_id") REFERENCES "news"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "popups" ADD CONSTRAINT "popups_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
