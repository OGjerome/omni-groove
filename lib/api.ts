import { NextResponse } from "next/server";

/** Erreur HTTP « métier » levée par les helpers et convertie en réponse JSON. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
  }
}

export function jsonError(status: number, error: string, code?: string) {
  return NextResponse.json(code ? { error, code } : { error }, { status });
}

/**
 * Enveloppe un handler de route : toute ApiError devient une réponse JSON
 * propre, toute autre erreur une 500 sans fuite de détails internes.
 */
export function withErrors<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>
) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof ApiError) {
        return jsonError(err.status, err.message, err.code);
      }
      console.error("Erreur API non gérée:", err);
      return jsonError(500, "Erreur interne du serveur");
    }
  };
}

/**
 * Lit et valide le body JSON d'une requête avec un schéma zod.
 * Lève une ApiError 400 avec le premier message d'erreur lisible.
 */
export async function parseBody<T>(
  request: Request,
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }
): Promise<T> {
  const raw = await request.json().catch(() => {
    throw new ApiError(400, "Corps de requête JSON invalide");
  });
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path?.length ? `${issue.path.join(".")} : ` : "";
    throw new ApiError(400, `${where}${issue?.message ?? "Données invalides"}`, "VALIDATION_ERROR");
  }
  return result.data;
}
