/**
 * Comparaison approximative de deux morceaux quand l'ISRC n'est pas disponible
 * (iTunes Search, plateformes sans ISRC). Volontairement prudente : en cas de
 * doute, on ne crée pas de lien.
 */

export function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ") // (feat. …), [Remastered]
    .replace(/\s-\s.*$/, " ") // « Titre - Radio Edit »
    .replace(/\bfeat\.?.*$|\bft\.?.*$/, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function artistsOf(s: string) {
  return s
    .split(/&| et | and | x |,|;/i)
    .map((a) => normalize(a))
    .filter((a) => a.length > 1);
}

export function isSameSong(
  a: { title: string; artist: string; duration: number },
  b: { title: string; artist: string; duration: number }
) {
  const ta = normalize(a.title);
  const tb = normalize(b.title);
  if (!ta || !tb || (ta !== tb && !ta.startsWith(tb) && !tb.startsWith(ta))) return false;

  const na = normalize(a.artist);
  const nb = normalize(b.artist);
  const artistOk =
    na === nb || na.includes(nb) || nb.includes(na) || artistsOf(a.artist).some((x) => nb.includes(x));
  if (!artistOk) return false;

  // Tolérance de 5 s sur la durée quand les deux sont connues
  if (a.duration > 0 && b.duration > 0 && Math.abs(a.duration - b.duration) > 5) return false;
  return true;
}
