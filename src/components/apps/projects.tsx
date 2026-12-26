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
  if (g === "soon") return "Coming soon";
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

// A studio's clients: those with a case study first, each with its share picture (the first across the whole width, the
// rest two to a row) that opens it on webstern.co, then every other client in a row of text.
function Clients({ list }: { list: NonNullable<Project["clients"]> }) {
  const { compact } = useChrome();
  const openLink = useOpenLink();
  const cards = list.filter((c) => c.card);
  const rows = list.filter((c) => !c.card);
  return (
    <section className={`${compact ? "px-5" : "px-10 @max-[559px]:px-6"} pt-8`}>
      <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">Client work</h2>
      <ul className={`mt-4 grid gap-x-5 gap-y-8 ${compact ? "grid-cols-1" : "grid-cols-2 @max-[559px]:grid-cols-1"}`}>
        {cards.map((c, i) => {
          const status = c.soon ? "Case study coming soon" : "Case study";
          return (
            <li key={c.name} className={i ? "" : "col-span-full"}>
              <button type="button" onClick={() => c.href && openLink(c.href)} aria-label={`${c.name}, ${status.toLowerCase()}`} className="group block w-full text-left outline-none">
                <span className="press lift media-s block w-full bg-[var(--fill-2)] bg-cover bg-center group-focus-visible:ring-[3px] group-focus-visible:ring-[var(--accent)]" style={blurOf(c.card!)}>
                  <Pic src={i ? (copiesOf(c.card!)?.grid ?? c.card!) : c.card!} name={c.name} className="aspect-[1200/630]" />
                </span>
                <span className="mt-3 flex items-baseline justify-between gap-4">
                  <span className={`text-ink ${compact ? "t-headline" : "text-[16px] font-semibold tracking-[-0.01em]"}`}>{c.name}</span>
                  <span className={`t-sub inline-flex shrink-0 items-center gap-0.5 ${c.soon ? "text-[var(--label-2)]" : "text-[var(--accent-text)]"}`}>
                    {c.soon ? "Coming soon" : "Case study"}
                    {!c.soon && <Sym icon={ArrowUpRight} size={13} weight="medium" />}
                  </span>
                </span>
                <span className="t-sub mt-1 block max-w-[62ch] text-[var(--label-2)] [text-wrap:pretty]">{c.body}</span>
              </button>
              {c.quote && (
                <p className="t-sub mt-2.5 border-l-2 border-[var(--separator-opaque)] pl-3 text-ink [text-wrap:pretty]">
                  &ldquo;{c.quote.text}&rdquo;
                  <span className="t-foot mt-0.5 block text-[var(--label-2)]">{c.quote.by}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > 0 && (
        <ul className="mt-9">
          {rows.map((c) => (
            <li key={c.name} className={`flex gap-x-5 gap-y-0.5 py-3 shadow-[inset_0_0.5px_0_var(--separator-opaque)] ${compact ? "flex-col" : "@max-[559px]:flex-col"}`}>
              <span className={`t-sub shrink-0 font-semibold text-ink ${compact ? "" : "w-[132px] @max-[559px]:w-auto"}`}>{c.name}</span>
              <span className="t-sub min-w-0 flex-1 text-[var(--label-2)] [text-wrap:pretty]">{c.body}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// The studio's screens, all the same size in a grid; any opens in Quick Look, and the button leads to the rest.
function Screens({ g, look }: { g: NonNullable<Project["gallery"]>; look: (src: string) => void }) {
  const { compact } = useChrome();
  const openLink = useOpenLink();
  return (
    <section className={`${compact ? "px-5" : "px-10 @max-[559px]:px-6"} pt-10`} aria-label={g.title}>
      <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">{g.title}</h2>
      <p className="t-sub mt-0.5 text-[var(--label-2)] [text-wrap:pretty]">{g.line}</p>
      <div className={`mt-3.5 grid gap-2.5 ${compact ? "grid-cols-2" : "grid-cols-3 @max-[559px]:grid-cols-2"}`}>
        {g.items.map((x) => (
          <button type="button" key={x.src} onClick={() => look(x.src)} aria-label={`${x.name}, a picture`} className="press lift media-s block w-full bg-[var(--fill-2)] bg-cover bg-center" style={blurOf(x.src)}>
            <Pic src={copiesOf(x.src)?.grid ?? x.src} name={x.name} className="aspect-[16/10]" />
          </button>
        ))}
      </div>
      <Btn size={compact ? "lg" : "md"} variant="bordered" onClick={() => openLink(g.more.href)} icon={<Sym icon={ArrowUpRight} size={compact ? 16 : 13} weight="semibold" />} className="mt-5">
        {g.more.label}
      </Btn>
    </section>
  );
}

function ProductPage({ id, p }: { id: AppId; p: Project }) {
  const { compact } = useChrome();
  const openLink = useOpenLink();
  const pics = [p.image, ...(p.images ?? [])].filter((x): x is string => !!x);
  // everything Quick Look can step through: the pictures at the top, then the gallery
  const all = [...pics.map((src) => ({ src, name: p.name })), ...(p.gallery?.items ?? [])];
  const [look, setLook] = useState<number | null>(null);
  // one picture or film by itself takes the whole width
  const alone = pics.length + (p.video ? 1 : 0) === 1;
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
          <div className="eyebrow text-[var(--label-2)]">{eyebrowOf(id, p)}</div>
          <h1 className={`mt-0.5 font-bold leading-[1.1] tracking-[-0.025em] text-ink [text-wrap:balance] ${compact ? "text-[24px]" : "text-[30px]"}`}>{p.name}</h1>
          {p.what && <p className={`mt-1 text-[var(--label-2)] [text-wrap:pretty] ${compact ? "t-sub" : "t-body"}`}>{p.what}</p>}
          {p.get && (
            <div className="mt-3 flex items-center gap-3">
              <Btn variant="prominent" capsule onClick={() => openLink(p.get!.href)} className="!min-w-[76px] !px-5 !text-[15px] !font-bold">
                {p.get.label}
              </Btn>
              {p.get.sub && <span className="t-cap leading-tight text-[var(--label-2)]">{p.get.sub}</span>}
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
          <button type="button" onClick={() => setLook(0)} aria-label={`${p.name}, picture 1`} className="press media block w-full bg-[var(--fill-2)] bg-cover bg-center" style={blurOf(pics[0])}>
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
                className={`press lift media-s bg-[var(--fill-2)] bg-cover bg-center ${compact && pics.length > 3 ? "w-[44%] shrink-0 snap-start" : ""}`}
                style={blurOf(src)}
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
              <div className={`media shrink-0 snap-start bg-black ${alone ? "w-full" : compact ? "w-[86%]" : "w-[min(600px,80%)]"}`}>
                <video src={p.video.src} poster={p.video.poster} controls playsInline muted loop preload="none" className="block aspect-[720/497] w-full object-cover" aria-label={`${p.name}, a film of it working`} />
              </div>
            )}
            {pics.map((src, i) => (
              <button
                type="button"
                key={src}
                onClick={() => setLook(i)}
                aria-label={`${p.name}, picture ${i + 1}`}
                className={`press lift media shrink-0 snap-start bg-[var(--fill-2)] ${isTall(src) ? (compact ? "w-[44%]" : "w-[min(220px,34%)]") : alone ? "w-full" : compact ? "w-[86%]" : "w-[min(600px,80%)]"}`}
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
      {p.clients && <Clients list={p.clients} />}
      {p.gallery && <Screens g={p.gallery} look={(src) => setLook(all.findIndex((x) => x.src === src))} />}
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
