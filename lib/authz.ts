import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";

/**
 * Renvoie l'utilisateur connecté (présent en base) ou lève 401.
 */
export async function requireUser() {
  const session = await auth();
  const id = session?.user?.id;
  const email = session?.user?.email;
  if (!session || (!id && !email)) {
    throw new ApiError(401, "Non autorisé");
  }

  // L'id est posé dans la session au login ; repli sur l'email pour les
  // sessions ouvertes avant cette version.
  const user = id
    ? await prisma.user.findUnique({ where: { id } })
    : await prisma.user.findUnique({ where: { email: email! } });
  if (!user) {
    throw new ApiError(401, "Utilisateur introuvable, veuillez vous reconnecter");
  }
  return { session, user };
}

/**
 * Vérifie que l'utilisateur connecté est propriétaire de la playlist.
 * - 404 si la playlist n'existe pas
 * - 403 si elle appartient à quelqu'un d'autre
 */
export async function requirePlaylistOwner(playlistId: string) {
  const { session, user } = await requireUser();

  const playlist = await prisma.playlist.findUnique({
    where: { id: playlistId },
    select: { id: true, ownerId: true, isPublic: true },
  });

  if (!playlist) {
    throw new ApiError(404, "Playlist introuvable");
  }
  if (playlist.ownerId !== user.id) {
    throw new ApiError(403, "Vous n'êtes pas le propriétaire de cette playlist");
  }

  return { session, user, playlist };
}
