"use client";

import { useEffect, useState } from "react";
import type { PlatformCode, PlatformStatus } from "@/lib/platforms";

/** Charge l'état des plateformes (fonctions activées, comptes liés). */
export function usePlatforms() {
  const [platforms, setPlatforms] = useState<PlatformStatus[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    fetch("/api/platforms")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPlatforms(d?.platforms ?? []))
      .catch(() => setPlatforms([]));
  }, [version]);

  const get = (code: PlatformCode) => platforms?.find((p) => p.code === code);
  /** Plateformes dont on calcule la disponibilité réelle */
  const matched = (platforms ?? []).filter((p) => p.matching).map((p) => p.code);
  return { platforms, get, matched, reload: () => setVersion((v) => v + 1) };
}
