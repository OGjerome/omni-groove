import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Chiffrement AES-256-GCM des tokens OAuth stockés en base.
 * Clé : variable d'environnement TOKEN_ENCRYPTION_KEY (n'importe quelle chaîne
 * longue et aléatoire, ex. `openssl rand -base64 32`), dérivée en 32 octets.
 * Format stocké : "v1:<iv>:<tag>:<données>" en base64url.
 */

const PREFIX = "v1";

function getKey(): Buffer | null {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) return null;
  return createHash("sha256").update(raw).digest();
}

export function isEncryptionConfigured() {
  return Boolean(process.env.TOKEN_ENCRYPTION_KEY);
}

export function encrypt(plain: string): string {
  const key = getKey();
  if (!key) throw new Error("TOKEN_ENCRYPTION_KEY manquant");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(":");
}

export function decrypt(payload: string): string {
  const key = getKey();
  if (!key) throw new Error("TOKEN_ENCRYPTION_KEY manquant");
  const [prefix, iv, tag, data] = payload.split(":");
  if (prefix !== PREFIX || !iv || !tag || !data) throw new Error("Format chiffré invalide");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

/** Chiffre si une clé est configurée, sinon renvoie null (on ne stocke jamais en clair). */
export function encryptOrNull(value: string | null | undefined): string | null {
  if (!value || !isEncryptionConfigured()) return null;
  return encrypt(value);
}
