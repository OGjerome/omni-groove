import { z } from "zod";

export const LIMITS = {
  title: 100,
  description: 500,
  tracksPerPlaylist: 500,
  searchQuery: 200,
} as const;

export const ISRC_RE = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

export const trackInputSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    artist: z.string().trim().min(1).max(300),
    album: z.string().trim().max(300).optional().nullable(),
    duration: z.union([z.string().regex(/^\d{1,3}:\d{2}$/), z.number().int().min(0).max(86400)]),
    // Seules les URLs https sont conservées (les images par défaut locales sont ignorées)
    cover: z
      .string()
      .max(1000)
      .optional()
      .nullable()
      .transform((v) => (v && /^https:\/\//.test(v) ? v : null)),
    isrc: z
      .string()
      .trim()
      .toUpperCase()
      .regex(ISRC_RE, "ISRC invalide")
      .optional()
      .nullable(),
    spotifyId: z.string().regex(/^[A-Za-z0-9]{22}$/, "Identifiant Spotify invalide").optional().nullable(),
    deezerId: z.string().regex(/^\d{1,20}$/, "Identifiant Deezer invalide").optional().nullable(),
  })
  .refine((t) => t.spotifyId || t.deezerId, {
    message: "Chaque morceau doit avoir un identifiant Spotify ou Deezer",
  });

export type TrackInput = z.infer<typeof trackInputSchema>;

export const playlistCreateSchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis").max(LIMITS.title),
  description: z.string().trim().max(LIMITS.description).optional().nullable(),
  isPublic: z.boolean().optional(),
  tracks: z
    .array(trackInputSchema)
    .min(1, "Aucun morceau sélectionné")
    .max(LIMITS.tracksPerPlaylist, `${LIMITS.tracksPerPlaylist} morceaux maximum`),
});

export const playlistUpdateSchema = z
  .object({
    title: z.string().trim().min(1, "Le titre est requis").max(LIMITS.title).optional(),
    description: z.string().trim().max(LIMITS.description).optional().nullable(),
    isPublic: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Aucune modification fournie" });

export const addTracksSchema = z.object({
  tracks: z.array(trackInputSchema).min(1).max(LIMITS.tracksPerPlaylist),
});

export const reorderSchema = z.object({
  trackIds: z.array(z.string().min(1).max(64)).min(1).max(LIMITS.tracksPerPlaylist),
});

export const exportSchema = z.object({
  playlistId: z.string().min(1).max(64),
});

export const idParam = z.string().min(1).max(64);

export const searchQuerySchema = z.object({
  q: z.string().trim().max(LIMITS.searchQuery).default(""),
  artist: z.string().trim().max(100).optional(),
  album: z.string().trim().max(100).optional(),
  genre: z.string().trim().max(50).optional(),
  year: z
    .string()
    .trim()
    .regex(/^\d{4}(-\d{4})?$/, "Année attendue : 2020 ou 2010-2020")
    .optional(),
  platforms: z.string().max(50).optional(),
});
