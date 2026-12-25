"use client";

// Every open window at once. The windows themselves move: each flies from where it stands to a place in the grid and
// back again (Window.tsx, `slot`), so nothing is copied and nothing is blurred. This file works out the places, and
// draws what lies under the windows (a shade over the desktop) and over them (their names, the ring, Close).

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useMemo, type RefObject } from "react";
import { apps, type AppId } from "@/content";
import { useOS, type Win } from "@/store";
import { AppIcon } from "./Apps";
import { Sym } from "./symbols";
import { M } from "./ui";
import { frameOf, type Slot } from "./Window";
import { DOCK_SPACE } from "./windowMotion";

type Place = Slot & { w: number; h: number };
const GAP = 36;
const NAME = 34;

// Rows of windows, all at one scale, each about where it was: the rows are cut from top to bottom and each row runs
// left to right. The number of rows is whichever lets them be largest.
function layout(windows: Win[], W: number, H: number): Map<AppId, Place> {
  const all = windows
    .filter((w) => !w.min)
    .map((w) => ({ id: w.id, ...(w.max ? { left: 0, top: 0, w: W, h: H - DOCK_SPACE } : (frameOf(w.id) ?? { left: 0, top: 0, w: 600, h: 400 })) }));
  const out = new Map<AppId, Place>();
  if (!all.length) return out;
  const box = { x: 48, y: 28, w: W - 96, h: H - DOCK_SPACE - 28 - 12 };
  const byY = [...all].sort((a, b) => a.top + a.h / 2 - (b.top + b.h / 2) || a.left - b.left);
  let best: { s: number; rows: (typeof all)[] } | null = null;
  for (let n = 1; n <= all.length; n++) {
    const rows: (typeof all)[] = [];
    for (let i = 0, k = 0; k < n; k++) {
      const take = Math.ceil((all.length - i) / (n - k));
      rows.push(byY.slice(i, i + take).sort((a, b) => a.left + a.w / 2 - (b.left + b.w / 2)));
      i += take;
    }
    const s = Math.min(
      0.8,
      ...rows.map((r) => (box.w - GAP * (r.length - 1)) / r.reduce((t, w) => t + w.w, 0)),
      (box.h - n * NAME - GAP * 0.5 * (n - 1)) / rows.reduce((t, r) => t + Math.max(...r.map((w) => w.h)), 0),
    );
    if (!best || s > best.s) best = { s, rows };
  }
  const { s, rows } = best!;
  const tall = rows.map((r) => Math.max(...r.map((w) => w.h)) * s);
  let y = box.y + (box.h - tall.reduce((a, b) => a + b, 0) - rows.length * NAME - GAP * 0.5 * (rows.length - 1)) / 2;
  rows.forEach((r, i) => {
    let x = box.x + (box.w - r.reduce((t, w) => t + w.w * s, 0) - GAP * (r.length - 1)) / 2;
    for (const w of r) {
      out.set(w.id, { cx: x + (w.w * s) / 2, cy: y + tall[i] / 2, s, w: w.w * s, h: w.h * s });
      x += w.w * s + GAP;
    }
    y += tall[i] + NAME + GAP * 0.5;
  });
  return out;
}

export function useSlots(area: RefObject<HTMLDivElement | null>): Map<AppId, Place> | null {
  const on = useOS((s) => s.overlay === "mission");
  const windows = useOS((s) => s.windows);
  return useMemo(() => (on ? layout(windows, area.current?.clientWidth ?? window.innerWidth, area.current?.clientHeight ?? window.innerHeight - 24) : null), [on, windows, area]);
}

export function Overview({ slots }: { slots: Map<AppId, Place> | null }) {
  const { setOverlay, open, close } = useOS.getState();
  const leave = () => setOverlay(null);
  return (
    <>
      <AnimatePresence>
        {slots && <motion.div key="shade" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: M.fade }} transition={M.fade} className="absolute inset-x-0 -top-[24px] bottom-0 z-[5] bg-black/40" />}
      </AnimatePresence>
      {slots && (
        <div role="dialog" aria-label="All windows" data-overview="" className="absolute inset-0 z-[100000]" onPointerDown={(e) => e.target === e.currentTarget && leave()}>
          {!slots.size && <p className="pointer-events-none absolute inset-x-0 top-[38%] text-center text-[15px] font-medium text-white/80">No open windows</p>}
          {[...slots].map(([id, p]) => (
            <motion.div key={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...M.fade, delay: 0.12 }} className="group absolute" style={{ left: p.cx - p.w / 2, top: p.cy - p.h / 2, width: p.w, height: p.h }}>
              <button
                type="button"
                aria-label={`Show ${apps[id].title}`}
                onClick={() => {
                  leave();
                  open(id);
                }}
                className="absolute inset-0 outline-none transition-shadow duration-100 focus-visible:shadow-[0_0_0_4px_var(--accent)] hov:hover:shadow-[0_0_0_4px_var(--accent)]"
                style={{ borderRadius: 20 * p.s }}
              />
              <span className="pointer-events-none absolute inset-x-0 top-full mt-2 flex items-center justify-center gap-1.5 text-[13px] font-medium text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]">
                <AppIcon id={id} size={20} flat />
                <span className="truncate">{apps[id].title}</span>
              </span>
              <button
                type="button"
                aria-label={`Close ${apps[id].title}`}
                onClick={() => close(id)}
                className="press absolute -left-2.5 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-ink opacity-0 shadow-[var(--shadow-2)] transition-opacity duration-100 focus-visible:opacity-100 hov:group-hover:opacity-100"
              >
                <Sym icon={X} size={11} weight="bold" />
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </>
  );
}
