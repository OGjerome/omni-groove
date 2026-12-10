/** Informations publiques du service, affichées dans l'aide et les pages légales. */
export const SITE = {
  name: "OmniGroove",
  /** À définir dans Vercel : NEXT_PUBLIC_SUPPORT_EMAIL */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null,
  publisher: "Équipe OmniGroove, projet étudiant (M2 Open Innovation)",
  host: "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
  retentionMonths: 24,
  updatedAt: "10 décembre 2026",
};
