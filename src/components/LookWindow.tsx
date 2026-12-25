"use client";

// Quick Look on the desktop: a window for one picture or one document. It opens out of the file that was looked at,
// already the shape of the picture, and goes back into it. It moves, zooms and takes the focus like every other
// window (windowMotion.ts, windowFrame.ts), and stands in the same order as them (store: lookZ).

import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion, useIsPresent, useMotionValue, usePresence } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useOS } from "@/store";
import { homeOf, openedFrom } from "./origin";
import { Sym } from "./symbols";
import { Btn, M, dragFile, type LookItem } from "./ui";
import { EDGES, EDGE_CURSOR, EDGE_ZONE, clampMove, pointerGesture, resizeRect, type Edge, type Rect } from "./windowFrame";
import { DOCK_SPACE, MENUBAR, paintFrame, towards, useFlight, useZoom } from "./windowMotion";

const BAR = 38;
const MIN = { w: 320, h: 240 };
const space = () => ({ W: window.innerWidth, H: window.innerHeight - MENUBAR - DOCK_SPACE });

// The frame that fits a picture of this size, in the middle of the screen. It is never blown up past its own pixels.
function fit(size: { w: number; h: number } | null): Rect {
  const { W, H } = space();
  const most = { w: Math.min(W - 120, 1100), h: H - 24 - BAR };
  let w = Math.min(760, most.w);
  let h = Math.min(582, most.h);
  if (size) {
    const k = Math.min(1, most.w / size.w, most.h / size.h);
    w = Math.max(MIN.w, Math.round(size.w * k));
    h = Math.max(MIN.h - BAR, Math.round(size.h * k));
  }
  return { left: Math.round((W - w) / 2), top: Math.round(Math.max(8, (H - h - BAR) / 2)), w, h: h + BAR };
}

type Props = { it: LookItem; index: number; count: number; onIndex?: (i: number) => void; onClose: () => void };

export function LookWindow(props: Props) {
  // it opens when it has something to show and knows its shape (a picture that will not load still opens, to say so
  // with its alt text)
  const [start, setStart] = useState<Rect | null>(() => (props.it.node ? fit(null) : null));
  const src = props.it.src;
  const [, gone] = usePresence();
  const here = useIsPresent();
  useEffect(() => {
    if (start || !src) return;
    let live = true;
    const img = new Image();
    img.src = src;
    const ready = () => live && setStart(fit(img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null));
    img.decode().then(ready, ready);
    return () => {
      live = false;
    };
  }, [src, start]);
  // closed before it ever opened
  useEffect(() => {
    if (!here && !start) gone?.();
  }, [here, start, gone]);
  return start ? <Frame {...props} start={start} /> : null;
}

