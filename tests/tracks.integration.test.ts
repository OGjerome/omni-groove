import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Test d'intégration avec une vraie base Postgres (DATABASE_URL).
 * Ignoré si aucune base n'est configurée.
 */
const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("enregistrement des morceaux (Postgres)", async () => {
  const { prisma } = await import("@/lib/prisma");
  const { upsertTracks } = await import("@/lib/tracks");
  const suffix = Date.now().toString().slice(-7);
  const spotifyId = `Test${suffix}abcdefghijk`.slice(0, 22);
  const isrc = `FRZZZ${suffix}`;

  beforeAll(async () => {
    // Ancien format : ISRC de repli spotify:<id>
    await prisma.track.create({
      data: {
        isrc: `spotify:${spotifyId}`,
        title: "Ancien",
        artist: "Test",
        duration: 100,
        links: {
          create: { platform: "SPOTIFY", externalId: spotifyId, url: `https://open.spotify.com/track/${spotifyId}` },
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.track.deleteMany({ where: { OR: [{ isrc }, { isrc: `spotify:${spotifyId}` }, { isrc: `deezer:9${suffix}` }] } });
    await prisma.$disconnect();
  });

  it("réutilise le morceau existant et remplace l'ISRC de repli par le vrai", async () => {
    const ids = await prisma.$transaction((tx) =>
      upsertTracks(tx, [
        { title: "Nouveau", artist: "Test", duration: "1:40", spotifyId, isrc, cover: null },
        { title: "Deezer seul", artist: "Test", duration: 90, deezerId: `9${suffix}`, cover: null },
        { title: "Doublon", artist: "Test", duration: "1:40", spotifyId, isrc, cover: null },
      ])
    );
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe(ids[2]);

    const t = await prisma.track.findUniqueOrThrow({ where: { id: ids[0] }, include: { links: true } });
    expect(t.isrc).toBe(isrc);
    expect(t.links).toHaveLength(1);

    const dz = await prisma.track.findUniqueOrThrow({ where: { id: ids[1] }, include: { links: true } });
    expect(dz.isrc).toBe(`deezer:9${suffix}`);
    expect(dz.links[0].platform).toBe("DEEZER");
  });
});
