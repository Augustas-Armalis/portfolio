"use client";

// Projects: one App Store-style page per project. Its icon and name with the big button (Get, Open or Visit), the
// figures, a film and pictures, the story in his words, the files of a public repository and the facts.

import { ArrowUpRight, Check, FileText, Link } from "lucide-react";
import { Sym } from "../symbols";
import { useEffect, useState } from "react";
import { copiesOf, projectGroups, projects, type AppId, type Project } from "@/content";
import { urlFor } from "@/links";
import { useOS } from "@/store";
import { AppIcon } from "../icons";
import { refusesFrames, useCopied } from "./shared";
import { Btn, dragFile, InfoGrid, List, ListRow, QuickLook, SectionHeader, StatsRow, useChrome } from "../ui";

// GitHub and the like refuse to be shown inside a page, and a phone has its own browser: those open in a new tab.
// Everything else opens in the OS's own Browser.
export function useOpenLink() {
  const openUrl = useOS((s) => s.openUrl);
  return (href: string) => (refusesFrames(href) ? window.open(href, "_blank", "noopener") : openUrl(href));
}

const eyebrowOf = (id: AppId, p: Project) => {
  const g = projectGroups.find((x) => x.apps.includes(id))?.id;
  if (g === "now") return "Working on now";
  if (g === "lab") return "From the Lab";
  return p.status === "Closed" ? "Venture, closed" : "Venture";
};
const isTall = (src: string) => /phone/.test(src);

// a picture's shape on the page: a phone screen tall, the Contles photographs 4:3, a screen 16:10
const aspectOf = (src: string) => (isTall(src) ? "aspect-[390/844]" : src.startsWith("/img/p/contles") ? "aspect-[4/3]" : "aspect-[16/10]");
// a picture the media pipeline made carries a 24 px copy: shown blurred until it is in
const blurOf = (src: string) => {
  const ph = copiesOf(src)?.placeholder;
  return ph ? { backgroundImage: `url(${ph})` } : undefined;
};
// a picture that fades in once it has arrived, over its blur
function Pic({ src, name, className, eager }: { src: string; name: string; className: string; eager?: boolean }) {
  const [on, setOn] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onLoad={() => setOn(true)}
      ref={(el) => void (el?.complete && el.naturalWidth && !on && setOn(true))}
      {...dragFile(name, src)}
      className={`block w-full object-cover object-top transition-opacity duration-300 ${on ? "opacity-100" : "opacity-0"} ${className}`}
    />
  );
}

