import { formatDuration } from "@/lib/format";
import { getDeezerTrackByIsrc, searchDeezerTracks, deezerTrackUrl, type DeezerTrack } from "@/lib/providers/deezer";
import { searchSpotifyTracks, type SpotifyTrackItem } from "@/lib/providers/spotify";
import type { ProviderId, SearchFilters, UnifiedTrack } from "@/lib/providers/types";

const PROVIDER_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; value: unknown }>();

/** Petit cache mémoire (par instance serverless) pour préserver le quota Spotify. */
async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return value;
}

function withTimeout<T>(p: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} : délai dépassé`)), PROVIDER_TIMEOUT_MS)
    ),
  ]);
}

const quote = (v: string) => `"${v.replace(/"/g, "")}"`;

/** Construit la requête Spotify avec ses filtres (artist:, album:, genre:, year:). */
export function buildSpotifyQuery(f: SearchFilters) {
  return [
    f.q,
    f.artist && `artist:${quote(f.artist)}`,
    f.album && `album:${quote(f.album)}`,
    f.genre && `genre:${quote(f.genre)}`,
    f.year && `year:${f.year}`,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
}

/** Requête Deezer avancée (artist:"", album:"", track:""). Pas de filtre année ni genre. */
export function buildDeezerQuery(f: SearchFilters) {
  const parts = [
    f.artist && `artist:${quote(f.artist)}`,
    f.album && `album:${quote(f.album)}`,
  ].filter(Boolean) as string[];
  if (f.q) parts.push(parts.length ? `track:${quote(f.q)}` : f.q);
  return parts.join(" ").trim();
}

function fromSpotify(item: SpotifyTrackItem): UnifiedTrack {
  const isrc = item.external_ids?.isrc?.toUpperCase() ?? null;
  return {
    id: isrc ?? `spotify:${item.id}`,
    isrc,
    title: item.name,
    artist: item.artists?.map((a) => a.name).join(", ") || "Inconnu",
    album: item.album?.name ?? "",
    duration: formatDuration(item.duration_ms ?? 0),
    cover: item.album?.images?.[0]?.url ?? "/spotify.png",
    spotifyId: item.id,
    spotifyUri: item.uri,
    deezerId: null,
    links: { spotify: `https://open.spotify.com/track/${item.id}` },
    platforms: { spotify: true, deezer: false, youtube: false, apple: false, soundcloud: false },
  };
}

function fromDeezer(t: DeezerTrack): UnifiedTrack {
  const isrc = t.isrc?.toUpperCase() ?? null;
  return {
    id: isrc ?? `deezer:${t.id}`,
    isrc,
    title: t.title,
    artist: t.artist?.name ?? "Inconnu",
    album: t.album?.title ?? "",
    duration: formatDuration((t.duration ?? 0) * 1000),
    cover: t.album?.cover_big ?? t.album?.cover_medium ?? "/deezer.jpg",
    spotifyId: null,
    spotifyUri: null,
    deezerId: String(t.id),
    links: { deezer: deezerTrackUrl(t.id) },
    platforms: { spotify: false, deezer: true, youtube: false, apple: false, soundcloud: false },
  };
}

function attachDeezer(track: UnifiedTrack, d: DeezerTrack) {
  track.deezerId = String(d.id);
  track.links.deezer = deezerTrackUrl(d.id);
  track.platforms.deezer = true;
}

/** Fusionne les résultats par ISRC : un morceau présent sur les deux plateformes n'apparaît qu'une fois. */
export function mergeByIsrc(spotify: UnifiedTrack[], deezer: DeezerTrack[]) {
  const merged = [...spotify];
  const byIsrc = new Map(merged.filter((t) => t.isrc).map((t) => [t.isrc!, t]));
  for (const d of deezer) {
    const isrc = d.isrc?.toUpperCase();
    const same = isrc ? byIsrc.get(isrc) : undefined;
    if (same) {
      if (!same.deezerId) attachDeezer(same, d);
    } else {
      const t = fromDeezer(d);
      merged.push(t);
      if (t.isrc) byIsrc.set(t.isrc, t);
    }
  }
  return merged;
}

export interface UnifiedSearchResult {
  tracks: UnifiedTrack[];
  warnings: string[];
}

/**
 * Recherche unifiée : interroge Spotify et Deezer en parallèle, fusionne par
 * ISRC et vérifie la disponibilité Deezer des résultats Spotify.
 * Si un fournisseur échoue, les résultats de l'autre sont renvoyés avec un avertissement.
 */
export async function unifiedSearch(
  filters: SearchFilters,
  opts: { spotifyToken?: string; platforms: ProviderId[] }
): Promise<UnifiedSearchResult> {
  const warnings: string[] = [];
  const wantSpotify = opts.platforms.includes("spotify");
  const wantDeezer = opts.platforms.includes("deezer");

  const spotifyQ = buildSpotifyQuery(filters);
  const deezerQ = buildDeezerQuery(filters);

  const [sp, dz] = await Promise.allSettled([
    wantSpotify && opts.spotifyToken && spotifyQ
      ? withTimeout(
          cached(`sp:${spotifyQ}`, () => searchSpotifyTracks(opts.spotifyToken!, spotifyQ)),
          "Spotify"
        )
      : Promise.resolve([] as SpotifyTrackItem[]),
    // Le genre n'existe pas dans la recherche Deezer : on n'y ajoute que les
    // correspondances des résultats Spotify filtrés.
    wantDeezer && deezerQ && !filters.genre && !filters.year
      ? withTimeout(cached(`dz:${deezerQ}`, () => searchDeezerTracks(deezerQ)), "Deezer")
      : Promise.resolve([] as DeezerTrack[]),
  ]);

  if (wantSpotify && !opts.spotifyToken) warnings.push("Connectez Spotify pour rechercher sur Spotify.");
  if (sp.status === "rejected") {
    console.error("Recherche Spotify:", sp.reason);
    warnings.push(`Spotify indisponible : ${sp.reason instanceof Error ? sp.reason.message : "erreur"}`);
  }
  if (dz.status === "rejected") {
    console.error("Recherche Deezer:", dz.reason);
    warnings.push("Deezer indisponible pour le moment.");
  }
  if (wantDeezer && (filters.genre || filters.year)) {
    warnings.push("Les filtres genre et année ne s'appliquent qu'à Spotify.");
  }

  const spotifyTracks = sp.status === "fulfilled" ? sp.value.map(fromSpotify) : [];
  const deezerTracks = dz.status === "fulfilled" ? dz.value : [];
  const tracks = mergeByIsrc(spotifyTracks, deezerTracks);

  // Disponibilité réelle sur Deezer des morceaux Spotify (correspondance ISRC)
  if (wantDeezer) {
    await Promise.allSettled(
      tracks
        .filter((t) => t.isrc && !t.deezerId)
        .map(async (t) => {
          const d = await cached(`dzisrc:${t.isrc}`, () => getDeezerTrackByIsrc(t.isrc!));
          if (d) attachDeezer(t, d);
        })
    );
  }

  return { tracks, warnings };
}
