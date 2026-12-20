-- CreateTable
CREATE TABLE "site_pages" (
    "slug" VARCHAR(50) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "banner_image_url" VARCHAR(500),
    "content" TEXT,
    "metadata" JSONB,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_pages_pkey" PRIMARY KEY ("slug")
);

