import type { Metadata } from "next";
import Experience from "@/components/Experience";
import { novel, projects, wallpapers } from "@/content";
import { linkOf, links, shareImage, type AppLink } from "@/links";

const SITE = "https://augustasarmalis.com";

export const dynamicParams = false;
export const generateStaticParams = () => links.map((l) => ({ path: l.path.split("/") }));

type Props = { params: Promise<{ path: string[] }> };
const find = async (params: Props["params"]) => linkOf((await params).path.join("/"))!;

const describe = (l: AppLink) => {
  const first = projects[l.app]?.story?.[0];
  if (l.song) return `${l.title}, a piece of music by ${l.song.artist}. ${l.line}`;
  const text = first && l.line.length < 90 ? `${l.line} ${first}` : l.line;
  return text.length <= 160 ? text : `${text.slice(0, text.lastIndexOf(" ", 157))}…`;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await find(params);
  const title = `${l.title} · Augustas Armalis`;
  const description = describe(l);
  const images = [{ url: shareImage(l), width: 1200, height: 630, alt: `${l.title}, by Augustas Armalis` }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${l.path}/` },
    openGraph: { type: l.song ? "music.song" : "website", url: `/${l.path}/`, siteName: "Augustas Armalis", title, description, images },
    twitter: { card: "summary_large_image", creator: "@augustasdesign", title, description, images: [shareImage(l)] },
  };
}

const jsonLd = (l: AppLink) => {
  const url = `${SITE}/${l.path}/`;
  const by = { "@id": `${SITE}/#person` };
  const base = { "@id": `${url}#thing`, name: l.title, url, description: l.line, creator: by, ...(l.image ? { image: `${SITE}${l.image}` } : {}) };
  const p = projects[l.app];
  const thing = l.song
    ? { "@type": "MusicRecording", ...base, byArtist: by, duration: `PT${Math.floor(l.song.duration / 60)}M${l.song.duration % 60}S`, datePublished: String(l.song.year) }
    : l.app === "novel"
      ? { "@type": "Book", ...base, author: by, alternateName: novel.english, inLanguage: "lt" }
      : { "@type": p ? "CreativeWork" : "WebPage", ...base, ...(p?.link ? { sameAs: p.link.href } : {}) };
  return {
    "@context": "https://schema.org",
    "@graph": [
      thing,
      {
        "@type": "BreadcrumbList",
        itemListElement: [{ path: "", title: "Augustas Armalis" }, ...(l.song ? [linkOf("music")!] : []), l].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.title, item: x.path ? `${SITE}/${x.path}/` : `${SITE}/` })),
      },
    ],
  };
};

// The desktop, opened on one thing. Its words are also here as plain text under the desktop, for a search engine and
// for a reader without JavaScript.
export default async function LinkPage({ params }: Props) {
  const l = await find(params);
  const p = projects[l.app];
  const wall = wallpapers.find((w) => w.src.includes("foggy-sunrise")) ?? wallpapers[0];
  const phone = wallpapers.find((w) => w.src.includes("golden-peaks")) ?? wall;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(l)) }} />
      <noscript>
        <style>{`main{display:none!important}#words{position:static!important;visibility:visible!important}`}</style>
      </noscript>
      <article id="words" inert className="fixed inset-0 overflow-hidden p-8 [text-wrap:pretty]">
        <h1>{l.title}</h1>
        <p>{l.line}</p>
        {!l.song && (p?.story ?? (l.app === "novel" ? novel.intro : [])).map((x) => <p key={x}>{x}</p>)}
        {p && (
          <ul>
            {[p.role && `Role: ${p.role}`, p.years, ...p.numbers.map((n) => `${n.label}: ${n.value}`)].filter(Boolean).map((x) => <li key={x as string}>{x}</li>)}
          </ul>
        )}
        {p?.link && <a href={p.link.href}>{p.link.label}</a>}
        <nav>
          <a href="/">Augustas Armalis</a> <a href="/ciurlionis/">Čiurlionio takais</a>{" "}
          {links.map((x) => <a key={x.path} href={`/${x.path}/`}>{x.title} </a>)}
        </nav>
      </article>
      <Experience open={{ app: l.app, song: l.song?.id, wall: wall.src, phoneWall: phone.phone ?? phone.src }} />
    </>
  );
}
