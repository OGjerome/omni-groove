import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { getAppleDeveloperToken } from "@/lib/providers/apple";

// GET /api/apple/developer-token — jeton développeur pour MusicKit JS
// (nécessaire pour demander l'autorisation Apple Music dans le navigateur).
export const GET = withErrors(async () => {
  await requireUser();
  return NextResponse.json(
    { token: await getAppleDeveloperToken(), app: { name: "OmniGroove", build: "1.0.0" } },
    { headers: { "Cache-Control": "private, max-age=3600" } }
  );
});
