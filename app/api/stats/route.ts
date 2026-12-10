import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { getUserStats } from "@/lib/stats";

// GET /api/stats — statistiques de l'utilisateur connecté
export const GET = withErrors(async () => {
  const { user } = await requireUser();
  return NextResponse.json(await getUserStats(user.id));
});
