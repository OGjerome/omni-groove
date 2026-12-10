import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { encryptOrNull } from "@/lib/crypto";
import { exchangeTidalCode, tidalRedirectUri } from "@/lib/providers/tidal";

const COOKIE = "tidal_oauth";

// GET /api/connect/tidal/callback — retour de TIDAL : échange du code et
// enregistrement du compte lié (jetons chiffrés).
export async function GET(request: Request) {
  const url = new URL(request.url);
  const back = (status: string) => {
    const res = NextResponse.redirect(new URL(`/dashboard/platforms?tidal=${status}`, url.origin));
    res.cookies.delete({ name: COOKIE, path: "/api/connect/tidal" });
    return res;
  };

  try {
    const { user } = await requireUser();
    const cookie = request.headers.get("cookie")?.match(new RegExp(`${COOKIE}=([^;]+)`))?.[1];
    const [state, verifier] = decodeURIComponent(cookie ?? "").split(".");
    const code = url.searchParams.get("code");
    if (!code || !state || !verifier || url.searchParams.get("state") !== state) return back("error");

    const tokens = await exchangeTidalCode(code, verifier, tidalRedirectUri(url.origin));
    const providerAccountId = String(tokens.user_id ?? tokens.user?.userId ?? user.id);
    const data = {
      userId: user.id,
      access_token: encryptOrNull(tokens.access_token),
      refresh_token: encryptOrNull(tokens.refresh_token),
      expires_at: Math.floor(Date.now() / 1000) + tokens.expires_in,
      scope: tokens.scope ?? null,
    };
    await prisma.account.upsert({
      where: { provider_providerAccountId: { provider: "tidal", providerAccountId } },
      update: data,
      create: { ...data, type: "oauth", provider: "tidal", providerAccountId },
    });
    return back("connected");
  } catch (err) {
    console.error("Liaison TIDAL:", err);
    return back("error");
  }
}
