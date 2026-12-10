-- CreateTable
CREATE TABLE "PlaylistExport" (
    "id" TEXT NOT NULL,
    "playlistId" TEXT NOT NULL,
    "platform" "PlatformName" NOT NULL,
    "externalId" TEXT,
    "externalUrl" TEXT,
    "trackCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlaylistExport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaylistExport_playlistId_idx" ON "PlaylistExport"("playlistId");

-- AddForeignKey
ALTER TABLE "PlaylistExport" ADD CONSTRAINT "PlaylistExport_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "Playlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;
