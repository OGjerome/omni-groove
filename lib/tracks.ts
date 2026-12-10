import { randomUUID } from "node:crypto";
import type { Prisma } from "@/lib/generated/prisma";
import { parseDuration } from "@/lib/format";
import { deezerTrackUrl } from "@/lib/providers/deezer";
import type { TrackInput } from "@/lib/validation";

type Tx = Prisma.TransactionClient;

/** Clé de correspondance universelle : vrai ISRC, sinon identifiant de repli. */
export function trackKey(t: Pick<TrackInput, "isrc" | "spotifyId" | "deezerId">) {
  if (t.isrc) return t.isrc;
  if (t.spotifyId) return `spotify:${t.spotifyId}`;
  return `deezer:${t.deezerId}`;
}

export function isPlaceholderIsrc(isrc: string) {
  return isrc.startsWith("spotify:") || isrc.startsWith("deezer:");
}

function linksFor(t: TrackInput) {
  const links: { platform: "SPOTIFY" | "DEEZER"; externalId: string; url: string }[] = [];
  if (t.spotifyId) {
    links.push({
      platform: "SPOTIFY",
      externalId: t.spotifyId,
      url: `https://open.spotify.com/track/${t.spotifyId}`,
    });
  }
  if (t.deezerId) {
    links.push({ platform: "DEEZER", externalId: t.deezerId, url: deezerTrackUrl(t.deezerId) });
  }
  return links;
}

/**
 * Enregistre (ou retrouve) une liste de morceaux et leurs liens plateformes,
 * en un nombre constant de requêtes. Renvoie les ids de Track dans l'ordre reçu.
 *
 * Un morceau est reconnu s'il existe déjà un lien vers le même identifiant
 * Spotify/Deezer, ou un Track avec le même ISRC. Les anciens ISRC de repli
 * (« spotify:<id> ») sont remplacés par le vrai ISRC quand il est connu.
 */
export async function upsertTracks(tx: Tx, inputs: TrackInput[]): Promise<string[]> {
  const spotifyIds = inputs.map((t) => t.spotifyId).filter((v): v is string => !!v);
  const deezerIds = inputs.map((t) => t.deezerId).filter((v): v is string => !!v);
  const keys = inputs.map(trackKey);

  const [existingLinks, existingTracks] = await Promise.all([
    tx.platformLink.findMany({
      where: {
        OR: [
          { platform: "SPOTIFY", externalId: { in: spotifyIds } },
          { platform: "DEEZER", externalId: { in: deezerIds } },
        ],
      },
      select: { platform: true, externalId: true, trackId: true },
    }),
    tx.track.findMany({ where: { isrc: { in: keys } }, select: { id: true, isrc: true } }),
  ]);

  const byLink = new Map(existingLinks.map((l) => [`${l.platform}:${l.externalId}`, l.trackId]));
  const byIsrc = new Map(existingTracks.map((t) => [t.isrc, t.id]));

  const ids: string[] = [];
  const toCreate: Prisma.TrackCreateManyInput[] = [];
  const isrcUpgrades: { id: string; isrc: string }[] = [];
  const seenKey = new Map<string, string>();

  for (const t of inputs) {
    const key = trackKey(t);
    let id =
      (t.spotifyId && byLink.get(`SPOTIFY:${t.spotifyId}`)) ||
      (t.deezerId && byLink.get(`DEEZER:${t.deezerId}`)) ||
      byIsrc.get(key) ||
      seenKey.get(key);

    if (!id) {
      id = randomUUID();
      toCreate.push({
        id,
        isrc: key,
        title: t.title,
        artist: t.artist,
        album: t.album ?? "",
        duration: parseDuration(t.duration),
        imageUrl: t.cover ?? null,
      });
    } else if (t.isrc && !byIsrc.has(t.isrc)) {
      // Track connu via son lien Spotify mais avec un ISRC de repli
      isrcUpgrades.push({ id, isrc: t.isrc });
      byIsrc.set(t.isrc, id);
    }
    seenKey.set(key, id);
    ids.push(id);
  }

  if (toCreate.length) {
    await tx.track.createMany({ data: toCreate, skipDuplicates: true });
  }

  for (const up of isrcUpgrades) {
    await tx.track.updateMany({
      where: { id: up.id, OR: [{ isrc: { startsWith: "spotify:" } }, { isrc: { startsWith: "deezer:" } }] },
      data: { isrc: up.isrc },
    });
  }

  const links = inputs.flatMap((t, i) => linksFor(t).map((l) => ({ ...l, trackId: ids[i] })));
  if (links.length) {
    await tx.platformLink.createMany({ data: links, skipDuplicates: true });
  }

  return ids;
}

/** Retire les doublons en gardant la première occurrence. */
export function dedupe<T>(ids: T[]): T[] {
  return [...new Set(ids)];
}
