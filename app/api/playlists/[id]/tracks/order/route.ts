import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, parseBody, withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";
import { reorderSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

// PUT /api/playlists/[id]/tracks/order — Body: { trackIds: string[] } (nouvel ordre complet)
export const PUT = withErrors(async (request: Request, { params }: Ctx) => {
  const { id } = await params;
  await requirePlaylistOwner(id);
  const { trackIds } = await parseBody(request, reorderSchema);

  await prisma.$transaction(async (tx) => {
    const current = await tx.trackInPlaylist.findMany({
      where: { playlistId: id },
      select: { trackId: true },
    });
    const currentSet = new Set(current.map((c) => c.trackId));
    const same =
      trackIds.length === current.length &&
      new Set(trackIds).size === trackIds.length &&
      trackIds.every((t) => currentSet.has(t));
    if (!same) {
      throw new ApiError(400, "La liste doit contenir exactement les morceaux de la playlist");
    }

    for (let i = 0; i < trackIds.length; i++) {
      await tx.trackInPlaylist.update({
        where: { playlistId_trackId: { playlistId: id, trackId: trackIds[i] } },
        data: { position: i },
      });
    }
    await tx.playlist.update({ where: { id }, data: { updatedAt: new Date() } });
  });

  return NextResponse.json({ success: true });
});
