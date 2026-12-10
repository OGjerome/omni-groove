import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { withErrors, ApiError } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { isEncryptionConfigured } from "@/lib/crypto";
import { isTidalConfigured, TIDAL_AUTHORIZE_URL, TIDAL_SCOPES, tidalRedirectUri } from "@/lib/providers/tidal";

const COOKIE = "tidal_oauth";

// GET /api/connect/tidal — démarre la liaison du compte TIDAL (OAuth 2.1 + PKCE)
export const GET = withErrors(async (request: Request) => {
  await requireUser();
  if (!isTidalConfigured()) throw new ApiError(503, "TIDAL n'est pas configuré sur ce serveur.");
  if (!isEncryptionConfigured()) throw new ApiError(503, "Stockage sécurisé des jetons non configuré.");

  const origin = new URL(request.url).origin;
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(16).toString("base64url");

  const url = new URL(TIDAL_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: process.env.TIDAL_CLIENT_ID!,
    redirect_uri: tidalRedirectUri(origin),
    scope: TIDAL_SCOPES.join(" "),
    code_challenge_method: "S256",
    code_challenge: challenge,
    state,
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    secure: origin.startsWith("https"),
    sameSite: "lax",
    path: "/api/connect/tidal",
    maxAge: 600,
  });
  return res;
});
