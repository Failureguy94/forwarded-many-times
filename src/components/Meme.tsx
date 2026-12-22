import Image from "next/image";
import { MEME_TEMPLATES } from "@/lib/memes";
import type { Meme } from "@/lib/types";

const OUTLINE = { textShadow: "-2px -2px 0 #000,2px -2px 0 #000,-2px 2px 0 #000,2px 2px 0 #000,0 -2px 0 #000,0 2px 0 #000,-2px 0 0 #000,2px 0 0 #000" };
const size = (s: string) => (s.length > 38 ? "text-[15px]" : s.length > 22 ? "text-[18px]" : "text-[23px]");

export function MemeImage({ meme }: { meme: Meme }) {
  const t = MEME_TEMPLATES[meme.template] ?? MEME_TEMPLATES["uncle-glass"];
  const alt = `Meme: ${meme.top} / ${meme.bottom}`;
  return (
    <figure className="relative w-[270px] max-w-full aspect-square overflow-hidden rounded-xl bg-black" role="img" aria-label={alt}>
      <Image src={`/memes/${t.file}`} alt="" fill unoptimized sizes="270px" className="object-cover" />
      {t.panels ? (
        <figcaption className="absolute inset-y-0 right-0 w-1/2 grid grid-rows-2 text-black font-bold leading-tight text-center text-[15px]">
          <span className="flex items-center justify-center p-2 break-words min-w-0">{meme.top}</span>
          <span className="flex items-center justify-center p-2 break-words min-w-0">{meme.bottom}</span>
        </figcaption>
      ) : (
        <figcaption className="absolute inset-0 flex flex-col justify-between p-2 text-center font-black uppercase leading-[1.05] text-white" style={OUTLINE}>
          <span className={size(meme.top)}>{meme.top}</span>
          <span className={size(meme.bottom)}>{meme.bottom}</span>
        </figcaption>
      )}
    </figure>
  );
}
