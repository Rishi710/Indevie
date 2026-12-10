"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// Client-only: React Three Fiber can't render on the server.
const ShaderBackground = dynamic(() => import("./ShaderBackground"), { ssr: false });

/**
 * The animated gradient pulls in about 1 MB of WebGL script. A plain brand-colour gradient is shown
 * straight away, and the animated version only loads once the browser is idle, never on data-saver
 * connections or for visitors who prefer reduced motion.
 */
export default function LazyShaderBackground() {
  const [showAnimated, setShowAnimated] = useState(false);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Wait for the page itself to finish loading, then a beat more, then use idle time.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;
    const start = () => setShowAnimated(true);
    const scheduleStart = () => {
      timer = setTimeout(() => {
        if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(start, { timeout: 2500 });
        else start();
      }, 1200);
    };

    if (document.readyState === "complete") scheduleStart();
    else window.addEventListener("load", scheduleStart, { once: true });

    return () => {
      window.removeEventListener("load", scheduleStart);
      if (timer) clearTimeout(timer);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
    };
  }, []);

  return (
    <>
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(135deg, #6b3517 0%, #705138 50%, #dbba95 100%)" }}
      />
      {showAnimated && <ShaderBackground />}
    </>
  );
}
