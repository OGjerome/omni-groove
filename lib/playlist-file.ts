/**
 * Génération de fichiers de playlist lisibles hors ligne (CDC : « liens ou
 * fichiers lisibles sur des lecteurs locaux »).
 */

export interface FileTrack {
  title: string;
  artist: string;
  album: string | null;
  duration: number; // secondes
  isrc: string;
  links: { platform: string; url: string }[];
}

export interface FilePlaylist {
  title: string;
  description: string | null;
  tracks: FileTrack[];
}

export type FileFormat = "m3u" | "csv" | "json";

const realIsrc = (isrc: string) => (isrc.includes(":") ? "" : isrc);
const urlOf = (t: FileTrack, platform: string) => t.links.find((l) => l.platform === platform)?.url ?? "";
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

/** M3U étendu : #EXTINF:durée,Artiste - Titre puis l'URL du morceau. */
export function toM3U(p: FilePlaylist) {
  const lines = ["#EXTM3U", `#PLAYLIST:${oneLine(p.title)}`];
  for (const t of p.tracks) {
    const url = urlOf(t, "SPOTIFY") || urlOf(t, "DEEZER") || urlOf(t, "TIDAL") || urlOf(t, "APPLE_MUSIC");
    lines.push(`#EXTINF:${t.duration},${oneLine(t.artist)} - ${oneLine(t.title)}`);
    if (t.album) lines.push(`#EXTALB:${oneLine(t.album)}`);
    lines.push(url || `# ${oneLine(t.artist)} - ${oneLine(t.title)}`);
  }
  return lines.join("\n") + "\n";
}

function csvCell(v: string | number) {
  let s = String(v);
  // Neutralise l'injection de formules dans les tableurs
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(p: FilePlaylist) {
  const header = ["position", "titre", "artiste", "album", "duree_s", "isrc", "spotify", "deezer", "tidal", "apple_music"];
  const rows = p.tracks.map((t, i) =>
    [i + 1, t.title, t.artist, t.album ?? "", t.duration, realIsrc(t.isrc), urlOf(t, "SPOTIFY"), urlOf(t, "DEEZER"), urlOf(t, "TIDAL"), urlOf(t, "APPLE_MUSIC")]
      .map(csvCell)
      .join(",")
  );
  // BOM pour qu'Excel lise correctement l'UTF-8
  return "﻿" + [header.join(","), ...rows].join("\n") + "\n";
}

export function toJSON(p: FilePlaylist) {
  return JSON.stringify(
    {
      title: p.title,
      description: p.description,
      tracks: p.tracks.map((t, i) => ({
        position: i + 1,
        title: t.title,
        artist: t.artist,
        album: t.album,
        durationSeconds: t.duration,
        isrc: realIsrc(t.isrc) || null,
        links: Object.fromEntries(t.links.map((l) => [l.platform.toLowerCase(), l.url])),
      })),
    },
    null,
    2
  );
}

export const FILE_TYPES: Record<FileFormat, string> = {
  m3u: "audio/x-mpegurl; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
};

export function renderPlaylistFile(p: FilePlaylist, format: FileFormat) {
  return format === "m3u" ? toM3U(p) : format === "csv" ? toCSV(p) : toJSON(p);
}

export function safeFilename(title: string) {
  const base = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9-_ ]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return base || "playlist";
}
