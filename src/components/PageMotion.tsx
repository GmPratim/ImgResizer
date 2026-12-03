import { useEffect, useRef } from "react";

const spacing = 14;
const radius = 100;

export default function PageMotion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const overlay = canvas.parentElement;
    const source = canvas.closest(".resizer-page")?.querySelector(".source-section");

    // Cut the preview panel out of both the dot grid and the pointer glow.
    function clipSourcePanel() {
      if (!overlay || !source) return;
      const { left, top, right, bottom } = source.getBoundingClientRect();
      overlay.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0,
        ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px,
        ${left}px ${bottom}px, ${left}px ${top}px, 0 0)`;
    }

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const pixels = new Map<string, { homeX: number; homeY: number; x: number; y: number; light: number }>();
    let pointerX = 0;
    let pointerY = 0;
    let active = false;
    let glow = 0;
    let request = 0;
    let lastTime = 0;

    function draw(time: number) {
      request = 0;
      const step = reduced.matches ? 1 : 1 - Math.exp(-Math.min(48, lastTime ? time - lastTime : 16) / 56);
      lastTime = time;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      const goal = active ? 1 : 0;
      glow += (goal - glow) * step;
      if (Math.abs(goal - glow) < 0.005) glow = goal;
      let moving = glow !== goal;
      if (glow > 0) {
        const halo = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, radius);
        halo.addColorStop(0, `rgba(217, 235, 128, ${0.19 * glow})`);
        halo.addColorStop(1, "rgba(217, 235, 128, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(pointerX - radius, pointerY - radius, radius * 2, radius * 2);
      }
      ctx.fillStyle = "#e8f69e";
      for (const [key, pixel] of pixels) {
        const dx = pointerX - pixel.homeX;
        const dy = pointerY - pixel.homeY;
        const weight = active ? Math.max(0, 1 - Math.hypot(dx, dy) / radius) : 0;
        const pull = reduced.matches ? 0 : weight * 0.88;
        const x = pixel.homeX + dx * pull;
        const y = pixel.homeY + dy * pull;
        pixel.x += (x - pixel.x) * step;
        pixel.y += (y - pixel.y) * step;
        pixel.light += (weight - pixel.light) * step;
        if (!weight && pixel.light < 0.005) {
          pixels.delete(key);
          continue;
        }
        const size = 1 + pixel.light * 1.8;
        ctx.globalAlpha = pixel.light * 0.86;
        ctx.fillRect(pixel.x - size / 2, pixel.y - size / 2, size, size);
        if (Math.abs(x - pixel.x) + Math.abs(y - pixel.y) > 0.08 || Math.abs(weight - pixel.light) > 0.003) moving = true;
      }
      ctx.globalAlpha = 1;
      if (moving) request = requestAnimationFrame(draw);
      else lastTime = 0;
    }

    function invalidate() {
      if (!request) request = requestAnimationFrame(draw);
    }

    function leave() {
      active = false;
      invalidate();
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch") {
        if (active) leave();
        return;
      }
      pointerX = event.clientX;
      pointerY = event.clientY;
      active = true;
      // Only keep grid points within reach, plus any still returning home.
      const startX = Math.ceil((pointerX - radius) / spacing) * spacing;
      const startY = Math.ceil((pointerY - radius) / spacing) * spacing;
      for (let x = startX; x <= pointerX + radius; x += spacing) {
        for (let y = startY; y <= pointerY + radius; y += spacing) {
          const key = `${x},${y}`;
          if (!pixels.has(key)) pixels.set(key, { homeX: x, homeY: y, x, y, light: 0 });
        }
      }
      invalidate();
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      invalidate();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const layoutObserver = new ResizeObserver(clipSourcePanel);
    if (source) layoutObserver.observe(source);
    if (overlay) layoutObserver.observe(overlay);
    clipSourcePanel();
    window.addEventListener("scroll", clipSourcePanel, { capture: true, passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("pointercancel", leave);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", leave);
    reduced.addEventListener("change", invalidate);
    return () => {
      observer.disconnect();
      layoutObserver.disconnect();
      window.removeEventListener("scroll", clipSourcePanel, true);
      cancelAnimationFrame(request);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointercancel", leave);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", leave);
      reduced.removeEventListener("change", invalidate);
    };
  }, []);

  return (
    <div className="page-motion" aria-hidden="true">
      <div className="motion-grid" />
      <canvas className="pointer-particles" ref={canvasRef} />
    </div>
  );
}
