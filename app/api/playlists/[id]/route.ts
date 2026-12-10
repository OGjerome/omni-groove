import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/api";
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
