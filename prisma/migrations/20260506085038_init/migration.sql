-- CreateTable
CREATE TABLE "images" (
    "id" UUID NOT NULL,
    "s3_url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "images_s3_url_key" ON "images"("s3_url");

-- CreateIndex
CREATE INDEX "images_created_at_idx" ON "images"("created_at" DESC);
