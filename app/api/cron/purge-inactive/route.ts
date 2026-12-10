import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SITE } from "@/lib/site";

/** Durée de conservation des comptes inactifs (voir la politique de confidentialité). */
const INACTIVITY_MONTHS = SITE.retentionMonths;

// GET /api/cron/purge-inactive — appelé par Vercel Cron (voir vercel.json)
// Supprime les comptes sans connexion depuis INACTIVITY_MONTHS mois.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const limit = new Date();
  limit.setMonth(limit.getMonth() - INACTIVITY_MONTHS);

  const { count } = await prisma.user.deleteMany({
    where: {
      OR: [
        { lastLoginAt: { lt: limit } },
        // Comptes créés avant le suivi des connexions
        { lastLoginAt: null, updatedAt: { lt: limit } },
      ],
    },
  });

  console.log(`Purge RGPD : ${count} compte(s) inactif(s) supprimé(s)`);
  return NextResponse.json({ deleted: count, before: limit.toISOString() });
}
