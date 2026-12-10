import { z } from "zod";

export const preferencesSchema = z.object({
  notifications: z
    .object({
      email: z.boolean(),
      export: z.boolean(),
      weekly: z.boolean(),
    })
    .partial()
    .default({}),
  privacy: z
    .object({
      /** Playlists créées en public par défaut */
      publicByDefault: z.boolean(),
      /** Partage anonyme des statistiques d'usage */
      shareStats: z.boolean(),
    })
    .partial()
    .default({}),
  exportFormat: z.enum(["m3u", "csv", "json"]).optional(),
});

export type Preferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: Required<{
  notifications: { email: boolean; export: boolean; weekly: boolean };
  privacy: { publicByDefault: boolean; shareStats: boolean };
  exportFormat: "m3u" | "csv" | "json";
}> = {
  notifications: { email: true, export: true, weekly: false },
  privacy: { publicByDefault: false, shareStats: false },
  exportFormat: "m3u",
};

/** Fusionne les préférences stockées avec les valeurs par défaut. */
export function resolvePreferences(stored: unknown) {
  const parsed = preferencesSchema.safeParse(stored ?? {});
  const p = parsed.success ? parsed.data : { notifications: {}, privacy: {} };
  return {
    notifications: { ...DEFAULT_PREFERENCES.notifications, ...p.notifications },
    privacy: { ...DEFAULT_PREFERENCES.privacy, ...p.privacy },
    exportFormat: p.exportFormat ?? DEFAULT_PREFERENCES.exportFormat,
  };
}
