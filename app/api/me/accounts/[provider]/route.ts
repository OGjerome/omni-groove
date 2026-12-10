import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";

type Ctx = { params: Promise<{ provider: string }> };

// DELETE /api/me/accounts/[provider] — Supprime le compte OAuth lié et ses tokens stockés.
// Le client déconnecte ensuite la session (Spotify est le moyen de connexion).
export const DELETE = withErrors(async (_request: Request, { params }: Ctx) => {
  const { provider } = await params;
  const { user } = await requireUser();
  const { count } = await prisma.account.deleteMany({ where: { userId: user.id, provider } });
  return NextResponse.json({ deleted: count });
});
