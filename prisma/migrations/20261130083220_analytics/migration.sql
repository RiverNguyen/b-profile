-- CreateTable
CREATE TABLE "ViewSession" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "maxPage" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ViewSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageStat" (
    "sessionId" TEXT NOT NULL,
    "page" INTEGER NOT NULL,
    "seconds" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PageStat_pkey" PRIMARY KEY ("sessionId","page")
);

-- CreateTable
CREATE TABLE "ViewerEvent" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "sessionId" TEXT,
    "type" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ViewerEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ViewSession_profileId_startedAt_idx" ON "ViewSession"("profileId", "startedAt");

-- CreateIndex
CREATE INDEX "ViewSession_startedAt_idx" ON "ViewSession"("startedAt");

-- CreateIndex
CREATE INDEX "ViewerEvent_profileId_createdAt_idx" ON "ViewerEvent"("profileId", "createdAt");

-- CreateIndex
CREATE INDEX "ViewerEvent_createdAt_type_idx" ON "ViewerEvent"("createdAt", "type");

-- AddForeignKey
ALTER TABLE "ViewSession" ADD CONSTRAINT "ViewSession_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PageStat" ADD CONSTRAINT "PageStat_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ViewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ViewerEvent" ADD CONSTRAINT "ViewerEvent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ViewerEvent" ADD CONSTRAINT "ViewerEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ViewSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
