"use client";

// A desktop window. Four layers, so that no two motions ever write to the same transform:
//
//   frame   its place and size on the desktop (left, top, width, height), and the drag offset while it is moved
//   fly     where it is between here and somewhere else: what opened it, its Dock icon, its place in the overview
//   win     the zoom: the window takes its new frame at once and a transform carries it there from the old one
//   inner   undoes the uneven part of that scale, so a zooming window never stretches its own content
//
// Every one of these is a spring on motion values that starts from wherever the last one had got to, at the speed it
// was going: a window can be sent somewhere else in the middle of any move. React only hears about places a window
// comes to rest in, never about the way there.

import { animate, motion, useIsPresent, useMotionValue, usePresence, useTransform, type AnimationPlaybackControls } from "motion/react";
import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { apps, minSize, type AppId } from "@/content";
import { frontApp, isUp, useOS, type Win } from "@/store";
import { AppView } from "./Apps";
import { dockBox, homeOf, openedFrom, type Box } from "./origin";
import { Chrome, M, reducedMotion } from "./ui";
import { EDGES, EDGE_CURSOR, EDGE_ZONE, clampMove, pointerGesture, resizeRect, type Bounds, type Edge, type Rect } from "./windowFrame";

export const MENUBAR = 24;
export const DOCK_SPACE = 92;
// the welcome note's width: the first window stands beside it
export const NOTE_W = 300;
const MIN_W = 320;
const MIN_H = 220;
// how much of a title bar always stays in reach
const GRIP_X = 96;
const GRIP_Y = 36;

// ---------- frames: where every window is, and where a closed one was ----------
const frames = new Map<AppId, Rect>();
/** A new session starts with a clean desk. */
export const forgetFrames = () => frames.clear();
export const frameOf = (id: AppId): Rect | undefined => frames.get(id);

// All of it in view: where windows are put when they open, and after the screen changes size.
function fitIn(r: Rect, W: number, H: number, min = { w: MIN_W, h: MIN_H }): Rect {
  const b = { left: 12, top: 8, right: W - 12, bottom: H - DOCK_SPACE };
  const w = Math.max(Math.min(r.w, b.right - b.left), Math.min(min.w, b.right - b.left));
  const h = Math.max(Math.min(r.h, b.bottom - b.top), Math.min(min.h, b.bottom - b.top));
  return clampMove({ left: r.left, top: r.top, w, h }, b);
}
// Where a window may be dragged: anywhere, off the sides and down behind the Dock too, as long as its title bar can
// still be taken hold of. It never goes up under the menu bar.
function reach(r: Rect, W: number, H: number): Rect {
  return {
    ...r,
    left: Math.min(Math.max(r.left, GRIP_X - r.w), W - GRIP_X),
    top: Math.min(Math.max(r.top, 0), H - DOCK_SPACE - GRIP_Y),
  };
}

const small = ["piano", "about", "terminal", "game", "trash", "doom"];
// Where an app's window opens: where it was last time, else the middle (a touch above it, like macOS), else a step
// down and right of whatever already stands there.
function place(id: AppId, W: number, H: number): Rect {
  const min = minSize(id);
  const others = useOS.getState().windows.filter((w) => w.id !== id).flatMap((w) => frames.get(w.id) ?? []);
  const free = (r: Rect) => !others.some((o) => Math.abs(o.left - r.left) < 16 && Math.abs(o.top - r.top) < 16);
  const step = (r: Rect) => {
    // down and right by a title bar's worth; at the bottom or the right edge the next column starts from the top
    let at = fitIn(r, W, H, min);
    for (let i = 1; i < 40 && !free(at); i++) {
      const n = fitIn({ ...r, left: r.left + i * 28, top: r.top + i * 26 }, W, H, min);
      at = n.left < r.left + i * 28 || (n.top === at.top && n.left === at.left) ? fitIn({ ...r, left: 24 + ((i * 28) % Math.max(29, W - r.w - 48)), top: 8 + ((i * 26) % Math.max(27, H - DOCK_SPACE - r.h - 8)) }, W, H, min) : n;
    }
    return at;
  };
  const was = frames.get(id);
  if (was) return step(was);
  const size = apps[id].size ?? { w: 560, h: 420 };
  let w = Math.round(Math.min(size.w, (W - 24) * 0.88));
  const h = Math.round(Math.min(size.h, (H - DOCK_SPACE - 16) * 0.94));
  const first = !others.length && id === "records";
  // a touch tablet (iPadOS): an app opens nearly full screen, as iPad apps do, and can still be resized into a
  // window; the games and small tools keep their own size
  const tablet = window.matchMedia("(pointer: coarse)").matches && Math.min(window.innerWidth, window.innerHeight) >= 700;
  if (tablet && !first && !small.includes(id)) return fitIn({ left: 16, top: 8, w: Math.round(W - 32), h: Math.round(H - DOCK_SPACE - 20) }, W, H, min);
  // The window the desktop opens with sits beside the note, never over it: between the note and the column of
  // icons where there is room, between the note and the edge on a smaller screen (it gives up some width for
  // that, down to its two-column layout). Only a screen too narrow for both lets it take the middle.
  const room = W - (NOTE_W + 48) - 24;
  const clear = room - 116;
  const beside = first && room >= 640;
  const span = clear >= 640 ? clear : room;
  if (beside) w = Math.min(w, span);
  const x0 = beside ? NOTE_W + 48 + (span - w) / 2 : (W - w) / 2;
  return step({ left: Math.round(x0), top: Math.round((H - DOCK_SPACE - h) * 0.42), w, h });
}

