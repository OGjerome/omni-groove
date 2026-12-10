import { prisma } from "@/lib/prisma";

/**
 * Statistiques d'un utilisateur : volume, disponibilité par plateforme,
 * taux de correspondance Spotify ↔ Deezer et part des playlists exportées.
 */
export async function getUserStats(userId: string) {
  const playlists = await prisma.playlist.findMany({
    where: { ownerId: userId },
    select: {
      id: true,
      title: true,
      isPublic: true,
      exports: { select: { platform: true, createdAt: true } },
      tracks: { select: { track: { select: { id: true, links: { select: { platform: true } } } } } },
    },
  });

  const uniqueTracks = new Map<string, Set<string>>();
  for (const p of playlists) {
    for (const t of p.tracks) {
      uniqueTracks.set(t.track.id, new Set(t.track.links.map((l) => l.platform)));
    }
  }
  const tracks = [...uniqueTracks.values()];
  const count = (platform: string) => tracks.filter((s) => s.has(platform)).length;
  const both = tracks.filter((s) => s.has("SPOTIFY") && s.has("DEEZER")).length;
  const exported = playlists.filter((p) => p.exports.length > 0).length;

  return {
    playlists: playlists.length,
    publicPlaylists: playlists.filter((p) => p.isPublic).length,
    tracks: tracks.length,
    trackEntries: playlists.reduce((n, p) => n + p.tracks.length, 0),
    availability: {
      SPOTIFY: count("SPOTIFY"),
      DEEZER: count("DEEZER"),
    },
    matching: { matched: both, total: tracks.length, rate: tracks.length ? both / tracks.length : 0 },
    exports: {
      playlistsExported: exported,
      rate: playlists.length ? exported / playlists.length : 0,
      total: playlists.reduce((n, p) => n + p.exports.length, 0),
    },
    perPlaylist: playlists.map((p) => {
      const sets = p.tracks.map((t) => new Set(t.track.links.map((l) => l.platform)));
      return {
        id: p.id,
        title: p.title,
        total: sets.length,
        spotify: sets.filter((s) => s.has("SPOTIFY")).length,
        deezer: sets.filter((s) => s.has("DEEZER")).length,
        exported: p.exports.length > 0,
      };
    }),
  };
}

export type UserStats = Awaited<ReturnType<typeof getUserStats>>;
