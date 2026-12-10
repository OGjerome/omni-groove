/**
 * Client de l'API officielle TIDAL (openapi.tidal.com/v2, format JSON:API).
 *
 * Activé seulement si TIDAL_CLIENT_ID et TIDAL_CLIENT_SECRET sont définis
 * (application créée sur developer.tidal.com).
 * - Jeton « client credentials » : catalogue (correspondance par ISRC)
 * - Jeton utilisateur (OAuth 2.1 + PKCE, scopes playlists.write) : export
 */
import { ApiError } from "@/lib/api";

const API = "https://openapi.tidal.com/v2";
const TOKEN_URL = "https://auth.tidal.com/v1/oauth2/token";
export const TIDAL_AUTHORIZE_URL = "https://login.tidal.com/authorize";
export const TIDAL_SCOPES = ["user.read", "playlists.read", "playlists.write"];
const COUNTRY = process.env.TIDAL_COUNTRY_CODE || "FR";
const TIMEOUT_MS = 6000;

export function isTidalConfigured() {
  return Boolean(process.env.TIDAL_CLIENT_ID && process.env.TIDAL_CLIENT_SECRET);
}

export function tidalTrackUrl(id: string) {
  return `https://tidal.com/browse/track/${id}`;
}

let clientToken: { value: string; expiresAt: number } | null = null;

async function getClientToken(): Promise<string> {
  if (clientToken && clientToken.expiresAt > Date.now() + 60_000) return clientToken.value;
  const basic = Buffer.from(`${process.env.TIDAL_CLIENT_ID}:${process.env.TIDAL_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`TIDAL token ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  clientToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

async function tidalFetch(path: string, token: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.api+json",
      ...(init.body ? { "Content-Type": "application/vnd.api+json" } : {}),
      ...init.headers,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 429) {
    throw new ApiError(429, "Trop de requêtes vers TIDAL. Réessayez dans quelques instants.", "TIDAL_RATE_LIMITED");
  }
  if (res.status === 401) {
    throw new ApiError(401, "Session TIDAL expirée. Reconnectez TIDAL dans Plateformes.", "TIDAL_UNAUTHORIZED");
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(`TIDAL ${path} ${res.status}:`, text.slice(0, 300));
    throw new ApiError(502, `Erreur TIDAL (${res.status})`, "TIDAL_ERROR");
  }
  return res;
}

/** Morceau TIDAL correspondant à un ISRC, ou null. */
export async function getTidalTrackByIsrc(isrc: string): Promise<{ id: string; url: string } | null> {
  const token = await getClientToken();
  const params = new URLSearchParams({ countryCode: COUNTRY, "filter[isrc]": isrc });
  const res = await tidalFetch(`/tracks?${params}`, token);
  const json = (await res.json()) as { data?: { id: string }[] };
  const id = json.data?.[0]?.id;
  return id ? { id, url: tidalTrackUrl(id) } : null;
}

// --- OAuth utilisateur (PKCE) ---

export function tidalRedirectUri(origin: string) {
  return `${origin}/api/connect/tidal/callback`;
}

export async function exchangeTidalCode(code: string, verifier: string, redirectUri: string) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.TIDAL_CLIENT_ID!,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`TIDAL code exchange ${res.status}`);
  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope?: string;
    user_id?: number | string;
    user?: { userId?: number | string };
  };
}

export async function refreshTidalToken(refreshToken: string) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.TIDAL_CLIENT_ID!,
      refresh_token: refreshToken,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new ApiError(401, "Session TIDAL expirée. Reconnectez TIDAL dans Plateformes.", "TIDAL_UNAUTHORIZED");
  return (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number };
}

/** Crée une playlist sur le compte TIDAL de l'utilisateur et y ajoute les morceaux. */
export async function exportToTidal(
  userToken: string,
  input: { name: string; description?: string | null; trackIds: string[] }
) {
  const res = await tidalFetch(`/playlists?countryCode=${COUNTRY}`, userToken, {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "playlists",
        attributes: { name: input.name, description: input.description ?? "", accessType: "UNLISTED" },
      },
    }),
  });
  const created = (await res.json()) as { data: { id: string } };
  const id = created.data.id;

  let added = 0;
  let warning: string | undefined;
  for (let i = 0; i < input.trackIds.length; i += 20) {
    const chunk = input.trackIds.slice(i, i + 20);
    try {
      await tidalFetch(`/playlists/${id}/relationships/items?countryCode=${COUNTRY}`, userToken, {
        method: "POST",
        body: JSON.stringify({ data: chunk.map((t) => ({ type: "tracks", id: t })) }),
      });
      added += chunk.length;
    } catch (err) {
      warning = `${input.trackIds.length - added} morceau(x) n'ont pas pu être ajoutés. ${
        err instanceof Error ? err.message : ""
      }`.trim();
      break;
    }
  }
  return { id, url: `https://tidal.com/browse/playlist/${id}`, added, warning };
}