// ---------- the keyboard belongs to the window in front ----------
const WindowApp = createContext<AppId | null>(null);
/** Whether this app has the keyboard: its window is in front and nothing is open over the desktop. On the phone the app on screen always has it. */
export function useHasKeys() {
  const id = useContext(WindowApp);
  return useCallback(() => {
    const s = useOS.getState();
    if (!isUp(s) || s.palette || s.overlay || s.sleeping) return false;
    return id === null || frontApp(s) === id;
  }, [id]);
}

const LIGHTS = [
  { k: "close", label: "Close", c: "#FF5F57", g: "M3 3l6 6M9 3l-6 6" },
  { k: "min", label: "Minimise", c: "#FEBC2E", g: "M2.5 6h7" },
  { k: "max", label: "Zoom", c: "#28C840", g: "M6 2.5v7M2.5 6h7" },
] as const;
const DESKTOP = { compact: false };

// The app itself never re-renders because its window moved, took the focus or changed size.
const Body = memo(function Body({ id }: { id: AppId }) {
  return (
    <WindowApp.Provider value={id}>
      <Chrome.Provider value={DESKTOP}>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <AppView id={id} />
        </div>
      </Chrome.Provider>
    </WindowApp.Provider>
  );
});

// a place in the window overview: the window's centre there (in the window layer) and its scale
export type Slot = { cx: number; cy: number; s: number };
const NOT_A_HANDLE = "button,a,input,textarea,select,label,[role=switch],[role=button],[contenteditable],[data-no-drag]";

