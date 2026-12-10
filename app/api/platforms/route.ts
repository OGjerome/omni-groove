import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { getPlatformStatuses } from "@/lib/providers";

// GET /api/platforms — fonctions disponibles et comptes liés, par plateforme
export const GET = withErrors(async () => {
  const { user, session } = await requireUser();
  const spotifyConnected = Boolean(session.accessToken) && session.error !== "RefreshTokenError";
  return NextResponse.json({ platforms: await getPlatformStatuses(user.id, spotifyConnected) });
});
