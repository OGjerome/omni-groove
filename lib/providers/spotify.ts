import { ApiError } from "@/lib/api";

const API = "https://api.spotify.com/v1";

/** Spotify limite la recherche à 10 résultats par appel depuis février 2026. */
export const SPOTIFY_SEARCH_LIMIT = 10;

export interface SpotifyTrackItem {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  artists: { name: string }[];
  album: { name: string; images: { url: string }[]; release_date?: string };
  external_ids?: { isrc?: string };
}

/**
 * Transforme une réponse d'erreur Spotify en ApiError lisible.
 * Gère en particulier le 429 (quota de l'app dépassé ou rate limit).
 */
export async function spotifyError(res: Response, context: string): Promise<ApiError> {
  let message = "";
  let reason: string | undefined;
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      message = json?.error?.message ?? text;
      reason = json?.error?.reason ?? json?.reason;
    } catch {
      message = text;
    }
  } catch {
    message = "réponse illisible";
  }

  console.error(`Spotify ${context} ${res.status}:`, message, reason ?? "");

  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After");
    const quota = reason === "QUOTA_EXCEEDED" || /quota/i.test(message);
    return new ApiError(
      429,
      quota
        ? "Le quota d'appels Spotify de l'application est atteint. Réessayez plus tard."
        : `Trop de requêtes vers Spotify. Réessayez dans ${retryAfter ?? "quelques"} secondes.`,
      quota ? "SPOTIFY_QUOTA_EXCEEDED" : "SPOTIFY_RATE_LIMITED"
    );
  }
  if (res.status === 401) {
    return new ApiError(401, "Session Spotify expirée. Veuillez vous reconnecter.", "SPOTIFY_UNAUTHORIZED");
  }
  if (res.status === 403) {
    return new ApiError(
      403,
      "Spotify refuse l'accès. En mode développement, votre compte doit être ajouté aux utilisateurs autorisés de l'application.",
      "SPOTIFY_FORBIDDEN"
    );
  }
  return new ApiError(502, `Erreur Spotify (${context}) : ${message || res.status}`, "SPOTIFY_ERROR");
}

async function spotifyFetch(token: string, path: string, init: RequestInit = {}, context = path) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) throw await spotifyError(res, context);
  return res;
}

export async function searchSpotifyTracks(token: string, q: string): Promise<SpotifyTrackItem[]> {
  const params = new URLSearchParams({ q, type: "track", limit: String(SPOTIFY_SEARCH_LIMIT) });
  const res = await spotifyFetch(token, `/search?${params}`, {}, "search");
  const data = (await res.json()) as { tracks?: { items?: SpotifyTrackItem[] } };
  return data.tracks?.items ?? [];
}

export async function getSpotifyTrack(token: string, id: string): Promise<SpotifyTrackItem> {
  const res = await spotifyFetch(token, `/tracks/${encodeURIComponent(id)}`, {}, "track");
  return res.json();
}

/**
 * Crée une playlist sur le compte de l'utilisateur et y ajoute les morceaux.
 * Utilise les endpoints 2026 : POST /me/playlists et POST /playlists/{id}/items.
 */
export async function exportToSpotify(
  token: string,
  input: { name: string; description?: string | null; trackIds: string[] }
) {
  const createRes = await spotifyFetch(
    token,
    "/me/playlists",
    {
      method: "POST",
      body: JSON.stringify({
        name: input.name,
        description: input.description ?? "",
        public: false,
      }),
    },
    "création de playlist"
  );
  const created = (await createRes.json()) as {
    id: string;
    external_urls: { spotify: string };
  };

  const uris = input.trackIds.map((id) => `spotify:track:${id}`);
  let added = 0;
  let warning: string | undefined;

  // 100 URIs maximum par appel
  for (let i = 0; i < uris.length; i += 100) {
    const chunk = uris.slice(i, i + 100);
    try {
      await spotifyFetch(
        token,
        `/playlists/${created.id}/items`,
        { method: "POST", body: JSON.stringify({ uris: chunk }) },
        "ajout des morceaux"
      );
      added += chunk.length;
    } catch (err) {
      // La playlist est créée : on renvoie quand même son URL avec un avertissement
      warning = `${uris.length - added} morceau(x) n'ont pas pu être ajoutés. ${
        err instanceof Error ? err.message : ""
      }`.trim();
      break;
    }
  }

  return {
    id: created.id,
    url: created.external_urls.spotify,
    added,
    warning,
  };
}

/** Recherche un morceau Spotify par ISRC (filtre `isrc:` de la recherche). */
export async function searchSpotifyByIsrc(token: string, isrc: string): Promise<SpotifyTrackItem | null> {
  const params = new URLSearchParams({ q: `isrc:${isrc}`, type: "track", limit: "1" });
  const res = await spotifyFetch(token, `/search?${params}`, {}, "recherche ISRC");
  const data = (await res.json()) as { tracks?: { items?: SpotifyTrackItem[] } };
  return data.tracks?.items?.[0] ?? null;
}