function Frame({ it, index, count, onIndex, onClose, start }: Props & { start: Rect }) {
  const here = useIsPresent();
  const [, gone] = usePresence();
  const outer = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState(start);
  const now = useRef(rect);
  now.current = rect;
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // ----- the focus -----
  const z = useOS((s) => s.lookZ);
  const focused = useOS((s) => !s.desk && s.lookZ > 0 && s.lookZ === s.topZ);
  const kept = useRef(z);
  if (z) kept.current = z;
  const { look } = useOS.getState();
  useLayoutEffect(() => {
    if (!here) return;
    look(true);
    return () => look(false);
  }, [here, look]);

  // ----- out of the file and back into it -----
  const { flyer, from, fly, style: flight } = useFlight();
  useLayoutEffect(() => {
    if (here) {
      from(towards(openedFrom("look"), start));
      fly({ x: 0, y: 0, s: 1, o: 1 }, M.ui, M.out);
    } else fly({ ...towards(homeOf("look"), now.current), o: 0 }, { ...M.ui, duration: 0.3 }, { ...M.fade, duration: 0.18 }, () => gone?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here]);

  // ----- zoom -----
  const [full, setFull] = useState(false);
  const { box, mark, style: zooming, inner } = useZoom(outer, full);
  const saved = useRef(rect);
  const zoom = () => {
    mark();
    if (full) setRect(saved.current);
    else {
      saved.current = rect;
      setRect({ left: 0, top: 0, w: space().W, h: space().H });
    }
    setFull(!full);
  };
  useEffect(() => {
    const f = () => {
      const { W, H } = space();
      setRect((r) => (full ? { left: 0, top: 0, w: W, h: H } : clampMove({ ...r, w: Math.min(r.w, W - 24), h: Math.min(r.h, H - 8) }, { left: 12, top: 8, right: W - 12, bottom: H })));
    };
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, [full]);

  // ----- move and resize -----
  const bounds = () => ({ left: 12, top: 8, right: space().W - 12, bottom: space().H });
  const move = (e: React.PointerEvent) => {
    if (full || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const r0 = now.current;
    const b = bounds();
    const at = (dx: number, dy: number) => clampMove({ ...r0, left: r0.left + dx, top: r0.top + dy }, b);
    pointerGesture(
      e,
      "default",
      (dx, dy) => {
        const r = at(dx, dy);
        x.set(r.left - r0.left);
        y.set(r.top - r0.top);
      },
      (dx, dy) => {
        const r = at(dx, dy);
        paintFrame(outer.current, r);
        x.jump(0);
        y.jump(0);
        setRect(r);
      },
      3,
    );
  };
  const resize = (edge: Edge) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    look(true);
    const r0 = now.current;
    const b = bounds();
    const at = (dx: number, dy: number) => resizeRect(r0, edge, dx, dy, MIN, { w: b.right - b.left, h: b.bottom - b.top }, b);
    pointerGesture(
      e,
      EDGE_CURSOR[edge],
      (dx, dy) => paintFrame(outer.current, at(dx, dy)),
      (dx, dy) => {
        paintFrame(outer.current, at(dx, dy));
        setRect(at(dx, dy));
      },
    );
  };

  const light = (c: string, label: string, glyph: string, on: () => void) => (
    <button type="button" aria-label={label} onClick={on} className="light" style={{ background: focused ? c : undefined }}>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d={glyph} />
      </svg>
    </button>
  );
  return (
    <motion.div
      ref={outer}
      onPointerDown={() => look(true)}
      inert={!here}
      className="absolute"
      style={{ x, y, zIndex: z || kept.current, left: rect.left, top: rect.top, width: rect.w, height: rect.h, pointerEvents: here ? "auto" : "none" }}
    >
      <motion.div ref={flyer} className="h-full w-full" style={flight}>
        <motion.section ref={box} aria-label={it.title} style={zooming} data-look-window="" className={`win relative h-full w-full overflow-hidden ${focused ? "is-focused" : ""} ${full ? "is-max" : ""}`}>
          <motion.div className="flex h-full w-full flex-col" style={inner}>
            <div
              onPointerDown={move}
              onDoubleClick={(e) => !(e.target as HTMLElement).closest("button") && zoom()}
              className="relative z-10 flex shrink-0 items-center justify-center border-b-[0.5px] border-[var(--separator)] bg-[var(--bg-elevated)] px-20"
              style={{ height: BAR }}
            >
              <span data-lights="" className="absolute left-[13px] flex gap-[8px]">
                {light("#FF5F57", "Close", "M3 3l6 6M9 3l-6 6", onClose)}
                {light("#28C840", full ? "Zoom Back" : "Zoom", "M6 2.5v7M2.5 6h7", zoom)}
              </span>
              <span className="m-headline truncate text-ink">{it.title}</span>
              {onIndex && (
                <span className="absolute right-2 flex items-center gap-0.5">
                  <span className="m-sub mr-1 tabular-nums text-ink-3">{`${index + 1} of ${count}`}</span>
                  <Btn variant="plain" size="sm" iconOnly label="Previous" onClick={() => onIndex((index - 1 + count) % count)} icon={<Sym icon={ChevronLeft} size={16} weight="semibold" />} />
                  <Btn variant="plain" size="sm" iconOnly label="Next" onClick={() => onIndex((index + 1) % count)} icon={<Sym icon={ChevronRight} size={16} weight="semibold" />} />
                </span>
              )}
            </div>
            <div className="min-h-0 flex-1 bg-[var(--surface-2)]">
              {it.node ? (
                <div className="h-full overflow-auto">{it.node}</div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                it.src && <img src={it.src} alt={it.title} {...dragFile(it.title, it.src)} className="h-full w-full object-contain" />
              )}
            </div>
          </motion.div>
        </motion.section>
      </motion.div>
      {!full && here && EDGES.map((ed) => <div key={ed} data-edge={ed} onPointerDown={resize(ed)} className={`absolute z-20 touch-none ${EDGE_ZONE[ed]}`} style={{ cursor: EDGE_CURSOR[ed] }} />)}
    </motion.div>
  );
}
