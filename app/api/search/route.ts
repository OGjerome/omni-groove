import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { ApiError, withErrors } from "@/lib/api";
import { searchQuerySchema } from "@/lib/validation";
import { unifiedSearch } from "@/lib/search";
import type { ProviderId } from "@/lib/providers/types";

const ALL: ProviderId[] = ["spotify", "deezer"];

// GET /api/search?q=&artist=&album=&genre=&year=&platforms=spotify,deezer
// Recherche unifiée multi-plateformes, fusionnée par ISRC.
export const GET = withErrors(async (request: Request) => {
  const session = await auth();
  if (!session?.user) throw new ApiError(401, "Non autorisé");

  const raw = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = searchQuerySchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message ?? "Paramètres invalides");
  }
  const { platforms, ...filters } = parsed.data;

  if (!filters.q && !filters.artist && !filters.album) {
    return NextResponse.json({ tracks: [], warnings: [] });
  }

  const selected = platforms
    ? (platforms.split(",").filter((p) => (ALL as string[]).includes(p)) as ProviderId[])
    : ALL;

  const result = await unifiedSearch(filters, {
    spotifyToken: session.accessToken,
    platforms: selected.length ? selected : ALL,
  });

  return NextResponse.json(result);
});
