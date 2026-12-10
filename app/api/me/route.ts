import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseBody, withErrors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { preferencesSchema, resolvePreferences } from "@/lib/preferences";

// GET /api/me — profil, plan, préférences et plateformes connectées
export const GET = withErrors(async () => {
  const { user } = await requireUser();
  const accounts = await prisma.account.findMany({
    where: { userId: user.id },
    select: { provider: true, providerAccountId: true, expires_at: true, updatedAt: true },
  });
  const playlistCount = await prisma.playlist.count({ where: { ownerId: user.id } });

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
      plan: user.plan,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      preferences: resolvePreferences(user.preferences),
    },
    accounts,
    playlistCount,
  });
});

const patchSchema = z.object({
  name: z.string().trim().min(1, "Le nom ne peut pas être vide").max(80).optional(),
  preferences: preferencesSchema.optional(),
});

// PATCH /api/me — modifier le nom affiché et les préférences
export const PATCH = withErrors(async (request: Request) => {
  const { user } = await requireUser();
  const body = await parseBody(request, patchSchema);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.preferences !== undefined ? { preferences: body.preferences } : {}),
    },
  });

  return NextResponse.json({
    user: {
      id: updated.id,
      name: updated.name,
      preferences: resolvePreferences(updated.preferences),
    },
  });
});

// DELETE /api/me — droit à l'effacement : supprime le compte et toutes ses données
// (cascade sur playlists, comptes OAuth liés et morceaux de playlists)
export const DELETE = withErrors(async () => {
  const { user } = await requireUser();
  await prisma.user.delete({ where: { id: user.id } });
  return NextResponse.json({ success: true });
});
