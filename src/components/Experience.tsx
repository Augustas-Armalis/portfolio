"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UserId } from "@/content";
import { useOS } from "@/store";
import { MacShell, PhoneShell, warmShell } from "./Shells";
import { BootVeil, Preloader, loader } from "./scene/Overlays";

// The loader is part of this component's own markup (it is in the static HTML
// and paints before any script); the 3D arrives behind it as a separate chunk.
const Room = dynamic(() => import("./Room"), { ssr: false });
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") Object.assign(window, { __t: { boot: performance.now() } });

// `christmas`: the holiday page, which is only ever the field and the flight (no OS behind it)
export default function Experience({ christmas = false }: { christmas?: boolean }) {
  const phase = useOS((s) => s.phase);
  const user = useOS((s) => s.user);
  const isMobile = useOS((s) => s.isMobile);
  const setMobile = useOS((s) => s.setMobile);
  const finishIntro = useOS((s) => s.finishIntro);
  const introOff = useOS((s) => s.introOff);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [roomOn, setRoomOn] = useState(false);
  const [veil, setVeil] = useState(false);
  // Until we know better the loader is up: a first visit opens on it. People
  // who prefer reduced motion never see it on arrival (CSS hides it before
  // hydration, then it is unmounted) and go straight to the login.
  const [loaderOn, setLoaderOn] = useState(true);
  const first = useRef(true);

  useEffect(() => {
    // a phone is a phone on its side too: narrow, or a touch screen that is short
    const mq = window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-height: 500px)");
    // (development: ?mobile=1 holds the phone layout at any size, for stills of a phone on its side)
    const force = process.env.NODE_ENV !== "production" && /[?&]mobile=1(&|$)/.test(window.location.search);
    const set = () => setMobile(force || mq.matches);
    set();
    mq.addEventListener("change", set);
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(rm);
    // reduced motion: straight to the login, the 3D only loads after a Shut Down
    // (the holiday page is the flight itself, there is nothing else to go to: it opens, without the long descent)
    if (rm && !christmas) {
      setLoaderOn(false);
      finishIntro();
    }
    return () => mq.removeEventListener("change", set);
  }, [setMobile, finishIntro, christmas]);

  // Mount the 3D once it's first needed and keep it: it pauses (no frames)
  // while the OS is up, so Shut Down can power the same scene back down.
  useEffect(() => {
    if (reduced === null) return;
    if (phase === "room" && (christmas || !(reduced && first.current)) && !roomOn) {
      // the scene loading for the first time after a Shut Down (reduced motion): a plain cover that fades
      if (!first.current) {
        loader.reset();
        setLoaderOn(true);
      }
      setRoomOn(true);
    }
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, reduced]);

  // the OS is its own download (Shells.tsx): fetched for this device while the intro plays, at once if the OS is
  // already what is on screen (reduced motion goes straight to it)
  // (not behind the loader, where its 360 ms of script on a slowed machine landed in the middle of the scene being
  // made, and not during the descent: nine seconds after the loader has gone, in a quiet moment)
  useEffect(() => {
    if (isMobile === null || christmas) return;
    if (phase !== "room") return warmShell(isMobile, true);
    if (loaderOn) return;
    const t = window.setTimeout(() => warmShell(isMobile), 9000);
    return () => window.clearTimeout(t);
  }, [isMobile, phase, loaderOn, christmas]);

  const handoff = useCallback(
    (t?: UserId) => {
      if (!reduced) setVeil(true);
      finishIntro(t);
    },
    [finishIntro, reduced],
  );

  if (isMobile === null || reduced === null)
    return (
      // a visitor who asks for less motion gets it everywhere: movement and growth land at once, fades stay. Both
      // returns have the same root, so the loader is never mounted twice.
      <MotionConfig reducedMotion="user">
        <main className="fixed inset-0 bg-page">
          <Preloader hideForReducedMotion={!christmas} />
        </main>
      </MotionConfig>
    );

  return (
    <MotionConfig reducedMotion="user">
    <main className="fixed inset-0 overflow-hidden bg-page">
      {/* first child here and in the pre-hydration markup above, so it is one element throughout */}
      {loaderOn && <Preloader hideForReducedMotion={!roomOn && !christmas} />}
      {roomOn && (
        <Room active={phase === "room"} introOff={introOff} reduced={reduced} isMobile={isMobile} onHandoff={handoff} onSkip={() => finishIntro()} />
      )}
      <AnimatePresence>
        {phase !== "room" && (
          <motion.div
            key="os"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5, ease: [0.4, 0, 0.2, 1] } }}
            transition={{ duration: veil ? 0 : 0.45 }}
          >
            {isMobile ? (
              <PhoneShell />
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={phase === "os" ? `os-${user}` : "login"}
                  className="absolute inset-0"
                  initial={{ opacity: 0, scale: phase === "os" ? 1.02 : 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.99 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                  <MacShell />
                </motion.div>
              </AnimatePresence>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {veil && <BootVeil onDone={() => setVeil(false)} />}
    </main>
    </MotionConfig>
  );
}
