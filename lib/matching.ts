import { prisma } from "@/lib/prisma";
import type { PlatformName } from "@/lib/generated/prisma";
import { getDeezerTrackByIsrc, deezerTrackUrl } from "@/lib/providers/deezer";
import { searchSpotifyByIsrc } from "@/lib/providers/spotify";
import { getTidalTrackByIsrc, isTidalConfigured } from "@/lib/providers/tidal";
import { findAppleSongApprox, getAppleSongByIsrc, isAppleMusicConfigured } from "@/lib/providers/apple";
import { isPlaceholderIsrc } from "@/lib/tracks";

const CONCURRENCY = 5;
const MAX_LOOKUPS = 100;
/** iTunes Search tolère environ 20 requêtes par minute : on en fait peu par appel. */
const MAX_APPROX_LOOKUPS = 15;

/** Exécute fn sur chaque élément avec une concurrence limitée. */
async function pool<T>(items: T[], fn: (item: T) => Promise<void>, concurrency = CONCURRENCY) {
  let i = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item).catch((err) => console.error("Correspondance:", err));
    }
  });
  await Promise.all(workers);
}

type MissingTrack = { id: string; isrc: string; title: string; artist: string; duration: number };

async function missingLinks(playlistId: string, platform: PlatformName, take = MAX_LOOKUPS, needIsrc = true) {
  const rows = await prisma.trackInPlaylist.findMany({
    where: { playlistId, track: { links: { none: { platform } } } },
    select: { track: { select: { id: true, isrc: true, title: true, artist: true, duration: true } } },
    orderBy: { position: "asc" },
    take,
  });
  const tracks: MissingTrack[] = rows.map((r) => r.track);
  return needIsrc ? tracks.filter((t) => !isPlaceholderIsrc(t.isrc)) : tracks;
}

async function saveLink(
  trackId: string,
  platform: PlatformName,
  externalId: string,
  url: string,
  matchType: "isrc" | "approx"
) {
  await prisma.platformLink.createMany({
    data: [{ platform, externalId, url, trackId, matchType }],
    skipDuplicates: true,
  });
}

/** Deezer par ISRC (API publique). */
export async function completeDeezerLinks(playlistId: string) {
  const tracks = await missingLinks(playlistId, "DEEZER");
  await pool(tracks, async (t) => {
    const found = await getDeezerTrackByIsrc(t.isrc);
    if (found) await saveLink(t.id, "DEEZER", String(found.id), deezerTrackUrl(found.id), "isrc");
  });
}

/** Spotify par ISRC (filtre `isrc:` de la recherche), pour les morceaux ajoutés depuis Deezer. */
export async function completeSpotifyLinks(playlistId: string, accessToken: string) {
  const tracks = await missingLinks(playlistId, "SPOTIFY");
  await pool(tracks, async (t) => {
    const found = await searchSpotifyByIsrc(accessToken, t.isrc);
    if (found) {
      await saveLink(t.id, "SPOTIFY", found.id, `https://open.spotify.com/track/${found.id}`, "isrc");
    }
  });
}

/** TIDAL par ISRC (si l'application TIDAL est configurée). */
export async function completeTidalLinks(playlistId: string) {
  if (!isTidalConfigured()) return;
  const tracks = await missingLinks(playlistId, "TIDAL");
  await pool(tracks, async (t) => {
    const found = await getTidalTrackByIsrc(t.isrc);
    if (found) await saveLink(t.id, "TIDAL", found.id, found.url, "isrc");
  });
}

/**
 * Apple Music : par ISRC avec la clé MusicKit, sinon correspondance
 * approximative via iTunes Search (quelques morceaux par appel).
 */
export async function completeAppleLinks(playlistId: string) {
  if (isAppleMusicConfigured()) {
    const tracks = await missingLinks(playlistId, "APPLE_MUSIC");
    await pool(tracks, async (t) => {
      const found = await getAppleSongByIsrc(t.isrc);
      if (found) await saveLink(t.id, "APPLE_MUSIC", found.id, found.url, "isrc");
    });
    return;
  }
  const tracks = await missingLinks(playlistId, "APPLE_MUSIC", MAX_APPROX_LOOKUPS, false);
  await pool(
    tracks,
    async (t) => {
      const found = await findAppleSongApprox(t);
      if (found) await saveLink(t.id, "APPLE_MUSIC", found.id, found.url, "approx");
    },
    2
  );
}

/**
 * Complète toutes les correspondances d'une playlist. Chaque plateforme est
 * indépendante : l'échec de l'une n'empêche pas les autres.
 */
export async function completeLinks(playlistId: string, opts: { spotifyToken?: string } = {}) {
  await Promise.allSettled([
    completeDeezerLinks(playlistId),
    completeTidalLinks(playlistId),
    completeAppleLinks(playlistId),
    opts.spotifyToken ? completeSpotifyLinks(playlistId, opts.spotifyToken) : Promise.resolve(),
  ]).then((results) =>
    results.forEach((r) => r.status === "rejected" && console.error("Correspondance:", r.reason))
  );
  return matchingRate(playlistId);
}

/** Part des morceaux d'une playlist disponibles sur Spotify ET Deezer, et disponibilité par plateforme. */
export async function matchingRate(playlistId: string) {
  const rows = await prisma.trackInPlaylist.findMany({
    where: { playlistId },
    select: { track: { select: { links: { select: { platform: true } } } } },
  });
  const total = rows.length;
  const sets = rows.map((r) => new Set(r.track.links.map((l) => l.platform)));
  const both = sets.filter((p) => p.has("SPOTIFY") && p.has("DEEZER")).length;
  const byPlatform: Record<string, number> = {};
  for (const s of sets) for (const p of s) byPlatform[p] = (byPlatform[p] ?? 0) + 1;
  return { total, matched: both, rate: total ? both / total : 0, byPlatform };
}
