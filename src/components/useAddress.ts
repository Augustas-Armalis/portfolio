"use client";

import { useEffect } from "react";
import { tracks } from "@/content";
import { asked, linkFor } from "@/links";
import { isUp, useOS } from "@/store";

const HOME = "Augustas Armalis: design engineer and founder";

function here() {
  const s = useOS.getState();
  if (!isUp(s)) return null;
  // the app the menu bar names, and none while the desktop itself was last clicked; with Quick Look over the windows,
  // still the one under it
  const under = s.desk ? null : (s.windows.filter((w) => !w.min).sort((a, b) => b.z - a.z)[0]?.id ?? null);
  const app = s.isMobile ? s.phoneApp : under;
  if (!app) return null;
  const on = tracks.find((t) => t.title === s.playing);
  if (on) asked.song = on.id;
  return linkFor(app, app === "records" ? asked.song : null);
}

// The address bar names the app in front, so it can be copied and sent. It is left alone until the visitor opens
// something: the desktop comes up with Records open, and the front page should stay the front page.
export function useAddress(on: boolean, opened: boolean) {
  useEffect(() => {
    if (!on) return;
    let last: string | null = opened ? window.location.pathname : null;
    let first: string | null = null;
    const write = () => {
      if (last === null && !isUp(useOS.getState())) return;
      const l = here();
      const to = l ? `/${l.path}/` : "/";
      if (last === null) {
        first ??= to;
        if (to === first) return;
      }
      if (to === last) return;
      last = to;
      window.history.replaceState(window.history.state, "", to);
      document.title = l ? `${l.title} · Augustas Armalis` : HOME;
    };
    return useOS.subscribe(write);
  }, [on, opened]);
}
