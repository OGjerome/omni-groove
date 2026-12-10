import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";

type Ctx = { params: Promise<{ id: string; trackId: string }> };

// DELETE /api/playlists/[id]/tracks/[trackId] — Retirer un morceau
// Les positions suivantes sont recompactées.
export const DELETE = withErrors(async (_request: Request, { params }: Ctx) => {
  const { id, trackId } = await params;
  await requirePlaylistOwner(id);

  await prisma.$transaction(async (tx) => {
    const removed = await tx.trackInPlaylist.deleteMany({ where: { playlistId: id, trackId } });
    if (removed.count === 0) throw new ApiError(404, "Morceau absent de la playlist");

    const rest = await tx.trackInPlaylist.findMany({
      where: { playlistId: id },
      orderBy: { position: "asc" },
      select: { trackId: true, position: true },
    });
    for (let i = 0; i < rest.length; i++) {
      if (rest[i].position !== i) {
        await tx.trackInPlaylist.update({
          where: { playlistId_trackId: { playlistId: id, trackId: rest[i].trackId } },
          data: { position: i },
        });
      }
    }
    await tx.playlist.update({ where: { id }, data: { updatedAt: new Date() } });
  });

  return NextResponse.json({ success: true });
});
