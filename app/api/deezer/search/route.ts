import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { ApiError, withErrors } from "@/lib/api";
import { deezerTrackUrl, searchDeezerTracks } from "@/lib/providers/deezer";
import { formatDuration } from "@/lib/format";

// GET /api/deezer/search?q=
// Recherche via l'API publique Deezer (lecture seule, sans OAuth).
export const GET = withErrors(async (request: Request) => {
  const session = await auth();
  if (!session?.user) throw new ApiError(401, "Non autorisé");

  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query) return NextResponse.json({ tracks: [] });

  const items = await searchDeezerTracks(query).catch((err) => {
    console.error("Deezer search:", err);
    throw new ApiError(502, "La recherche Deezer est indisponible pour le moment");
  });

  return NextResponse.json({
    tracks: items.map((t) => ({
      deezerId: String(t.id),
      isrc: t.isrc ?? null,
      title: t.title,
      artist: t.artist?.name ?? "Inconnu",
      album: t.album?.title ?? "Inconnu",
      duration: formatDuration((t.duration ?? 0) * 1000),
      cover: t.album?.cover_big ?? t.album?.cover_medium ?? null,
      url: deezerTrackUrl(t.id),
    })),
  });
});