// A studio's clients: those with pictures first, each with what was done for it and its screens (the first large, two
// beside it), then every other client in a row of text. A client with a case study links to it.
function Clients({ list, more, look }: { list: NonNullable<Project["clients"]>; more: Project["more"]; look: (src: string) => void }) {
  const { compact } = useChrome();
  const openLink = useOpenLink();
  const shown = list.filter((c) => c.pics);
  const rows = list.filter((c) => !c.pics);
  const shot = (src: string, name: string, className = "", large = false, alone = false) => (
    <button
      type="button"
      key={src}
      onClick={() => look(src)}
      aria-label={`${name}, a picture`}
      className={`press lift sq-card relative block w-full overflow-hidden rounded-[12px] bg-[var(--fill-2)] bg-cover bg-center shadow-[0_0_0_0.5px_rgb(0_0_0/0.14)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.16)] ${className}`}
      style={blurOf(src)}
      data-sq=""
    >
      <Pic src={large ? src : (copiesOf(src)?.grid ?? src)} name={name} className={`h-full ${alone ? "aspect-[16/9]" : "aspect-[16/10]"}`} />
    </button>
  );
  const link = (label: string, href: string, aria: string) => (
    <button type="button" onClick={() => openLink(href)} aria-label={aria} className={`press t-sub inline-flex shrink-0 items-center gap-0.5 text-[var(--accent-text)] ${compact ? "-my-3 min-h-[44px]" : ""}`}>
      {label}
      <Sym icon={ArrowUpRight} size={13} weight="medium" />
    </button>
  );
  return (
    <section className={`${compact ? "px-5" : "px-10 @max-[559px]:px-6"} pt-8`}>
      <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">Client work</h2>
      <div className={compact ? "mt-4 space-y-10" : "mt-4 space-y-11"}>
        {shown.map((c) => {
          const [first, ...rest] = c.pics!;
          const words = (
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className={`text-ink ${compact ? "t-headline" : "text-[16px] font-semibold tracking-[-0.01em]"}`}>{c.name}</h3>
                {c.href && link("Case study", c.href, `${c.name}, case study`)}
              </div>
              <p className="t-sub mt-1 max-w-[62ch] text-[var(--label-2)] [text-wrap:pretty]">{c.body}</p>
              {c.quote && (
                <p className="t-sub mt-2.5 border-l-2 border-[var(--separator-opaque)] pl-3 text-ink [text-wrap:pretty]">
                  &ldquo;{c.quote.text}&rdquo;
                  <span className="t-foot mt-0.5 block text-[var(--label-2)]">{c.quote.by}</span>
                </p>
              )}
            </div>
          );
          // one picture: beside its words where there is room
          if (!rest.length)
            return (
              <div key={c.name} className={`grid items-center gap-x-6 gap-y-3 ${compact ? "" : "grid-cols-2 @max-[559px]:grid-cols-1"}`}>
                {words}
                {shot(first, c.name, "", false, true)}
              </div>
            );
          return (
            <div key={c.name}>
              {words}
              <div className="mt-3.5 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 @min-[560px]:grid-cols-[repeat(3,minmax(0,1fr))]">
                {shot(first, c.name, "col-span-2 @min-[560px]:row-span-2", true)}
                {rest.map((src) => shot(src, c.name))}
              </div>
            </div>
          );
        })}
      </div>
      <ul className="mt-9">
        {rows.map((c) => {
          const inner = (
            <>
              <span className={`t-sub shrink-0 font-semibold text-ink ${compact ? "" : "w-[132px] @max-[559px]:w-auto"}`}>
                {c.name}
                {c.soon && <span className="t-foot block font-normal text-[var(--label-2)]">Coming soon</span>}
              </span>
              <span className="t-sub min-w-0 flex-1 text-[var(--label-2)] [text-wrap:pretty]">{c.body}</span>
              {/* the arrow's column is kept in every row, so the lines all break at the same width */}
              <span className="absolute right-0 top-3 text-[var(--accent-text)]">{c.href && <Sym icon={ArrowUpRight} size={14} weight="medium" />}</span>
            </>
          );
          const row = `relative flex w-full gap-x-5 gap-y-0.5 py-3 pr-7 text-left ${compact ? "flex-col" : "@max-[559px]:flex-col"}`;
          return (
            <li key={c.name} className="shadow-[inset_0_0.5px_0_var(--separator-opaque)]">
              {c.href ? (
                <button type="button" onClick={() => openLink(c.href!)} aria-label={`${c.name}, case study`} className={`press ${row}`}>
                  {inner}
                </button>
              ) : (
                <div className={row}>{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
      {more && (
        <div className="mt-9">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">{more.title}</h2>
            {link("View more", more.href, `${more.title} on webstern.co`)}
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 @min-[560px]:grid-cols-4">{more.pics.map((src) => shot(src, more.title))}</div>
        </div>
      )}
    </section>
  );
}

function ProductPage({ id, p }: { id: AppId; p: Project }) {
  const { compact } = useChrome();
  const openLink = useOpenLink();
  const pics = [p.image, ...(p.images ?? [])].filter((x): x is string => !!x);
  // everything Quick Look can step through: the pictures at the top, then each client's, then the rest
  const all = [...pics.map((src) => ({ src, name: p.name })), ...(p.clients ?? []).flatMap((c) => (c.pics ?? []).map((src) => ({ src, name: c.name }))), ...(p.more?.pics ?? []).map((src) => ({ src, name: p.name }))];
  const [look, setLook] = useState<number | null>(null);
  const stats = [
    ...p.numbers.map((n) => ({ k: n.label, v: n.value })),
    ...(p.status && !p.numbers.some((n) => n.label === "Status") ? [{ k: "Status", v: p.status }] : []),
  ].slice(0, 4);
  const info = [
    p.role && { k: "Role", v: p.role },
    p.years && { k: "When", v: p.years },
    p.stack && { k: "Built with", v: p.stack },
    p.status && { k: "Status", v: p.status },
    p.link && { k: "Website", v: p.link.label },
  ].filter((x): x is { k: string; v: string } => !!x);
  const pad = compact ? "px-5" : "px-10 @max-[559px]:px-6";
  const url = urlFor(id);
  const { copied, copy } = useCopied();
  return (
    <article className="@container pb-12">
      {/* a window's top edge stays readable once the page scrolls under the traffic lights */}
      {!compact && <div data-drag="" aria-hidden className="sticky top-0 z-10 -mb-[40px] h-[40px] bg-[var(--bg)]/75 backdrop-blur-xl [mask-image:linear-gradient(to_bottom,black_60%,transparent)]" />}
      {/* the head: the window's drag area on the desktop, under the status bar and Close row on a phone */}
      <header data-drag={compact ? undefined : ""} className={`${pad} flex items-center gap-5 ${compact ? "pt-[calc(var(--phone-top)+60px)]" : "pt-[52px]"} pb-6 @max-[459px]:gap-4`}>
        <AppIcon id={id} size={compact ? 92 : 118} />
        <div className="min-w-0 flex-1">
          <div className="eyebrow text-[var(--label-3)]">{eyebrowOf(id, p)}</div>
          <h1 className={`mt-0.5 font-bold leading-[1.1] tracking-[-0.025em] text-ink [text-wrap:balance] ${compact ? "text-[24px]" : "text-[30px]"}`}>{p.name}</h1>
          {p.what && <p className={`mt-1 text-[var(--label-2)] [text-wrap:pretty] ${compact ? "t-sub" : "t-body"}`}>{p.what}</p>}
          {p.get && (
            <div className="mt-3 flex items-center gap-3">
              <Btn variant="prominent" capsule onClick={() => openLink(p.get!.href)} className="!min-w-[76px] !px-5 !text-[15px] !font-bold">
                {p.get.label}
              </Btn>
              {p.get.sub && <span className="t-cap leading-tight text-[var(--label-3)]">{p.get.sub}</span>}
              {/* where the App Store keeps Share (on the Mac this is in the app's menu) */}
              {compact && url && (
                <Btn variant="tinted" capsule iconOnly label="Copy link" icon={<Sym icon={copied ? Check : Link} size={16} weight={copied ? "bold" : "medium"} />} onClick={() => (copy("link", url), useOS.getState().setActivity({ kind: "sent" }))} className="ml-auto" />
              )}
            </div>
          )}
        </div>
      </header>
      {stats.length > 0 && (
        <div className={`${pad} border-y border-[var(--separator)] py-4`}>
          <StatsRow stats={stats} />
        </div>
      )}
      {!p.video && pics.length >= 3 ? (
        // three pictures or more: the first large, the rest a row of thumbnails under it; any opens in Quick Look
        <section className={`${pad} pt-7`}>
          <button type="button" onClick={() => setLook(0)} aria-label={`${p.name}, picture 1`} className="press sq-card block w-full overflow-hidden rounded-[18px] bg-[var(--fill-2)] bg-cover bg-center shadow-[0_0_0_0.5px_rgb(0_0_0/0.1)]" style={blurOf(pics[0])} data-sq="">
            <Pic src={pics[0]} eager name={`${p.name} 1`} className={aspectOf(pics[0])} />
          </button>
          <div className={`mt-3 ${compact && pics.length > 3 ? "-mx-5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none]" : "grid gap-3 [grid-template-columns:repeat(var(--thumbs),minmax(0,1fr))] @max-[559px]:grid-cols-2"}`}
            // two or three fill the row; more stand four to a row
            style={{ "--thumbs": Math.min(4, pics.length - 1) } as React.CSSProperties}
          >
            {pics.slice(1).map((src, k) => (
              // on the phone the row scrolls, so every picture in it takes the first one's shape
              <button
                type="button"
                key={src}
                onClick={() => setLook(k + 1)}
                aria-label={`${p.name}, picture ${k + 2}`}
                className={`press lift sq-card overflow-hidden rounded-[12px] bg-[var(--fill-2)] bg-cover bg-center shadow-[0_0_0_0.5px_rgb(0_0_0/0.1)] ${compact && pics.length > 3 ? "w-[44%] shrink-0 snap-start" : ""}`}
                style={blurOf(src)}
                data-sq=""
              >
                <Pic src={copiesOf(src)?.grid ?? src} name={`${p.name} ${k + 2}`} className={aspectOf(compact ? pics[1] : src)} />
              </button>
            ))}
          </div>
        </section>
      ) : (
        (p.video || pics.length > 0) && (
        <section className="pt-7">
          <div className={`flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] ${compact ? "scroll-px-5 px-5" : "scroll-px-10 px-10 @max-[559px]:scroll-px-6 @max-[559px]:px-6"}`}>
            {p.video && (
              <div className={`sq-card relative shrink-0 snap-start overflow-hidden rounded-[18px] bg-black shadow-[0_0_0_0.5px_rgb(0_0_0/0.1)] ${compact ? "w-[86%]" : "w-[min(600px,80%)]"}`} data-sq="">
                <video src={p.video.src} poster={p.video.poster} controls playsInline muted loop preload="none" className="block aspect-[720/497] w-full object-cover" aria-label={`${p.name}, a film of it working`} />
              </div>
            )}
            {pics.map((src, i) => (
              <button
                type="button"
                key={src}
                onClick={() => setLook(i)}
                aria-label={`${p.name}, picture ${i + 1}`}
                className={`press lift sq-card shrink-0 snap-start overflow-hidden rounded-[18px] bg-[var(--fill-2)] shadow-[0_0_0_0.5px_rgb(0_0_0/0.1)] ${isTall(src) ? (compact ? "w-[44%]" : "w-[min(220px,34%)]") : compact ? "w-[86%]" : "w-[min(600px,80%)]"}`}
                data-sq=""
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading={i ? "lazy" : "eager"} decoding="async" {...dragFile(`${p.name} ${i + 1}`, src)} className={`block w-full object-cover object-top ${aspectOf(src)}`} />
              </button>
            ))}
          </div>
        </section>
      )
      )}
      {p.story && (
        <section className={`${pad} pt-7`}>
          <div className="max-w-[64ch] space-y-3.5">
            {p.story.map((t, i) => (
              <p key={i} className={`text-ink [text-wrap:pretty] ${i === 0 ? "t-body" : "t-body text-[var(--label-2)]"}`}>
                {t}
              </p>
            ))}
          </div>
        </section>
      )}
      {p.clients && <Clients list={p.clients} more={p.more} look={(src) => setLook(all.findIndex((x) => x.src === src))} />}
      {p.repo && <RepoFiles repo={p.repo} />}
      {info.length > 0 && (
        <section className={`${pad} pt-8`}>
          <h2 className="mb-1 text-[20px] font-bold tracking-[-0.02em] text-ink">Information</h2>
          <InfoGrid rows={info} cols={compact ? 1 : 2} />
          {p.link && (
            <button type="button" onClick={() => openLink(p.link!.href)} className="press t-body mt-3 inline-flex items-center gap-1 text-[var(--accent-text)]">
              {p.link.label}
              <Sym icon={ArrowUpRight} size={15} weight="medium" />
            </button>
          )}
          {p.footnote && <p className="t-foot mt-4 text-[var(--label-3)]">{p.footnote}</p>}
        </section>
      )}
      <QuickLook items={all.map((x, i) => ({ title: i < pics.length ? `${p.name} ${i + 1}` : x.name, src: x.src }))} index={look} onIndex={setLook} onClose={() => setLook(null)} />
    </article>
  );
}

export function ProjectApp({ id }: { id: AppId }) {
  const { compact } = useChrome();
  const p = projects[id];
  if (!p) return null;
  return (
    // on the phone the screen itself scrolls: a scroller of its own would end above the home indicator, in mid-line,
    // and the bar at the top would never hear of it
    <div className={compact ? "bg-[var(--bg)]" : "h-full overflow-y-auto bg-[var(--bg)]"}>
      <ProductPage id={id} p={p} />
    </div>
  );
}

// ---------- Repository view: files, a README, and the way to the source ----------

// The key files of a project of this kind. A stand-in for the listing until the repositories are public: it follows
// from the stack in content.ts, nothing is fetched.
// A public repository shows what is really in it: the file list and the README come from GitHub when the
// window opens. Nothing is made up; a project without a public repository shows no files at all.
type RepoData = { files: { name: string; dir: boolean }[]; readme: string | null };

const repoCache = new Map<string, Promise<RepoData>>();

function loadRepo(slug: string) {
  let hit = repoCache.get(slug);
  if (!hit) {
    const api = `https://api.github.com/repos/${slug}`;
    hit = Promise.all([
      fetch(`${api}/contents`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("contents")))),
      fetch(`${api}/readme`, { headers: { Accept: "application/vnd.github.raw+json" } })
        .then((r) => (r.ok ? r.text() : null))
        .catch(() => null),
    ]).then(([list, readme]) => ({
      files: (list as { name: string; type: string }[])
        .map((f) => ({ name: f.name, dir: f.type === "dir" }))
        .sort((x, y) => Number(y.dir) - Number(x.dir) || x.name.localeCompare(y.name)),
      readme,
    }));
    repoCache.set(slug, hit);
    hit.catch(() => repoCache.delete(slug));
  }
  return hit;
}


// The files at the top of a public repository, read from GitHub when the page opens. Nothing is made up: if GitHub
// doesn't answer, the page says so and points to it.
function RepoFiles({ repo }: { repo: string }) {
  const { compact } = useChrome();
  const slug = repo.replace(/^https?:\/\/github\.com\//, "");
  const [data, setData] = useState<RepoData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let dead = false;
    loadRepo(slug)
      .then((d) => !dead && setData(d))
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [slug]);
  return (
    <section className={`${compact ? "px-5" : "px-10 @max-[559px]:px-6"} pt-8`}>
      <SectionHeader mac={!compact}>{`Files on GitHub, ${slug}`}</SectionHeader>
      <List mac={!compact}>
        {data ? (
          data.files.map((f) => (
            <ListRow
              key={f.name}
              mac={!compact}
              href={`${repo}/${f.dir ? "tree" : "blob"}/HEAD/${f.name}`}
              icon={<span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--accent-text)]">{f.dir ? <Sym icon="folder" size={16} fill /> : <Sym icon={FileText} size={16} className="text-ink-2" />}</span>}
              title={<span className="font-mono text-[12.5px]">{f.name}</span>}
              chevron={compact}
            />
          ))
        ) : failed ? (
          <div className={`p-4 text-ink-2 ${compact ? "t-sub" : "m-body"}`}>GitHub didn&apos;t answer. The files are one tap away on GitHub.</div>
        ) : (
          <div className="space-y-2.5 p-4" aria-label="Loading files from GitHub" role="status">
            {[52, 38, 64, 44].map((w) => (
              <div key={w} className="skeleton h-4 rounded-[6px]" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
      </List>
    </section>
  );
}
