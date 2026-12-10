import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, parseBody, withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";
import { addTracksSchema, LIMITS } from "@/lib/validation";
import { dedupe, upsertTracks } from "@/lib/tracks";
import { completeLinks } from "@/lib/matching";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/playlists/[id]/tracks — Ajouter des morceaux en fin de playlist
// Les morceaux déjà présents sont ignorés.
export const POST = withErrors(async (request: Request, { params }: Ctx) => {
  const { id } = await params;
  const { session } = await requirePlaylistOwner(id);
  const { tracks } = await parseBody(request, addTracksSchema);

  const added = await prisma.$transaction(async (tx) => {
    const existing = await tx.trackInPlaylist.findMany({
      where: { playlistId: id },
      select: { trackId: true, position: true },
    });
    const present = new Set(existing.map((e) => e.trackId));
    const trackIds = dedupe(await upsertTracks(tx, tracks)).filter((t) => !present.has(t));

    if (existing.length + trackIds.length > LIMITS.tracksPerPlaylist) {
      throw new ApiError(400, `${LIMITS.tracksPerPlaylist} morceaux maximum par playlist`);
    }

    const start = existing.reduce((m, e) => Math.max(m, e.position + 1), 0);
    await tx.trackInPlaylist.createMany({
      data: trackIds.map((trackId, i) => ({ playlistId: id, trackId, position: start + i })),
    });
    await tx.playlist.update({ where: { id }, data: { updatedAt: new Date() } });
    return trackIds.length;
  });

  const matching = await completeLinks(id, { spotifyToken: session.accessToken }).catch(() => null);
  return NextResponse.json({ added, matching }, { status: 201 });
});
