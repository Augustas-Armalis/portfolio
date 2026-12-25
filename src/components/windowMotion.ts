// How a window travels and how it zooms: shared by app windows (Window.tsx) and Quick Look (LookWindow.tsx).
//
// Both are springs on motion values that start from wherever the last one had got to, at the speed it was going, so
// either can be sent somewhere else in the middle of a move.

import { animate, useMotionValue, useTransform, type AnimationPlaybackControls } from "motion/react";
import { useLayoutEffect, useRef, type RefObject } from "react";
import type { Box } from "./origin";
import { M, reducedMotion } from "./ui";
import type { Rect } from "./windowFrame";

export const MENUBAR = 24;
export const DOCK_SPACE = 92;

/** From a window's own centre to a box on screen, at the size of the thing there. `r` is the frame in the window layer. */
export const towards = (b: Box | null, r: Rect) =>
  b ? { x: b.x + b.w / 2 - (r.left + r.w / 2), y: b.y + b.h / 2 - (MENUBAR + r.top + r.h / 2), s: Math.min(0.9, Math.max(0.05, b.w / r.w)) } : { x: 0, y: 0, s: 0.94 };

/** Between here and somewhere else: what opened it, its Dock icon, its place in the overview. */
export function useFlight() {
  const flyer = useRef<HTMLDivElement>(null);
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const ts = useMotionValue(1);
  const op = useMotionValue(0);
  const flights = useRef<AnimationPlaybackControls[]>([]);
  const from = (p: { x: number; y: number; s: number }) => {
    if (reducedMotion()) return;
    tx.jump(p.x);
    ty.jump(p.y);
    ts.jump(p.s);
  };
  const fly = (to: { x: number; y: number; s: number; o: number }, how: object, fade: object, done?: () => void) => {
    flights.current.forEach((f) => f.stop());
    const el = flyer.current;
    if (reducedMotion()) {
      // less motion: no travelling, it fades where it stands (the overview still has to put windows somewhere)
      if (to.o) {
        tx.jump(to.x);
        ty.jump(to.y);
        ts.jump(to.s);
      }
      flights.current = [animate(op, to.o, { ...M.out, onComplete: done })];
      return;
    }
    if (el) el.style.willChange = "transform, opacity";
    let left = 4;
    const land = () => {
      if (--left) return;
      // back to an ordinary layer: its text is drawn again at full sharpness
      if (el) el.style.willChange = "";
      done?.();
    };
    flights.current = [
      animate(tx, to.x, { ...how, onComplete: land }),
      animate(ty, to.y, { ...how, onComplete: land }),
      animate(ts, to.s, { ...how, onComplete: land }),
      animate(op, to.o, { ...fade, onComplete: land }),
    ];
  };
  return { flyer, from, fly, style: { x: tx, y: ty, scale: ts, opacity: op } };
}

/**
 * Zoom: the window takes its new frame at once and a transform carries it there from the old one. Call `mark()` just
 * before the frame changes; the move starts when `dep` does. `inner` undoes the uneven part of the scale, so the
 * content is never stretched: it covers the window at one even scale the whole way.
 */
export function useZoom(outer: RefObject<HTMLElement | null>, dep: unknown) {
  const box = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scaleX = useMotionValue(1);
  const scaleY = useMotionValue(1);
  const cx = useTransform([scaleX, scaleY], ([a, b]: number[]) => Math.max(a, b) / a);
  const cy = useTransform([scaleX, scaleY], ([a, b]: number[]) => Math.max(a, b) / b);
  const before = useRef<{ r: DOMRect; v: [number, number, number, number] } | null>(null);
  const mark = () => {
    const el = box.current;
    if (!el) return;
    before.current = { r: el.getBoundingClientRect(), v: [x.getVelocity(), y.getVelocity(), scaleX.getVelocity() * el.offsetWidth, scaleY.getVelocity() * el.offsetHeight] };
  };
  useLayoutEffect(() => {
    const a = before.current;
    const o = outer.current;
    before.current = null;
    if (!a || !o || reducedMotion()) return;
    const b = o.getBoundingClientRect();
    if (!b.width || !b.height) return;
    x.jump(a.r.left - b.left);
    y.jump(a.r.top - b.top);
    scaleX.jump(a.r.width / b.width);
    scaleY.jump(a.r.height / b.height);
    animate(x, 0, { ...M.ui, velocity: a.v[0] });
    animate(y, 0, { ...M.ui, velocity: a.v[1] });
    animate(scaleX, 1, { ...M.ui, velocity: a.v[2] / b.width });
    animate(scaleY, 1, { ...M.ui, velocity: a.v[3] / b.height });
  }, [dep, outer, x, y, scaleX, scaleY]);
  return { box, mark, style: { x, y, scaleX, scaleY, originX: 0, originY: 0 }, inner: { scaleX: cx, scaleY: cy, originX: 0, originY: 0 } };
}

/** Write a frame straight to the element, without React. */
export const paintFrame = (o: HTMLElement | null, r: Rect) => {
  if (!o) return;
  o.style.left = `${r.left}px`;
  o.style.top = `${r.top}px`;
  o.style.width = `${r.w}px`;
  o.style.height = `${r.h}px`;
};
