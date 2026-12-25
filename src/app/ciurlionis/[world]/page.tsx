import type { Metadata } from "next";
import { painter, stories } from "@/ciurlionis";
import World from "../World";

const SITE = "https://augustasarmalis.com";

export const dynamicParams = false;
export const generateStaticParams = () => stories.map((s) => ({ world: s.slug }));

type Props = { params: Promise<{ world: string }> };
const find = async (params: Props["params"]) => {
  const { world } = await params;
  return stories.findIndex((s) => s.slug === world);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = stories[await find(params)];
  const url = `/ciurlionis/${s.slug}/`;
  const title = `${s.title} · Čiurlionio takais · Augustas Armalis`;
  const description = `${s.title} (${s.year}) by ${painter.short}, rebuilt as a world you fly a paper plane through. ${s.painted}`;
  const image = `/og/ciurlionis-${s.slug}.jpg`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, siteName: "Augustas Armalis", title, description, images: [{ url: image, width: 1200, height: 630, alt: `${s.title} by ${painter.short} beside the world made from it` }] },
    twitter: { card: "summary_large_image", creator: "@augustasdesign", title, description, images: [image] },
  };
}

// One painting and its world, on a page of their own: something to send.
export default async function Painting({ params }: Props) {
  const i = await find(params);
  const s = stories[i];
  const before = stories[(i + stories.length - 1) % stories.length];
  const after = stories[(i + 1) % stories.length];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CreativeWork",
        name: `${s.title}, a world to fly through`,
        url: `${SITE}/ciurlionis/${s.slug}/`,
        description: s.flown,
        image: `${SITE}/ciurlionis/${s.world}.webp`,
        creator: { "@id": `${SITE}/#person` },
        isPartOf: { "@id": `${SITE}/ciurlionis/#work` },
        isBasedOn: { "@type": "VisualArtwork", name: s.title, dateCreated: s.year.replace("–", "/"), image: `${SITE}${s.file}`, creator: { "@type": "Person", name: painter.name } },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [["Augustas Armalis", "/"], ["Čiurlionio takais", "/ciurlionis/"], [s.title, `/ciurlionis/${s.slug}/`]].map(([name, path], n) => ({ "@type": "ListItem", position: n + 1, name, item: `${SITE}${path}` })),
      },
    ],
  };
  return (
    <main className="relative min-h-[100svh] bg-[#0c0f17] text-[#f2f1ec] [text-wrap:pretty]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="absolute inset-x-0 top-0 z-10 bg-[linear-gradient(rgb(8_10_16/0.6),transparent)] pb-10 text-[14px]">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between px-5 pt-6 sm:px-10">
          <a href="/ciurlionis/" lang="lt" className="-m-2 p-2 underline-offset-4 hover:underline">Čiurlionio takais</a>
          <a href="/" className="-m-2 p-2 underline-offset-4 hover:underline">Augustas Armalis</a>
        </div>
      </nav>
      <World s={s} eager alone />
      <nav aria-label="Paintings" className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1360px] justify-between gap-6 px-5 py-8 text-[15px] leading-snug sm:px-10">
          <a href={`/ciurlionis/${before.slug}/`} rel="prev" className="-m-2 p-2 underline-offset-4 hover:underline">
            <span className="block text-[13px] text-[#f2f1ec]/70">Previous</span>
            {before.title}
          </a>
          <a href={`/ciurlionis/${after.slug}/`} rel="next" className="-m-2 p-2 text-right underline-offset-4 hover:underline">
            <span className="block text-[13px] text-[#f2f1ec]/70">Next</span>
            {after.title}
          </a>
        </div>
      </nav>
    </main>
  );
}
