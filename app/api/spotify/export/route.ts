import { NextResponse } from "next/server";
import { parseBody, withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";
import { exportSchema } from "@/lib/validation";
import { exportPlaylist } from "@/lib/exporters";

// POST /api/spotify/export — Body: { playlistId }
// Conservée pour compatibilité : équivaut à POST /api/export/spotify.
export const POST = withErrors(async (request: Request) => {
  const { playlistId } = await parseBody(request, exportSchema);
  const { session, user } = await requirePlaylistOwner(playlistId);
  const r = await exportPlaylist("spotify", { userId: user.id, playlistId, spotifyToken: session.accessToken });
  return NextResponse.json({
    spotifyUrl: r.url,
    spotifyPlaylistId: r.externalId,
    added: r.added,
    ...(r.warning ? { warning: r.warning } : {}),
  });
});
