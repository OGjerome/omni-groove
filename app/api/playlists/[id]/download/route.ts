import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, withErrors } from "@/lib/api";
import { auth } from "@/auth";
import { FILE_TYPES, renderPlaylistFile, safeFilename, type FileFormat } from "@/lib/playlist-file";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/playlists/[id]/download?format=m3u|csv|json
// Accessible à la personne propriétaire, ou à tous si la playlist est publique.
export const GET = withErrors(async (request: Request, { params }: Ctx) => {
  const { id } = await params;
  const format = (new URL(request.url).searchParams.get("format") ?? "m3u") as FileFormat;
  if (!(format in FILE_TYPES)) throw new ApiError(400, "Format attendu : m3u, csv ou json");

  const playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      tracks: {
        orderBy: { position: "asc" },
        include: { track: { include: { links: { select: { platform: true, url: true } } } } },
      },
    },
  });
  if (!playlist) throw new ApiError(404, "Playlist introuvable");

  if (!playlist.isPublic) {
    const session = await auth();
    const userId = session?.user?.id;
    const owner = userId
      ? userId === playlist.ownerId
      : session?.user?.email
        ? (await prisma.user.findUnique({ where: { email: session.user.email } }))?.id === playlist.ownerId
        : false;
    if (!owner) throw new ApiError(session ? 403 : 401, "Cette playlist est privée");
  }

  const body = renderPlaylistFile(
    {
      title: playlist.title,
      description: playlist.description,
      tracks: playlist.tracks.map((t) => t.track),
    },
    format
  );

  return new NextResponse(body, {
    headers: {
      "Content-Type": FILE_TYPES[format],
      "Content-Disposition": `attachment; filename="${safeFilename(playlist.title)}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
});
