-- CreateTable
CREATE TABLE "Folder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Folder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "pageCount" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "folderId" TEXT,
    "uploadedByName" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Asset_key_key" ON "Asset"("key");

-- CreateIndex
CREATE INDEX "Asset_deletedAt_createdAt_idx" ON "Asset"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "Asset_folderId_idx" ON "Asset"("folderId");

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "Folder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: files already attached to profiles show up in the library
INSERT INTO "Asset" ("id", "key", "name", "kind", "mime", "size", "pageCount", "uploadedByName", "createdAt")
SELECT 'a' || md5(p."pdfKey"), p."pdfKey", p."pdfName", 'pdf', 'application/pdf', p."pdfSize", p."pageCount", p."updatedByName", p."createdAt"
FROM "Profile" p
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "Asset" ("id", "key", "name", "kind", "mime", "size", "uploadedByName", "createdAt")
SELECT 'a' || md5(k.key), k.key, k.name, 'image',
       CASE WHEN k.key LIKE '%.png' THEN 'image/png' WHEN k.key LIKE '%.webp' THEN 'image/webp' ELSE 'image/jpeg' END,
       0, k.by, k.at
FROM (
  SELECT "coverKey" AS key, 'bia-' || slug || substring("coverKey" from '\.[a-z]+$') AS name, "updatedByName" AS by, "createdAt" AS at FROM "Profile" WHERE "coverKey" IS NOT NULL
  UNION ALL
  SELECT "logoKey", 'logo-' || slug || substring("logoKey" from '\.[a-z]+$'), "updatedByName", "createdAt" FROM "Profile" WHERE "logoKey" IS NOT NULL
) k
ON CONFLICT ("key") DO NOTHING;
