import { prisma } from "@/lib/prisma";
import { getDeezerTrackByIsrc, deezerTrackUrl } from "@/lib/providers/deezer";
import { searchSpotifyByIsrc } from "@/lib/providers/spotify";
import { isPlaceholderIsrc } from "@/lib/tracks";

const CONCURRENCY = 5;
const MAX_LOOKUPS = 100;

/** Exécute fn sur chaque élément avec une concurrence limitée. */
async function pool<T>(items: T[], fn: (item: T) => Promise<void>) {
  let i = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item).catch((err) => console.error("Correspondance:", err));
    }
  });
  await Promise.all(workers);
}

async function missingLinks(playlistId: string, platform: "SPOTIFY" | "DEEZER") {
  const rows = await prisma.trackInPlaylist.findMany({
    where: { playlistId, track: { links: { none: { platform } } } },
    select: { track: { select: { id: true, isrc: true } } },
    take: MAX_LOOKUPS,
  });
  return rows.map((r) => r.track).filter((t) => !isPlaceholderIsrc(t.isrc));
}

/**
 * Complète les liens Deezer manquants d'une playlist grâce à l'ISRC
 * (API publique Deezer `track/isrc:`). Renvoie le taux de correspondance.
 */
export async function completeDeezerLinks(playlistId: string) {
  const tracks = await missingLinks(playlistId, "DEEZER");
  await pool(tracks, async (t) => {
    const found = await getDeezerTrackByIsrc(t.isrc);
    if (!found) return;
    await prisma.platformLink.createMany({
      data: [{ platform: "DEEZER", externalId: String(found.id), url: deezerTrackUrl(found.id), trackId: t.id }],
      skipDuplicates: true,
    });
  });
  return matchingRate(playlistId);
}

/** Même chose vers Spotify (morceaux ajoutés depuis Deezer), via `isrc:` en recherche. */
export async function completeSpotifyLinks(playlistId: string, accessToken: string) {
  const tracks = await missingLinks(playlistId, "SPOTIFY");
  await pool(tracks, async (t) => {
    const found = await searchSpotifyByIsrc(accessToken, t.isrc);
    if (!found) return;
    await prisma.platformLink.createMany({
      data: [
        {
          platform: "SPOTIFY",
          externalId: found.id,
          url: `https://open.spotify.com/track/${found.id}`,
          trackId: t.id,
        },
      ],
      skipDuplicates: true,
    });
  });
}

/** Part des morceaux d'une playlist disponibles sur Spotify ET Deezer. */
export async function matchingRate(playlistId: string) {
  const rows = await prisma.trackInPlaylist.findMany({
    where: { playlistId },
    select: { track: { select: { links: { select: { platform: true } } } } },
  });
  const total = rows.length;
  const both = rows.filter((r) => {
    const p = new Set(r.track.links.map((l) => l.platform));
    return p.has("SPOTIFY") && p.has("DEEZER");
  }).length;
  return { total, matched: both, rate: total ? both / total : 0 };
}
