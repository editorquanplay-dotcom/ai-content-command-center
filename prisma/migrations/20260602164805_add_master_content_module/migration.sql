-- CreateTable
CREATE TABLE "MasterSource" (
    "id" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "filePath" TEXT,
    "rawText" TEXT,
    "summary" TEXT,
    "status" TEXT NOT NULL DEFAULT 'parsed',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MasterSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MasterContentDraft" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT,
    "channelName" TEXT NOT NULL,
    "goal" TEXT,
    "formula" TEXT,
    "contentBucket" TEXT,
    "contentPillar" TEXT,
    "contentAngle" TEXT,
    "hook" TEXT,
    "keyMessage" TEXT,
    "detailedContent" TEXT,
    "cta" TEXT,
    "hashtag" TEXT,
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending_review',
    "rawJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MasterContentDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MasterContentItem" (
    "id" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "sourceId" TEXT,
    "channelName" TEXT NOT NULL,
    "goal" TEXT,
    "formula" TEXT,
    "contentBucket" TEXT,
    "contentPillar" TEXT,
    "contentAngle" TEXT,
    "hook" TEXT,
    "keyMessage" TEXT,
    "detailedContent" TEXT,
    "cta" TEXT,
    "hashtag" TEXT,
    "sourceType" TEXT,
    "sourceName" TEXT,
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'approved',
    "version" INTEGER NOT NULL DEFAULT 1,
    "rawJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MasterContentItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MasterContentItem_recordId_key" ON "MasterContentItem"("recordId");
