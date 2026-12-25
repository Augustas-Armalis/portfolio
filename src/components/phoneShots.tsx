"use client";

import { useLayoutEffect, useRef } from "react";
import type { AppId } from "@/content";

// Pictures of phone screens, for the places where iOS shows one that is no longer running: the cards of the app
// switcher, and the screen under the one being swiped back. A picture is a copy of the screen's own elements, so it is
// exact and sharp at any size, and nothing in it is alive: no script, no sound, no video, no focus.
export type Shot = { el: HTMLElement; scrolls: [number, number, number][] };

export function takeShot(view: HTMLElement | null): Shot | null {
  if (!view) return null;
  const el = view.cloneNode(true) as HTMLElement;
  const live = view.querySelectorAll<HTMLElement>("*");
  const copy = el.querySelectorAll<HTMLElement>("*");
  const scrolls: Shot["scrolls"] = [];
  const later: (() => void)[] = [];
  // a copy of what a canvas or a video is showing now
  const still = (from: HTMLCanvasElement | HTMLVideoElement, to: HTMLElement, w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    c.className = to.className;
    c.style.cssText = to.style.cssText;
    try {
      c.getContext("2d")?.drawImage(from, 0, 0, c.width, c.height);
    } catch {
      // a picture from another site cannot be copied: the space stays empty
    }
    later.push(() => to.replaceWith(c));
  };
  live.forEach((n, i) => {
    const m = copy[i];
    if (!m) return;
    if (n.scrollTop || n.scrollLeft) scrolls.push([i, n.scrollTop, n.scrollLeft]);
    if (n instanceof HTMLCanvasElement) still(n, m, n.width, n.height);
    else if (n instanceof HTMLVideoElement) still(n, m, n.videoWidth, n.videoHeight);
    else if (n instanceof HTMLIFrameElement) later.push(() => m.removeAttribute("src"));
    else if (m instanceof HTMLImageElement) {
      m.loading = "eager";
      m.decoding = "sync";
    }
    if (m.id) m.removeAttribute("id");
    m.removeAttribute("data-glass");
  });
  later.forEach((f) => f());
  return { el, scrolls };
}

// the last picture of each app, for its card
export const lastShots = new Map<AppId, Shot>();

export function ShotView({ shot, className = "" }: { shot: Shot; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const h = host.current;
    if (!h) return;
    h.replaceChildren(shot.el);
    const all = shot.el.querySelectorAll<HTMLElement>("*");
    shot.scrolls.forEach(([i, top, left]) => {
      const n = all[i];
      if (n) {
        n.scrollTop = top;
        n.scrollLeft = left;
      }
    });
  }, [shot]);
  return <div ref={host} inert aria-hidden data-shot="" className={`phone-shot pointer-events-none absolute inset-0 overflow-hidden ${className}`} />;
}
