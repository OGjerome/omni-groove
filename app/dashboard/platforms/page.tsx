"use client";

import { Suspense } from "react";
import Platforms from "@/components/platforms";

export default function PlatformsPage() {
  return (
    <Suspense fallback={null}>
      <Platforms />
    </Suspense>
  );
}
