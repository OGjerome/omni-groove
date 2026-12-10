import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { ApiError, withErrors } from "@/lib/api";
import { searchSpotifyTracks } from "@/lib/providers/spotify";
import { formatDuration } from "@/lib/format";

// GET /api/spotify/search?q=
// Recherche Spotify seule (conservée pour compatibilité, voir /api/search).
export const GET = withErrors(async (request: Request) => {
  const session = await auth();
  const accessToken = session?.accessToken;
  if (!accessToken) {
    throw new ApiError(401, "Utilisateur non connecté à Spotify");
  }

  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query) return NextResponse.json({ tracks: [] });

  const items = await searchSpotifyTracks(accessToken, query);
  const tracks = items.map((item) => ({
    id: item.id,
    isrc: item.external_ids?.isrc ?? null,
    title: item.name,
    artist: item.artists?.map((a) => a.name).join(", ") ?? "Inconnu",
    album: item.album?.name ?? "Inconnu",
    duration: formatDuration(item.duration_ms ?? 0),
    cover: item.album?.images?.[0]?.url ?? "/spotify.png",
    spotifyId: item.id,
    spotifyUri: item.uri,
    platforms: { spotify: true, deezer: false, youtube: false, apple: false, soundcloud: false },
  }));

  return NextResponse.json({ tracks });
});
