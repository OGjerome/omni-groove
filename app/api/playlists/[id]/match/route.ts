import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { requirePlaylistOwner } from "@/lib/authz";
import { completeLinks } from "@/lib/matching";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/playlists/[id]/match — relance la recherche des morceaux sur
// toutes les plateformes (utile pour Apple Music, traité par petits lots).
export const POST = withErrors(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  const { session } = await requirePlaylistOwner(id);
  const matching = await completeLinks(id, { spotifyToken: session.accessToken });
  return NextResponse.json({ matching });
});
