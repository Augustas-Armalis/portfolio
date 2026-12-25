"use client";

import { useEffect, useRef, useState } from "react";
import { isUp, useOS, usePicture, type Win } from "@/store";
import { LiveWallpaper } from "./Apps";
import { reducedMotion } from "./ui";

// The picture under everything: a still, and over it, when the picture has one and the visitor wants it, a silent
// loop of the same view. The still is the loop's first frame, so the loop fades in over it without anything moving.
//
// The loop is only fetched once the session is up, and only runs while it can be seen: it stops under a zoomed (or
// otherwise covering) window, under Launchpad, in a phone app, behind the lock screen, while the display sleeps, in
// a hidden tab, and while the 3D scene has the screen. Locking sends it back to its first frame, which is the
// picture the lock screen shows, so unlocking has nothing to jump from.
export function Wallpaper() {
  const pic = usePicture();
  return (
    <div className="wp-photo wp-moving absolute inset-0 overflow-hidden" style={pic.live ? undefined : { backgroundImage: `url(${pic.src})` }} aria-hidden>
      {pic.live ? <LiveWallpaper /> : pic.loopSrc && <Loop key={pic.loopSrc} src={pic.loopSrc} />}
    </div>
  );
}

// whether one window hides (all but a sliver of) the desktop
function covered(windows: Win[]) {
  const area = document.getElementById("os-window-layer")?.getBoundingClientRect();
  if (!area) return false;
  return windows.some((w) => {
    if (w.min) return false;
    const r = document.querySelector(`[data-win="${w.id}"]`)?.getBoundingClientRect();
    if (!r) return false;
    const x = Math.min(r.right, area.right) - Math.max(r.left, area.left);
    const y = Math.min(r.bottom, area.bottom) - Math.max(r.top, area.top);
    return x > 0 && y > 0 && (x * y) / (area.width * area.height) > 0.86;
  });
}

function Loop({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const moves = useOS((s) => s.wallpaperMoves);
  const calm = useOS((s) => s.reduceEffects);
  const up = useOS(isUp);
  const locked = useOS((s) => s.locked);
  const away = useOS((s) => s.sleeping || s.restarting || s.overlay === "apps" || !!s.phoneApp || s.phoneSwitcher);
  // (watched, not read once: the setting can change while the desktop is open)
  const [less, setLess] = useState(reducedMotion);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setLess(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const wanted = moves && !calm && !less;
  // fetched the first time the session is up, a moment after the desktop has arrived
  const [fetched, setFetched] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!wanted || !up || fetched) return;
    const t = window.setTimeout(() => setFetched(true), 900);
    return () => window.clearTimeout(t);
  }, [wanted, up, fetched]);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  // a window over the whole desktop: looked at when the windows change or a drag ends, once they have settled
  const [under, setUnder] = useState(false);
  useEffect(() => {
    let t = 0;
    const look = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => setUnder(covered(useOS.getState().windows)), 480);
    };
    look();
    const stop = useOS.subscribe((s, was) => s.windows !== was.windows && look());
    window.addEventListener("pointerup", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      window.clearTimeout(t);
      stop();
      window.removeEventListener("pointerup", look);
      window.removeEventListener("resize", look);
    };
  }, []);
  const play = fetched && wanted && up && !away && !hidden && !under;
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // (a browser may refuse, in low power mode for one: then the still is the picture)
    if (play) v.play().catch(() => setShown(false));
    else v.pause();
  }, [play]);
  useEffect(() => {
    if (!locked) return;
    // once the lock screen has covered it
    const t = window.setTimeout(() => ref.current && (ref.current.currentTime = 0), 400);
    return () => window.clearTimeout(t);
  }, [locked]);
  if (!fetched) return null;
  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      playsInline
      preload="auto"
      disablePictureInPicture
      tabIndex={-1}
      onPlaying={() => setShown(true)}
      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out"
      style={{ opacity: shown && wanted ? 1 : 0 }}
    />
  );
}
