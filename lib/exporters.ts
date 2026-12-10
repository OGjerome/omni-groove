import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import type { PlatformName } from "@/lib/generated/prisma";
import { completeAppleLinks, completeSpotifyLinks, completeTidalLinks } from "@/lib/matching";
import { exportToSpotify } from "@/lib/providers/spotify";
import { exportToTidal, isTidalConfigured } from "@/lib/providers/tidal";
import { exportToAppleMusic, isAppleMusicConfigured } from "@/lib/providers/apple";
import { getTidalUserToken } from "@/lib/providers";

export const EXPORTABLE = ["spotify", "tidal", "apple-music"] as const;
export type ExportTarget = (typeof EXPORTABLE)[number];

const PLATFORM_OF: Record<ExportTarget, PlatformName> = {
  spotify: "SPOTIFY",
  tidal: "TIDAL",
  "apple-music": "APPLE_MUSIC",
};

async function loadPlaylist(playlistId: string) {
  return prisma.playlist.findUniqueOrThrow({
    where: { id: playlistId },
    include: {
      tracks: {
        include: { track: { include: { links: true } } },
        orderBy: { position: "asc" },
      },
    },
  });
}

/**
 * Exporte une playlist (dont la propriété a déjà été vérifiée) vers une
 * plateforme et enregistre l'export pour les statistiques.
 */
export async function exportPlaylist(
  target: ExportTarget,
  ctx: { userId: string; playlistId: string; spotifyToken?: string; appleUserToken?: string }
) {
  const platform = PLATFORM_OF[target];
  let tidalToken: string | undefined;

  // 1. Compléter les correspondances vers la plateforme cible
  if (target === "spotify") {
    if (!ctx.spotifyToken) throw new ApiError(401, "Utilisateur non connecté à Spotify. Veuillez vous reconnecter.");
    await completeSpotifyLinks(ctx.playlistId, ctx.spotifyToken).catch((e) => console.error(e));
  } else if (target === "tidal") {
    if (!isTidalConfigured()) throw new ApiError(503, "TIDAL n'est pas configuré sur ce serveur.");
    tidalToken = await getTidalUserToken(ctx.userId);
    await completeTidalLinks(ctx.playlistId).catch((e) => console.error(e));
  } else {
    if (!isAppleMusicConfigured()) throw new ApiError(503, "L'export Apple Music n'est pas configuré sur ce serveur.");
    if (!ctx.appleUserToken) throw new ApiError(400, "Autorisation Apple Music requise.", "APPLE_USER_TOKEN_REQUIRED");
    await completeAppleLinks(ctx.playlistId).catch((e) => console.error(e));
  }

  // 2. Identifiants des morceaux sur la plateforme, dans l'ordre
  const playlist = await loadPlaylist(ctx.playlistId);
  const ids = playlist.tracks
    .map((tip) => tip.track.links.find((l) => l.platform === platform)?.externalId)
    .filter((id): id is string => Boolean(id));
  if (ids.length === 0) {
    throw new ApiError(422, "Aucun morceau de cette playlist n'a été trouvé sur cette plateforme.", "NO_MATCH");
  }

  // 3. Export
  let result: { id: string | null; url: string | null; added: number; warning?: string };
  if (target === "spotify") {
    const r = await exportToSpotify(ctx.spotifyToken!, { name: playlist.title, description: playlist.description, trackIds: ids });
    result = r;
  } else if (target === "tidal") {
    result = await exportToTidal(tidalToken!, { name: playlist.title, description: playlist.description, trackIds: ids });
  } else {
    const r = await exportToAppleMusic(ctx.appleUserToken!, { name: playlist.title, description: playlist.description, songIds: ids });
    result = { ...r, url: null };
  }

  await prisma.playlistExport.create({
    data: {
      playlistId: ctx.playlistId,
      platform,
      externalId: result.id,
      externalUrl: result.url,
      trackCount: result.added,
    },
  });

  const missing = playlist.tracks.length - ids.length;
  const warnings = [
    result.warning,
    missing > 0 ? `${missing} morceau(x) introuvable(s) sur cette plateforme ont été ignorés.` : undefined,
  ].filter(Boolean);

  return {
    platform,
    url: result.url,
    externalId: result.id,
    added: result.added,
    ...(warnings.length ? { warning: warnings.join(" ") } : {}),
  };
}
