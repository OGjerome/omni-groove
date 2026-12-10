"use client";

/**
 * Autorisation Apple Music dans le navigateur avec MusicKit JS v3.
 * Le jeton utilisateur obtenu sert uniquement à l'export en cours : il n'est
 * pas stocké côté serveur.
 */

const SCRIPT = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";

interface MusicKitInstance {
  authorize(): Promise<string>;
}
interface MusicKitGlobal {
  configure(opts: { developerToken: string; app: { name: string; build: string } }): Promise<MusicKitInstance>;
  getInstance(): MusicKitInstance;
}

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal;
  }
}

let loading: Promise<MusicKitGlobal> | null = null;

function loadMusicKit(): Promise<MusicKitGlobal> {
  if (window.MusicKit) return Promise.resolve(window.MusicKit);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.dataset.webComponents = "";
    s.onerror = () => reject(new Error("Impossible de charger MusicKit"));
    document.addEventListener("musickitloaded", () => resolve(window.MusicKit!), { once: true });
    document.head.appendChild(s);
  });
  return loading;
}

export async function authorizeAppleMusic(): Promise<string> {
  const res = await fetch("/api/apple/developer-token");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Apple Music indisponible");
  const MusicKit = await loadMusicKit();
  const instance = await MusicKit.configure({ developerToken: data.token, app: data.app });
  const userToken = await instance.authorize();
  if (!userToken) throw new Error("Autorisation Apple Music refusée");
  return userToken;
}
