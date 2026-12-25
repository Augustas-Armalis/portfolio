"use client";

// The Dock. Where its icons rest is measured once, when they change; everything after that is arithmetic on those
// numbers and a transform per icon, written once a frame. So the magnification is exactly where the pointer is,
// however fast it goes, and nothing is laid out or read back while it moves.

import { AnimatePresence, animate, motion, motionValue, useAnimationControls, type MotionValue } from "motion/react";
import { AppWindow, Minus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { apps, deskSharedApps, dockApps, type AppId } from "@/content";
import { frontApp, useOS, usePicture } from "@/store";
import { AppIcon } from "./Apps";
import { TrashArt } from "./icons";
import { copyLink, useContextMenu, type MenuAction } from "./Menu";
import { registerDock } from "./origin";
import { M, glass, reducedMotion } from "./ui";
import { pointerGesture } from "./windowFrame";

const ICON = 50;
const GROW = 18 / 50;
const GAP = 4;
// how far from the pointer an icon still swells
const REACH = 140;

type Slot = { el: HTMLDivElement; btn: HTMLElement | null; left: number; w: number; off: MotionValue<number>; pop: MotionValue<number> };

export function Dock() {
  const windows = useOS((s) => s.windows);
  const front = useOS(frontApp);
  const dark = usePicture().dark;
  // the resident apps can be dragged into a new order, like the real Dock
  const [order, setOrder] = useState<AppId[]>(dockApps);
  const orderNow = useRef(order);
  orderNow.current = order;
  const running = useMemo(() => new Set(windows.map((w) => w.id)), [windows]);
  // an app that does not live in the Dock stands in it for as long as it is open: that is where it minimises to
  const extra = useMemo(() => windows.map((w) => w.id).filter((id) => id !== "trash" && !dockApps.includes(id) && !deskSharedApps.includes(id)), [windows]);
  const keys = useMemo(() => ["launchpad" as AppId, ...order, "|1", ...deskSharedApps, ...extra, "|2", "trash" as AppId], [order, extra]);
  const icons = keys.length - 2;
  const [vw, setVw] = useState(() => window.innerWidth);
  useEffect(() => {
    const f = () => setVw(window.innerWidth);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  // it never runs off the screen: with a lot open the icons get smaller
  const size = Math.max(24, Math.min(ICON, Math.floor((vw - 24 - 40) / icons) - GAP));

  const row = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const slots = useRef(new Map<string, Slot>());
  const line = useRef<string[]>([]);
  const width = useRef(0);
  const px = useRef(0);
  const [amp] = useState(() => motionValue(0));
  // the material's two edges, while the Dock changes length
  const [edgeL] = useState(() => motionValue(0));
  const [edgeR] = useState(() => motionValue(0));
  const raf = useRef(0);
  const sizeNow = useRef(size);
  sizeNow.current = size;

  const draw = useCallback(() => {
    raf.current = 0;
    const s = sizeNow.current;
    const a = amp.get();
    const x = px.current;
    const list = line.current.flatMap((k) => slots.current.get(k) ?? []);
    const more = list.map((t) => {
      if (!t.btn || a === 0) return 0;
      const d = Math.abs(x - (t.left + t.w / 2));
      return d < REACH ? a * s * GROW * Math.cos((Math.PI * d) / (2 * REACH)) ** 2 : 0;
    });
    // the point under the pointer stays under it: whatever grew to its left is pushed out to the left
    let anchor = 0;
    list.forEach((t, i) => (anchor += more[i] * Math.min(1, Math.max(0, (x - t.left) / t.w))));
    let sum = 0;
    list.forEach((t, i) => {
      t.el.style.transform = `translateX(${(sum + more[i] / 2 - anchor + t.off.get()).toFixed(2)}px)`;
      if (t.btn) t.btn.style.transform = `scale(${(((s + more[i]) / s) * t.pop.get()).toFixed(4)})`;
      sum += more[i];
    });
    if (bar.current && width.current) {
      const l = edgeL.get() - anchor;
      const r = edgeR.get() + sum - anchor;
      bar.current.style.transform = `translateX(${l.toFixed(2)}px) scaleX(${((width.current + r - l) / width.current).toFixed(5)})`;
    }
  }, [amp, edgeL, edgeR]);
  const redraw = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(draw);
  }, [draw]);
  useEffect(() => {
    const off = [amp, edgeL, edgeR].map((v) => v.on("change", redraw));
    return () => {
      off.forEach((f) => f());
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [amp, edgeL, edgeR, redraw]);

  // Measure where everything rests. Whatever has a new place starts from the old one and glides over.
  const held = useRef<string | null>(null);
  const last = useRef({ vw: 0, left: 0 });
  useLayoutEffect(() => {
    const host = row.current;
    if (!host) return;
    const left = host.getBoundingClientRect().left;
    const w = host.offsetWidth;
    const still = last.current.vw !== vw || reducedMotion();
    const shift = last.current.left - left;
    if (!still) {
      edgeL.jump(shift + edgeL.get());
      edgeR.jump(shift + width.current - w + edgeR.get());
      if (edgeL.get() || edgeR.get()) {
        animate(edgeL, 0, M.ui);
        animate(edgeR, 0, M.ui);
      }
    }
    for (const el of host.querySelectorAll<HTMLDivElement>("[data-slot]")) {
      const k = el.dataset.slot!;
      const was = slots.current.get(k);
      const now = { left: el.offsetLeft, w: el.offsetWidth };
      if (was) {
        const d = was.left + shift - now.left;
        if (held.current === k) was.off.jump(was.off.get() + d);
        else if (!still && Math.abs(d) > 0.5) {
          was.off.jump(was.off.get() + d);
          animate(was.off, 0, M.ui);
        }
        Object.assign(was, now, { el, btn: el.querySelector<HTMLElement>(".dock-btn") });
      } else {
        const t: Slot = { el, btn: el.querySelector<HTMLElement>(".dock-btn"), ...now, off: motionValue(0), pop: motionValue(still ? 1 : 0.2) };
        t.off.on("change", redraw);
        t.pop.on("change", redraw);
        if (!still) animate(t.pop, 1, M.ui);
        slots.current.set(k, t);
      }
    }
    for (const k of slots.current.keys()) if (!keys.includes(k)) slots.current.delete(k);
    line.current = keys;
    width.current = w;
    last.current = { vw, left };
    draw();
  }, [keys, size, vw, draw, redraw, edgeL, edgeR]);

  // where an icon rests on screen, for windows on their way to it
  const boxOf = useCallback((k: string) => {
    const t = slots.current.get(k);
    const r = row.current?.getBoundingClientRect();
    const s = sizeNow.current;
    return t && r ? { x: r.left + t.left, y: r.bottom - 9 - s, w: s, h: s } : null;
  }, []);

  const swell = (on: boolean) => {
    if (on && amp.get() === 0 && amp.isAnimating()) return;
    animate(amp, on ? 1 : 0, M.pop);
  };
  // Whether the pointer is still in the Dock is asked of the page itself: a right-click menu belongs to the Dock but
  // is drawn elsewhere, so an ordinary "leave" never came once the pointer had gone out through it, and the icon
  // stayed large. While it is over that menu the Dock holds its shape, as the Mac's does.
  const near = useRef(false);
  const zone = useRef<HTMLDivElement>(null);
  const onAway = useCallback(
    (e: PointerEvent) => {
      const at = e.target as Element | null;
      if (e.type === "pointermove" && (zone.current?.contains(at) || at?.closest?.("[role=menu]"))) return;
      window.removeEventListener("pointermove", onAway, true);
      document.documentElement.removeEventListener("pointerleave", onAway);
      if (!near.current) return;
      near.current = false;
      animate(amp, 0, M.pop);
    },
    [amp],
  );
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || held.current || reducedMotion() || !zone.current?.contains(e.target as Element)) return;
    px.current = e.clientX - last.current.left;
    if (!near.current) {
      near.current = true;
      swell(true);
      window.addEventListener("pointermove", onAway, true);
      document.documentElement.addEventListener("pointerleave", onAway);
    }
    redraw();
  };
  useEffect(
    () => () => {
      window.removeEventListener("pointermove", onAway, true);
      document.documentElement.removeEventListener("pointerleave", onAway);
    },
    [onAway],
  );

  // drag a resident icon along the Dock: it stays under the pointer and the others make way
  const [dragging, setDragging] = useState<AppId | null>(null);
  const moved = useRef(false);
  const onDrag = useCallback(
    (id: AppId) => (e: React.PointerEvent) => {
      moved.current = false;
      if (e.button !== 0 || !dockApps.includes(id)) return;
      const t = slots.current.get(id);
      if (!t) return;
      let c0 = 0;
      pointerGesture(
        e,
        "default",
        (dx) => {
          if (!moved.current) {
            moved.current = true;
            held.current = id;
            near.current = false;
            setDragging(id);
            animate(amp, 0, M.pop);
            c0 = last.current.left + t.left + t.w / 2;
          }
          const c = c0 + dx - last.current.left;
          t.off.stop();
          t.off.jump(c - (t.left + t.w / 2));
          redraw();
          const others = orderNow.current.filter((k) => k !== id);
          const mid = (k: AppId) => {
            const o = slots.current.get(k)!;
            return o.left + o.w / 2;
          };
          const i = orderNow.current.indexOf(id);
          let to = i;
          while (to > 0 && c < mid(orderNow.current[to - 1])) to--;
          while (to < orderNow.current.length - 1 && c > mid(orderNow.current[to + 1])) to++;
          if (to !== i) setOrder([...others.slice(0, to), id, ...others.slice(to)]);
        },
        () => {
          held.current = null;
          setDragging(null);
          if (reducedMotion()) t.off.jump(0);
          else animate(t.off, 0, M.ui);
          redraw();
          // the click that ends a drag is not a click
          window.setTimeout(() => (moved.current = false), 0);
        },
        6,
      );
    },
    [amp, redraw],
  );

  return (
    <motion.div initial={{ y: 90 }} animate={{ y: 0 }} transition={{ ...M.arrive, delay: 0.2 }} className="pointer-events-none absolute inset-x-0 bottom-0 z-[1900] flex justify-center">
      {/* the pointer is in the Dock down to the very edge of the screen */}
      <div ref={zone} onPointerMove={onMove} className="pointer-events-auto pb-[6px]" data-dock="">
        <div ref={row} className="relative flex h-[66px] items-end px-[7px] pb-[2px]" style={{ gap: GAP }}>
          {/* the material is its own layer, so the names above the icons can blur the wallpaper too */}
          <div ref={bar} aria-hidden data-glass="" className={`${glass("dock")} pointer-events-none absolute inset-0 origin-left rounded-[24px]`} />
          {keys.map((k) =>
            k[0] === "|" ? (
              <div key={k} data-slot={k} className="relative mb-[12px] flex h-[40px] w-[9px] justify-center">
                <span className={`w-px ${dark ? "bg-white/20" : "bg-black/[0.14]"}`} />
              </div>
            ) : (
              <DockIcon key={k} id={k as AppId} size={size} running={running.has(k as AppId)} front={front === k} dark={dark} dragging={dragging} moved={moved} onDrag={onDrag} boxOf={boxOf} />
            ),
          )}
        </div>
      </div>
    </motion.div>
  );
}

function DockIcon({
  id,
  size,
  running,
  front,
  dark,
  dragging,
  moved,
  onDrag,
  boxOf,
}: {
  id: AppId;
  size: number;
  running: boolean;
  front: boolean;
  dark: boolean;
  dragging: AppId | null;
  moved: React.RefObject<boolean>;
  onDrag: (id: AppId) => (e: React.PointerEvent) => void;
  boxOf: (k: string) => { x: number; y: number; w: number; h: number } | null;
}) {
  const launch = useOS((s) => (s.launch?.id === id ? s.launch : null));
  const trashFull = useOS((s) => s.trash.length > 0);
  const ctx = useContextMenu();
  const bounce = useAnimationControls();
  const [tip, setTip] = useState(false);
  useLayoutEffect(() => registerDock(id, () => boxOf(id)), [id, boxOf]);
  // it hops once as its app starts
  useEffect(() => {
    if (launch && Date.now() - launch.t < 500 && !reducedMotion()) void bounce.start({ y: [0, -16, 0, -5, 0], transition: { duration: 0.6, times: [0, 0.32, 0.6, 0.8, 1], ease: "easeOut" } });
  }, [launch, bounce]);
  return (
    <div data-slot={id} className="relative flex flex-col items-center" style={{ width: size, zIndex: dragging === id ? 2 : undefined }}>
      <AnimatePresence>
        {tip && !dragging && !ctx.isOpen && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={M.out}
            data-glass=""
            className={`${glass("pop")} pointer-events-none absolute -top-[48px] whitespace-nowrap rounded-[8px] px-2.5 py-[3px] text-[13px] tracking-[-0.003em] text-ink`}
          >
            {apps[id].title}
          </motion.span>
        )}
      </AnimatePresence>
      <button
        type="button"
        aria-label={`Open ${apps[id].title}`}
        aria-haspopup={id === "launchpad" ? undefined : "menu"}
        style={{ width: size, height: size }}
        onPointerEnter={(e) => e.pointerType === "mouse" && setTip(true)}
        onPointerLeave={() => setTip(false)}
        onPointerDown={onDrag(id)}
        onClick={() => {
          if (moved.current) return;
          const s = useOS.getState();
          if (id === "launchpad") return s.setOverlay(s.overlay === "apps" ? null : "apps");
          s.setOverlay(null);
          s.open(id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (id === "launchpad") return;
          const s = useOS.getState();
          const w = s.windows.find((x) => x.id === id);
          const items: MenuAction[] =
            id === "trash"
              ? [{ label: "Open", icon: AppWindow, run: () => s.open(id) }, "sep", { label: "Empty Trash", icon: Trash2, disabled: !trashFull, run: s.emptyTrash }]
              : w
                ? [{ label: "Show", icon: AppWindow, run: () => s.open(id) }, ...(w.min ? [] : [{ label: "Minimise", icon: Minus, run: () => s.toggleMin(id) }]), ...copyLink(id), "sep", { label: "Quit", icon: X, run: () => s.close(id) }]
                : [{ label: "Open", icon: AppWindow, run: () => s.open(id) }, ...copyLink(id)];
          ctx.open(e, items, (e.currentTarget.querySelector(".dock-art") ?? e.currentTarget).getBoundingClientRect());
        }}
        data-trash={id === "trash" ? "" : undefined}
        className="dock-btn relative block origin-bottom after:absolute after:-inset-x-[2px] after:-bottom-[14px] after:top-0 after:content-['']"
      >
        <motion.div animate={bounce} className="dock-art">
          {id === "trash" ? <TrashArt size={size} full={trashFull} /> : <AppIcon id={id} size={size} />}
        </motion.div>
      </button>
      {ctx.node}
      {/* the running mark: a dot under an open app, a short bar under the one in front */}
      <motion.span
        aria-hidden
        initial={false}
        animate={{ opacity: running ? 1 : 0, scaleX: running ? (front ? 3 : 1) : 0.3, scaleY: running ? 1 : 0.3 }}
        transition={M.pop}
        className={`mt-[3px] h-1 w-1 rounded-full ${dark ? "bg-white/85" : "bg-ink/75"}`}
      />
    </div>
  );
}