export const Window = memo(function Window({ win, area, focused, slot }: { win: Win; area: RefObject<HTMLDivElement | null>; focused: boolean; slot: Slot | null }) {
  const id = win.id;
  // each app has its own floor (content.ts): a window never gets smaller than its layout can take
  const min = minSize(id);
  const { focus, close, toggleMin, toggleMax } = useOS.getState();
  const here = useIsPresent();
  const [, gone] = usePresence();
  const outer = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const areaSize = useCallback(() => ({ W: area.current?.clientWidth ?? window.innerWidth, H: area.current?.clientHeight ?? window.innerHeight - MENUBAR }), [area]);
  const [rect, setRectState] = useState<Rect>(() => {
    const { W, H } = areaSize();
    const r = place(id, W, H);
    frames.set(id, r);
    return r;
  });
  const setRect = useCallback(
    (r: Rect) => {
      frames.set(id, r);
      setRectState(r);
    },
    [id],
  );

  // ----- the drag offset -----
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // ----- fly: open, minimise, restore, close, the overview -----
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const ts = useMotionValue(1);
  const op = useMotionValue(0);
  const flights = useRef<AnimationPlaybackControls[]>([]);
  // from the window's own centre to somewhere on screen, at the size of the thing there
  const toBox = (b: Box | null) => {
    const f = frames.get(id) ?? rect;
    const { W, H } = areaSize();
    const r = useOS.getState().windows.find((w) => w.id === id)?.max ? { left: 0, top: 0, w: W, h: H - DOCK_SPACE } : f;
    if (!b) return { x: 0, y: 0, s: 0.94 };
    return { x: b.x + b.w / 2 - (r.left + x.get() + r.w / 2), y: b.y + b.h / 2 - (MENUBAR + r.top + y.get() + r.h / 2), s: Math.min(0.9, Math.max(0.05, b.w / r.w)) };
  };
  const fly = (to: { x: number; y: number; s: number; o: number }, how: object, fade: object, done?: () => void) => {
    flights.current.forEach((f) => f.stop());
    const el = flyer.current;
    if (reducedMotion()) {
      // less motion: no travelling, it fades where it stands (the overview still has to put windows somewhere)
      const stay = to.o === 0;
      tx.jump(stay ? tx.get() : to.x);
      ty.jump(stay ? ty.get() : to.y);
      ts.jump(stay ? ts.get() : to.s);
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
  const show = (on: boolean) => {
    if (outer.current) outer.current.style.visibility = on ? "visible" : "hidden";
  };
  const opened = useRef(false);
  const goal = !here ? "gone" : win.min ? "dock" : slot ? "slot" : "home";
  useLayoutEffect(() => {
    if (!opened.current) {
      opened.current = true;
      const from = toBox(openedFrom(id));
      if (goal !== "dock" && !reducedMotion()) {
        tx.jump(from.x);
        ty.jump(from.y);
        ts.jump(from.s);
      }
    }
    if (goal === "home") {
      show(true);
      return fly({ x: 0, y: 0, s: 1, o: 1 }, M.ui, M.out);
    }
    if (goal === "slot" && slot) {
      show(true);
      const r = win.max ? { left: 0, top: 0, w: areaSize().W, h: areaSize().H - DOCK_SPACE } : (frames.get(id) ?? rect);
      return fly({ x: slot.cx - (r.left + r.w / 2), y: slot.cy - (r.top + r.h / 2), s: slot.s, o: 1 }, M.ui, M.out);
    }
    if (goal === "dock") return fly({ ...toBox(dockBox(id)), o: 0 }, M.ui, { ...M.fade, delay: 0.12 }, () => show(false));
    // closing: back to what opened it, and quicker than it came
    fly({ ...toBox(homeOf(id)), o: 0 }, { ...M.ui, duration: 0.3 }, { ...M.fade, duration: 0.18 }, () => gone?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal, slot]);

  // ----- zoom -----
  const fx = useMotionValue(0);
  const fy = useMotionValue(0);
  const sx = useMotionValue(1);
  const sy = useMotionValue(1);
  // content keeps its proportions: scaled evenly to cover the window, the rest of the window's scale undone
  const cx = useTransform([sx, sy], ([a, b]: number[]) => Math.max(a, b) / a);
  const cy = useTransform([sx, sy], ([a, b]: number[]) => Math.max(a, b) / b);
  const box = useRef<HTMLDivElement>(null);
  const before = useRef<{ r: DOMRect; v: [number, number, number, number] } | null>(null);
  // the frame is about to change under the window: note how it looks now, and how fast it is moving
  const mark = () => {
    const el = box.current;
    if (!el) return;
    before.current = { r: el.getBoundingClientRect(), v: [fx.getVelocity(), fy.getVelocity(), sx.getVelocity() * el.offsetWidth, sy.getVelocity() * el.offsetHeight] };
  };
  useLayoutEffect(() => {
    const a = before.current;
    const o = outer.current;
    before.current = null;
    if (!a || !o || reducedMotion()) return;
    const b = o.getBoundingClientRect();
    if (!b.width || !b.height) return;
    fx.jump(a.r.left - b.left);
    fy.jump(a.r.top - b.top);
    sx.jump(a.r.width / b.width);
    sy.jump(a.r.height / b.height);
    animate(fx, 0, { ...M.ui, velocity: a.v[0] });
    animate(fy, 0, { ...M.ui, velocity: a.v[1] });
    animate(sx, 1, { ...M.ui, velocity: a.v[2] / b.width });
    animate(sy, 1, { ...M.ui, velocity: a.v[3] / b.height });
  }, [win.max, fx, fy, sx, sy]);
  const zoom = () => {
    mark();
    toggleMax(id);
  };
  // the green light in the menu bar's Window menu
  useEffect(() => {
    const f = (e: Event) => (e as CustomEvent<AppId>).detail === id && zoom();
    window.addEventListener("os-zoom", f);
    return () => window.removeEventListener("os-zoom", f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // The screen changed size: a window that was wholly in view stays wholly in view; one that was left hanging off
  // the side keeps only its title bar in reach.
  useEffect(() => {
    let was = areaSize();
    const onResize = () => {
      const now = areaSize();
      const r = frames.get(id);
      if (r) {
        const whole = r.left >= 0 && r.left + r.w <= was.W && r.top + r.h <= was.H - DOCK_SPACE + 8;
        const next = whole ? fitIn(r, now.W, now.H, min) : reach({ ...r, w: Math.min(r.w, now.W - 24), h: Math.min(r.h, now.H - DOCK_SPACE - 8) }, now.W, now.H);
        if (next.left !== r.left || next.top !== r.top || next.w !== r.w || next.h !== r.h) setRect(next);
      }
      was = now;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- move and resize (windowFrame.ts): the pointer is captured, every frame is written straight to the element
  // and React only hears about it when the pointer lets go -----
  const paint = (r: Rect) => {
    const o = outer.current;
    if (!o) return;
    o.style.left = `${r.left}px`;
    o.style.top = `${r.top}px`;
    o.style.width = `${r.w}px`;
    o.style.height = `${r.h}px`;
  };
  const startMove = (e: React.PointerEvent) => {
    const { W, H } = areaSize();
    let r0 = frames.get(id) ?? rect;
    let zoomed = win.max;
    const px = e.clientX;
    const py = e.clientY - MENUBAR;
    const at = (dx: number, dy: number) => reach({ ...r0, left: r0.left + dx, top: r0.top + dy }, W, H);
    pointerGesture(
      e,
      "default",
      (dx, dy) => {
        if (zoomed) {
          // a zoomed window comes off full size as it is pulled away, with the same part of its title bar in hand
          zoomed = false;
          r0 = { ...r0, left: px - (px / W) * r0.w, top: Math.max(0, py - 26) };
          mark();
          flushSync(() => {
            setRect(r0);
            toggleMax(id);
          });
        }
        const r = at(dx, dy);
        x.set(r.left - r0.left);
        y.set(r.top - r0.top);
      },
      (dx, dy) => {
        const r = at(dx, dy);
        // the frame takes the position before the transform lets go of it, so there is no frame in between
        paint(r);
        x.jump(0);
        y.jump(0);
        setRect(r);
      },
      3,
    );
  };
  const startResize = (edge: Edge) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    focus(id);
    const { W, H } = areaSize();
    // a zoomed window is resized from the size it has
    const r0 = win.max ? { left: 0, top: 0, w: W, h: H - DOCK_SPACE } : (frames.get(id) ?? rect);
    const b: Bounds = { left: Math.min(0, r0.left), top: 0, right: Math.max(W, r0.left + r0.w), bottom: Math.max(H - 8, r0.top + r0.h) };
    const max = { w: b.right - b.left, h: b.bottom - b.top };
    let r = r0;
    if (win.max)
      flushSync(() => {
        setRect(r0);
        toggleMax(id);
      });
    pointerGesture(
      e,
      EDGE_CURSOR[edge],
      (dx, dy) => paint((r = resizeRect(r0, edge, dx, dy, min, max, b))),
      (dx, dy) => {
        paint((r = resizeRect(r0, edge, dx, dy, min, max, b)));
        setRect(r);
      },
    );
  };

  const live = here && !win.min;
  const act = { close: () => close(id), min: () => toggleMin(id), max: zoom };
  return (
    <motion.div
      ref={outer}
      onPointerDown={(e) => {
        focus(id);
        const t = e.target as HTMLElement;
        if (e.button === 0 && t.closest("[data-drag]") && !t.closest(NOT_A_HANDLE)) startMove(e);
      }}
      onDoubleClick={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest("[data-drag]") && !t.closest(NOT_A_HANDLE)) zoom();
      }}
      className="absolute"
      style={{ x, y, zIndex: win.z, pointerEvents: live ? "auto" : "none", ...(win.max ? { left: 0, top: 0, width: "100%", height: `calc(100% - ${DOCK_SPACE}px)` } : { left: rect.left, top: rect.top, width: rect.w, height: rect.h }) }}
      inert={!live}
    >
      <motion.div ref={flyer} className="h-full w-full" style={{ x: tx, y: ty, scale: ts, opacity: op }}>
        <motion.section
          ref={box}
          aria-label={apps[id].title}
          style={{ x: fx, y: fy, scaleX: sx, scaleY: sy, originX: 0, originY: 0 }}
          data-win={id}
          className={`win relative h-full w-full overflow-hidden ${focused ? "is-focused" : ""} ${win.max ? "is-max" : ""}`}
        >
          <motion.div className="relative flex h-full w-full flex-col" style={{ scaleX: cx, scaleY: cy, originX: 0, originY: 0 }}>
            <div data-lights="" className="group/lights absolute left-[20px] top-[20px] z-[60] flex gap-[8px]" onPointerDown={(e) => (e.stopPropagation(), focus(id))}>
              {LIGHTS.map((l) => (
                <button type="button" key={l.k} aria-label={l.label} onClick={act[l.k]} className="light" style={{ background: focused ? l.c : undefined }}>
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d={l.g} />
                  </svg>
                </button>
              ))}
            </div>
            <Body id={id} />
          </motion.div>
        </motion.section>
      </motion.div>
      {live && !slot && EDGES.map((ed) => <div key={ed} data-edge={ed} onPointerDown={startResize(ed)} className={`absolute z-30 touch-none ${EDGE_ZONE[ed]}`} style={{ cursor: EDGE_CURSOR[ed] }} />)}
    </motion.div>
  );
});
