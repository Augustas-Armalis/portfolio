import { painter, type Story } from "@/ciurlionis";

// One painting, hung in front of the world that was made from it. On /ciurlionis there are ten of these under each
// other, and the title leads to the painting's own page; there (`alone`) it is the whole page.
export default function World({ s, eager, alone }: { s: Story; eager?: boolean; alone?: boolean }) {
  const load = eager ? "eager" : "lazy";
  const Title = alone ? "h1" : "h2";
  return (
    <div className={`relative isolate flex flex-col justify-end overflow-hidden max-md:min-h-0 ${alone ? "min-h-[100svh]" : "min-h-[min(100svh,980px)]"}`}>
      <img
        src={`/ciurlionis/${s.world}.webp`}
        srcSet={`/ciurlionis/${s.world}-960.webp 960w, /ciurlionis/${s.world}.webp 1920w`}
        sizes="(max-width: 767px) 160vw, 100vw"
        width={1920}
        height={1080}
        alt={`${s.title} as a world: ${s.flown}`}
        loading={load}
        decoding="async"
        className="inset-0 -z-10 h-full w-full object-cover max-md:aspect-[4/3] md:absolute"
      />
      <div aria-hidden className="absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgb(8_10_16/0.72)_0%,rgb(8_10_16/0.46)_32%,transparent_62%)] md:block" />
      <div className="mx-auto w-full max-w-[1360px] px-5 pb-12 max-md:-mt-16 sm:px-10 md:pb-[clamp(36px,7vh,80px)]">
        <img
          src={s.file}
          width={s.w}
          height={s.h}
          alt={`${s.title}, ${s.year}, by ${painter.short}. ${s.painted}`}
          loading={load}
          decoding="async"
          className="h-auto max-h-[46svh] w-auto max-w-[min(68vw,340px)] shadow-[0_2px_4px_rgb(0_0_0/0.35),0_24px_60px_-12px_rgb(0_0_0/0.65)]"
        />
        <Title className={`mt-6 font-medium leading-[1.08] ${alone ? "text-[clamp(32px,4vw,60px)] tracking-[-0.045em]" : "text-[clamp(24px,2.4vw,36px)] tracking-[-0.035em]"}`}>
          {alone ? s.title : <a href={`/ciurlionis/${s.slug}/`} className="underline-offset-[0.16em] hover:underline hover:decoration-1">{s.title}</a>}
        </Title>
        <p className="mt-1 text-[14px] text-[#f2f1ec]/70">{alone ? `${painter.short}, ${s.year}` : s.year}</p>
        <p className="mt-3 max-w-[44ch] text-[clamp(16px,1.15vw,18px)] leading-[1.5] text-[#f2f1ec]/90">
          {s.painted} {s.flown}
        </p>
        <a href={`/?fly=${s.world}`} className="mt-5 inline-flex h-11 items-center rounded-full bg-[#f2f1ec] px-5 text-[15px] font-medium text-[#0c0f17] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]">
          Fly here
        </a>
      </div>
    </div>
  );
}
