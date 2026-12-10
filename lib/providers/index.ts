import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { decrypt, encryptOrNull, isEncryptionConfigured } from "@/lib/crypto";
import { PLATFORM_CODES, type PlatformStatus } from "@/lib/platforms";
import { isTidalConfigured, refreshTidalToken } from "@/lib/providers/tidal";
import { isAppleMusicConfigured } from "@/lib/providers/apple";

/** État de chaque plateforme pour un utilisateur (fonctions activées, compte lié). */
export async function getPlatformStatuses(userId: string, spotifyConnected: boolean): Promise<PlatformStatus[]> {
  const accounts = await prisma.account.findMany({ where: { userId }, select: { provider: true } });
  const linked = new Set(accounts.map((a) => a.provider));
  const tidal = isTidalConfigured();
  const apple = isAppleMusicConfigured();

  const statuses: Record<(typeof PLATFORM_CODES)[number], PlatformStatus> = {
    SPOTIFY: { code: "SPOTIFY", matching: true, export: true, connected: spotifyConnected },
    DEEZER: {
      code: "DEEZER",
      matching: true,
      export: false,
      connected: false,
      note: "Deezer n'accepte plus de nouvelles applications : liens et fichiers seulement.",
    },
    TIDAL: {
      code: "TIDAL",
      matching: tidal,
      export: tidal && isEncryptionConfigured(),
      connected: linked.has("tidal"),
      note: tidal
        ? isEncryptionConfigured()
          ? undefined
          : "Export désactivé : TOKEN_ENCRYPTION_KEY manquant sur le serveur."
        : "Non configuré sur ce serveur (TIDAL_CLIENT_ID / TIDAL_CLIENT_SECRET) : liens de recherche seulement.",
    },
    APPLE_MUSIC: {
      code: "APPLE_MUSIC",
      matching: true,
      export: apple,
      connected: false,
      note: apple
        ? "L'autorisation Apple Music est demandée au moment de l'export."
        : "Correspondance approximative via la recherche iTunes. Export désactivé (clé MusicKit non configurée).",
    },
    YOUTUBE_MUSIC: {
      code: "YOUTUBE_MUSIC",
      matching: false,
      export: false,
      connected: false,
      note: "Pas d'API YouTube Music ni d'ISRC : liens de recherche seulement.",
    },
    SOUNDCLOUD: {
      code: "SOUNDCLOUD",
      matching: false,
      export: false,
      connected: false,
      note: "API réservée aux abonnés Artist Pro et sans ISRC : liens de recherche seulement.",
    },
  };
  return PLATFORM_CODES.map((c) => statuses[c]);
}

/**
 * Jeton TIDAL de l'utilisateur, déchiffré depuis la table Account et
 * rafraîchi s'il expire dans moins d'une minute.
 */
export async function getTidalUserToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({ where: { userId, provider: "tidal" } });
  if (!account?.access_token) {
    throw new ApiError(400, "Connectez d'abord votre compte TIDAL dans Plateformes.", "TIDAL_NOT_CONNECTED");
  }
  const expiresAt = (account.expires_at ?? 0) * 1000;
  if (expiresAt > Date.now() + 60_000) return decrypt(account.access_token);

  if (!account.refresh_token) {
    throw new ApiError(401, "Session TIDAL expirée. Reconnectez TIDAL dans Plateformes.", "TIDAL_UNAUTHORIZED");
  }
  const refreshed = await refreshTidalToken(decrypt(account.refresh_token));
  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: encryptOrNull(refreshed.access_token),
      ...(refreshed.refresh_token ? { refresh_token: encryptOrNull(refreshed.refresh_token) } : {}),
      expires_at: Math.floor(Date.now() / 1000) + refreshed.expires_in,
    },
  });
  return refreshed.access_token;
}
