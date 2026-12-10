/**
 * Apple Music.
 *
 * Deux niveaux :
 * 1. Sans clé : API publique iTunes Search (pas d'ISRC) → correspondance
 *    approximative titre + artiste + durée, pour afficher un lien Apple Music.
 * 2. Avec une clé MusicKit (Apple Developer Program, 99 $/an) :
 *    APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY →
 *    correspondance exacte par ISRC et export dans la bibliothèque de
 *    l'utilisateur (jeton utilisateur obtenu dans le navigateur via MusicKit JS).
 */
import { SignJWT, importPKCS8 } from "jose";
import { ApiError } from "@/lib/api";
import { isSameSong } from "@/lib/fuzzy";

const API = "https://api.music.apple.com/v1";
const STOREFRONT = process.env.APPLE_MUSIC_STOREFRONT || "fr";
const TIMEOUT_MS = 6000;

export function isAppleMusicConfigured() {
  return Boolean(
    process.env.APPLE_MUSIC_TEAM_ID && process.env.APPLE_MUSIC_KEY_ID && process.env.APPLE_MUSIC_PRIVATE_KEY
  );
}

let devToken: { value: string; expiresAt: number } | null = null;

/** Jeton développeur MusicKit (JWT ES256), valable 12 h, mis en cache. */
export async function getAppleDeveloperToken(): Promise<string> {
  if (!isAppleMusicConfigured()) throw new ApiError(503, "Apple Music n'est pas configuré");
  if (devToken && devToken.expiresAt > Date.now() + 5 * 60_000) return devToken.value;
  const pem = process.env.APPLE_MUSIC_PRIVATE_KEY!.replace(/\\n/g, "\n");
  const key = await importPKCS8(pem, "ES256");
  const ttl = 12 * 3600;
  const value = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: process.env.APPLE_MUSIC_KEY_ID! })
    .setIssuer(process.env.APPLE_MUSIC_TEAM_ID!)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(key);
  devToken = { value, expiresAt: Date.now() + ttl * 1000 };
  return value;
}

async function appleFetch(path: string, init: RequestInit & { userToken?: string } = {}) {
  const token = await getAppleDeveloperToken();
  const { userToken, ...rest } = init;
  const res = await fetch(`${API}${path}`, {
    ...rest,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(userToken ? { "Music-User-Token": userToken } : {}),
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 401 || res.status === 403) {
    throw new ApiError(401, "Autorisation Apple Music refusée ou expirée. Réessayez l'export.", "APPLE_UNAUTHORIZED");
  }
  if (res.status === 429) throw new ApiError(429, "Trop de requêtes vers Apple Music.", "APPLE_RATE_LIMITED");
  if (!res.ok) {
    console.error(`Apple Music ${path} ${res.status}:`, (await res.text().catch(() => "")).slice(0, 300));
    throw new ApiError(502, `Erreur Apple Music (${res.status})`, "APPLE_ERROR");
  }
  return res;
}

/** Correspondance exacte par ISRC (nécessite la clé MusicKit). */
export async function getAppleSongByIsrc(isrc: string): Promise<{ id: string; url: string } | null> {
  const params = new URLSearchParams({ "filter[isrc]": isrc });
  const res = await appleFetch(`/catalog/${STOREFRONT}/songs?${params}`);
  const json = (await res.json()) as { data?: { id: string; attributes?: { url?: string } }[] };
  const song = json.data?.[0];
  return song ? { id: song.id, url: song.attributes?.url ?? `https://music.apple.com/${STOREFRONT}/song/${song.id}` } : null;
}

interface ItunesResult {
  trackId: number;
  trackName: string;
  artistName: string;
  trackTimeMillis?: number;
  trackViewUrl: string;
}

/**
 * Correspondance approximative via l'API publique iTunes Search (sans clé,
 * environ 20 requêtes par minute). Renvoie le lien Apple Music du morceau.
 */
export async function findAppleSongApprox(track: {
  title: string;
  artist: string;
  duration: number;
}): Promise<{ id: string; url: string } | null> {
  const params = new URLSearchParams({
    term: `${track.artist} ${track.title}`.slice(0, 200),
    entity: "song",
    limit: "5",
    country: STOREFRONT.toUpperCase(),
  });
  const res = await fetch(`https://itunes.apple.com/search?${params}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: 86400 },
  });
  if (!res.ok) throw new Error(`iTunes Search ${res.status}`);
  const json = (await res.json()) as { results?: ItunesResult[] };
  const hit = (json.results ?? []).find((r) =>
    isSameSong(track, { title: r.trackName, artist: r.artistName, duration: Math.round((r.trackTimeMillis ?? 0) / 1000) })
  );
  return hit ? { id: String(hit.trackId), url: hit.trackViewUrl.split("?")[0] } : null;
}

/** Crée une playlist dans la bibliothèque Apple Music de l'utilisateur. */
export async function exportToAppleMusic(
  userToken: string,
  input: { name: string; description?: string | null; songIds: string[] }
) {
  const res = await appleFetch("/me/library/playlists", {
    method: "POST",
    userToken,
    body: JSON.stringify({
      attributes: { name: input.name, description: input.description ?? "" },
      relationships: {
        tracks: { data: input.songIds.slice(0, 500).map((id) => ({ id, type: "songs" })) },
      },
    }),
  });
  const json = (await res.json()) as { data?: { id: string }[] };
  return { id: json.data?.[0]?.id ?? null, added: Math.min(input.songIds.length, 500) };
}
