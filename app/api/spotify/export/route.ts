import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, parseBody, withErrors } from "@/lib/api";
import { exportSchema } from "@/lib/validation";
import { completeSpotifyLinks } from "@/lib/matching";
import { requirePlaylistOwner } from "@/lib/authz";
import { exportToSpotify } from "@/lib/providers/spotify";

// POST /api/spotify/export
// Body: { playlistId: string }
// Exporte une playlist de l'utilisateur connecté vers son compte Spotify.
export const POST = withErrors(async (request: Request) => {
  const { playlistId } = await parseBody(request, exportSchema);

  // Contrôle d'accès : seule la personne propriétaire peut exporter sa playlist
  const { session } = await requirePlaylistOwner(playlistId);

  const accessToken = session.accessToken;
  if (!accessToken) {
    throw new ApiError(401, "Utilisateur non connecté à Spotify. Veuillez vous reconnecter.");
  }

  // Conversion : retrouve sur Spotify (par ISRC) les morceaux ajoutés depuis Deezer
  await completeSpotifyLinks(playlistId, accessToken).catch((err) =>
    console.error("Correspondance Spotify:", err)
  );

  const playlist = await prisma.playlist.findUniqueOrThrow({
    where: { id: playlistId },
    include: {
      tracks: {
        include: { track: { include: { links: true } } },
        orderBy: { position: "asc" },
      },
    },
  });

  const trackIds = playlist.tracks
    .map((tip) => tip.track.links.find((l) => l.platform === "SPOTIFY")?.externalId)
    .filter((id): id is string => Boolean(id));

  const result = await exportToSpotify(accessToken, {
    name: playlist.title,
    description: playlist.description,
    trackIds,
  });

  await prisma.playlistExport.create({
    data: {
      playlistId,
      platform: "SPOTIFY",
      externalId: result.id,
      externalUrl: result.url,
      trackCount: result.added,
    },
  });

  const missing = playlist.tracks.length - trackIds.length;
  const warnings = [
    result.warning,
    missing > 0 ? `${missing} morceau(x) sans équivalent Spotify ont été ignorés.` : undefined,
  ].filter(Boolean);

  return NextResponse.json({
    spotifyUrl: result.url,
    spotifyPlaylistId: result.id,
    added: result.added,
    ...(warnings.length ? { warning: warnings.join(" ") } : {}),
  });
});
