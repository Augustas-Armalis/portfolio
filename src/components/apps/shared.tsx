"use client";

// Pieces more than one app uses: the story item, screenshot helpers, small hooks.

import { useCallback, useEffect, useRef, useState } from "react";
import { type AppId } from "@/content";
import { useOS } from "@/store";

export function Empty({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-[16px] bg-[#F1F1F4] text-ink-3">{icon}</div>
      <div className="mt-1 text-[14px] font-semibold text-ink">{title}</div>
      <div className="max-w-[32ch] text-[12px] leading-relaxed text-ink-2">{body}</div>
    </div>
  );
}

export type Photo = { title: string; src: string };

// Opens an app as a window on the desktop, or as a sheet on the phone.
export function useOpenApp(id: AppId) {
  const open = useOS((s) => s.open);
  const openPhoneApp = useOS((s) => s.openPhoneApp);
  const isMobile = useOS((s) => s.isMobile);
  return useCallback(() => (isMobile ? openPhoneApp(id) : open(id)), [id, isMobile, open, openPhoneApp]);
}

// ---------- Get in Touch ----------

export const XMark = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="currentColor">
    <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2z" />
  </svg>
);

export function useCopied() {
  const [copied, setCopied] = useState<string | null>(null);
  const t = useRef<number | undefined>(undefined);
  const copy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(key);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setCopied(null), 1600);
  };
  useEffect(() => () => window.clearTimeout(t.current), []);
  return { copied, copy };
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// Sites known to refuse framing (X-Frame-Options or CSP frame-ancestors). Their error can't be read from outside the
// frame, so they get the explanation at once instead of a browser error inside the window.
const NO_FRAME = [
  "google.", "youtube.com", "x.com", "twitter.com", "facebook.com", "instagram.com", "threads.net", "linkedin.com",
  "github.com", "spotify.com", "gitlab.com", "reddit.com", "amazon.", "apple.com", "duckduckgo.com", "wikipedia.org", "stackoverflow.com",
  "medium.com", "figma.com", "notion.so", "dribbble.com", "behance.net", "chatgpt.com", "openai.com", "tiktok.com",
  "pinterest.", "netflix.com", "vercel.com", "brave.com", "qwant.com", "ecosia.org", "startpage.com", "bsky.app",
  // his own that do, too
  "lunor.design", "capto.video",
];
export const refusesFrames = (url: string) => {
  const h = hostOf(url);
  if (/youtube\.com$/.test(h) && /\/embed\//.test(url)) return false;
  return NO_FRAME.some((d) => (d.endsWith(".") ? h.startsWith(d) || h.includes(`.${d}`) : h === d || h.endsWith(`.${d}`)));
};
