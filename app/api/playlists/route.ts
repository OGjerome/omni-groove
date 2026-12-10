import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { playlistCreateSchema } from "@/lib/validation";
import { dedupe, upsertTracks } from "@/lib/tracks";
import { completeLinks } from "@/lib/matching";

// GET /api/playlists — Lister les playlists de l'utilisateur connecté
export const GET = withErrors(async () => {
  const { user } = await requireUser();

  const playlists = await prisma.playlist.findMany({
    where: { ownerId: user.id },
    include: {
      tracks: {
        include: { track: { include: { links: true } } },
        orderBy: { position: "asc" },
      },
      exports: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ playlists });
});

// POST /api/playlists — Créer une playlist en base de données
export const POST = withErrors(async (request: Request) => {
  const { user, session } = await requireUser();
  const { title, description, isPublic = false, tracks } = await parseBody(
    request,
    playlistCreateSchema
  );

  const playlist = await prisma.$transaction(async (tx) => {
    const newPlaylist = await tx.playlist.create({
      data: { title, description: description || null, isPublic, ownerId: user.id },
    });

    const trackIds = dedupe(await upsertTracks(tx, tracks));
    await tx.trackInPlaylist.createMany({
      data: trackIds.map((trackId, position) => ({
        playlistId: newPlaylist.id,
        trackId,
        position,
      })),
    });

    return newPlaylist;
  });

  // Correspondance multi-plateformes (sans bloquer la réponse en cas d'échec)
  const matching = await completeLinks(playlist.id, { spotifyToken: session.accessToken }).catch((err) => {
    console.error("Correspondance Deezer:", err);
    return null;
  });

  return NextResponse.json({ playlist, matching }, { status: 201 });
});

// DELETE /api/playlists — Supprimer toutes les playlists de l'utilisateur
export const DELETE = withErrors(async () => {
  const { user } = await requireUser();
  const { count } = await prisma.playlist.deleteMany({ where: { ownerId: user.id } });
  return NextResponse.json({ deleted: count });
});
