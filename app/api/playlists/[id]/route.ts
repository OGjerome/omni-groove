import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, withErrors } from "@/lib/api";
import { playlistUpdateSchema } from "@/lib/validation";
import { requirePlaylistOwner } from "@/lib/authz";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/playlists/[id] — Récupérer une playlist de l'utilisateur connecté
export const GET = withErrors(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  await requirePlaylistOwner(id);

  const playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true, image: true } },
      tracks: {
        include: { track: { include: { links: true } } },
        orderBy: { position: "asc" },
      },
      exports: { orderBy: { createdAt: "desc" } },
    },
  });

  return NextResponse.json({ playlist });
});

// DELETE /api/playlists/[id] — Supprimer une playlist
export const DELETE = withErrors(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  await requirePlaylistOwner(id);

  // La cascade supprime les TrackInPlaylist
  await prisma.playlist.delete({ where: { id } });
  return NextResponse.json({ success: true });
});

// PATCH /api/playlists/[id] — Modifier titre, description, visibilité
export const PATCH = withErrors(async (request: Request, { params }: Ctx) => {
  const { id } = await params;
  await requirePlaylistOwner(id);
  const body = await parseBody(request, playlistUpdateSchema);

  const playlist = await prisma.playlist.update({
    where: { id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.isPublic !== undefined ? { isPublic: body.isPublic } : {}),
    },
  });
  return NextResponse.json({ playlist });
});
