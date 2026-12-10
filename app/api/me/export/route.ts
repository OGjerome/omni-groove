import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { resolvePreferences } from "@/lib/preferences";

// GET /api/me/export — droit d'accès et portabilité (RGPD art. 15 et 20)
// Renvoie toutes les données personnelles de l'utilisateur au format JSON.
// Les tokens OAuth ne sont pas inclus (secrets techniques).
export const GET = withErrors(async () => {
  const { user } = await requireUser();

  const [accounts, playlists] = await Promise.all([
    prisma.account.findMany({
      where: { userId: user.id },
      select: { provider: true, providerAccountId: true, scope: true, updatedAt: true },
    }),
    prisma.playlist.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "asc" },
      include: {
        tracks: {
          orderBy: { position: "asc" },
          include: { track: { include: { links: { select: { platform: true, url: true } } } } },
        },
      },
    }),
  ]);

  const data = {
    exportedAt: new Date().toISOString(),
    profile: {
      email: user.email,
      name: user.name,
      image: user.image,
      plan: user.plan,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      preferences: resolvePreferences(user.preferences),
    },
    connectedAccounts: accounts,
    playlists: playlists.map((p) => ({
      title: p.title,
      description: p.description,
      isPublic: p.isPublic,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      tracks: p.tracks.map((t) => ({
        position: t.position,
        isrc: t.track.isrc,
        title: t.track.title,
        artist: t.track.artist,
        album: t.track.album,
        durationSeconds: t.track.duration,
        links: t.track.links,
      })),
    })),
  };

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="omnigroove-mes-donnees.json"`,
      "Cache-Control": "no-store",
    },
  });
});
