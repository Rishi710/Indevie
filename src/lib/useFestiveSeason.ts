"use client";

import { useEffect, useState } from "react";
import { isFestiveSeason } from "./season";

/**
 * Checked in the browser after the page loads, not while it is built: pages are cached, so a
 * server-side date check would keep showing decorations after the season ends.
 */
export function useFestiveSeason(): boolean {
  const [isFestive, setIsFestive] = useState(false);
  useEffect(() => setIsFestive(isFestiveSeason()), []);
  return isFestive;
}
