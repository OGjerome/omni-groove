import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/playlists/[id]/share/regenerate — Nouveau lien de partage
// L'ancien lien cesse immédiatement de fonctionner.
export const POST = withErrors(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  await requirePlaylistOwner(id);
  const playlist = await prisma.playlist.update({
    where: { id },
    data: { shareToken: randomUUID() },
    select: { shareToken: true },
  });
  return NextResponse.json({ shareToken: playlist.shareToken });
});
