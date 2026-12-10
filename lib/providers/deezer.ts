/**
 * Accès en lecture à l'API publique Deezer (sans clé ni OAuth).
 *
 * Deezer n'accepte plus la création de nouvelles applications OAuth : il est
 * donc impossible de créer une playlist sur le compte Deezer d'un utilisateur.
 * On utilise uniquement les endpoints publics `search` et `track/isrc:` pour la
 * recherche et la correspondance entre plateformes (vérifiés le 10/12/2026).
 */

const API = "https://api.deezer.com";
const TIMEOUT_MS = 5000;

export interface DeezerTrack {
  id: number;
  title: string;
  title_short?: string;
  isrc?: string;
  link: string;
  duration: number;
  artist: { id: number; name: string };
  album: { id: number; title: string; cover_medium?: string; cover_big?: string };
}

interface DeezerErrorBody {
  error?: { type?: string; message?: string; code?: number };
}

async function deezerGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: 600 },
  });
  if (!res.ok) throw new Error(`Deezer ${res.status}`);
  const json = (await res.json()) as T & DeezerErrorBody;
  if (json && typeof json === "object" && "error" in json && json.error) {
    const e = json.error;
    // code 800 = « no data » : pas une vraie erreur
    if (e.code === 800) throw new DeezerNotFound();
    throw new Error(`Deezer: ${e.message ?? e.type ?? "erreur"}`);
  }
  return json;
}

export class DeezerNotFound extends Error {
  constructor() {
    super("Introuvable sur Deezer");
  }
}

export async function searchDeezerTracks(q: string, limit = 10): Promise<DeezerTrack[]> {
  const params = new URLSearchParams({ q, limit: String(limit) });
  const data = await deezerGet<{ data?: DeezerTrack[] }>(`/search?${params}`);
  return data.data ?? [];
}

/** Recherche un morceau Deezer par ISRC. Renvoie null s'il n'existe pas. */
export async function getDeezerTrackByIsrc(isrc: string): Promise<DeezerTrack | null> {
  try {
    return await deezerGet<DeezerTrack>(`/track/isrc:${encodeURIComponent(isrc)}`);
  } catch (err) {
    if (err instanceof DeezerNotFound) return null;
    throw err;
  }
}

export function deezerTrackUrl(id: number | string) {
  return `https://www.deezer.com/track/${id}`;
}
