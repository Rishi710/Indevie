"use client";

import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number; // px per second
  phase: number; // where it is in its side-to-side sway
}

/**
 * Light snow drawn on one canvas over the page. Clicks pass through it, it pauses in background
 * tabs, and it doesn't run for visitors who have asked their device to reduce motion.
 */
export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let previous = 0;

    const newFlake = (y: number): Flake => ({
      x: Math.random() * width,
      y,
      radius: 1 + Math.random() * 2.4,
      speed: 20 + Math.random() * 35,
      phase: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Fewer flakes on small screens.
      const count = Math.min(90, Math.round(width / 16));
      flakes = Array.from({ length: count }, () => newFlake(Math.random() * height));
    };

    const draw = (time: number) => {
      const elapsed = Math.min((time - previous) / 1000, 0.05); // no jump after a pause
      previous = time;
      ctx.clearRect(0, 0, width, height);
      // Icy blue with a white centre, so flakes show on both white and red backgrounds.
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.strokeStyle = "rgba(140, 175, 215, 0.75)";
      ctx.lineWidth = 1;
      for (let i = 0; i < flakes.length; i++) {
        const flake = flakes[i];
        flake.y += flake.speed * elapsed;
        flake.phase += elapsed;
        flake.x += Math.sin(flake.phase) * 12 * elapsed;
        if (flake.y > height + 5) flakes[i] = newFlake(-5);
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    };

    resize();
    previous = performance.now();
    frame = requestAnimationFrame(draw); // browsers stop calling this while the tab is hidden
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}
