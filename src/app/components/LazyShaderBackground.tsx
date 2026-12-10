"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// Client-only: React Three Fiber can't render on the server.
const ShaderBackground = dynamic(() => import("./ShaderBackground"), { ssr: false });

// Time for the WebGL canvas to draw its first frames before it is revealed.
const FADE_IN_DELAY_MS = 500;

/**
 * Animated shader gradient. A still gradient in the same colours is painted with the page, the
 * shader's script starts loading straight away, and the animation fades in over the still one so
 * there is no blank moment or sudden swap.
 */
export default function LazyShaderBackground() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Start the countdown once the shader's script has arrived.
    import("./ShaderBackground").then(() => {
      timer = setTimeout(() => setIsVisible(true), FADE_IN_DELAY_MS);
    });
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(135deg, #6b3517 0%, #705138 50%, #dbba95 100%)" }}
      />
      <div className={`absolute inset-0 transition-opacity duration-1000 ${isVisible ? "opacity-100" : "opacity-0"}`}>
        <ShaderBackground />
      </div>
    </>
  );
}
