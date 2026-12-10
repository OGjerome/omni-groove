import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, parseBody, withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";
import { EXPORTABLE, exportPlaylist, type ExportTarget } from "@/lib/exporters";

type Ctx = { params: Promise<{ platform: string }> };

const bodySchema = z.object({
  playlistId: z.string().min(1).max(64),
  /** Jeton utilisateur Apple Music obtenu dans le navigateur (MusicKit JS), jamais stocké */
  appleUserToken: z.string().min(10).max(4096).optional(),
});

// POST /api/export/[platform] — platform = spotify | tidal | apple-music
export const POST = withErrors(async (request: Request, { params }: Ctx) => {
  const { platform } = await params;
  if (!(EXPORTABLE as readonly string[]).includes(platform)) {
    throw new ApiError(404, "Export non disponible pour cette plateforme");
  }
  const { playlistId, appleUserToken } = await parseBody(request, bodySchema);
  const { session, user } = await requirePlaylistOwner(playlistId);

  const result = await exportPlaylist(platform as ExportTarget, {
    userId: user.id,
    playlistId,
    spotifyToken: session.accessToken,
    appleUserToken,
  });
  return NextResponse.json(result);
});
