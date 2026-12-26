import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { GAME_BY_ID } from "../games/registry";
import { type Lang, type T } from "../i18n";
import { parse } from "../router";
import type { Passed } from "../shared/passed";
import { Art } from "../ui/Art";
import "../styles/passed.css";

/** the places on this site people pass things on from, by how their address begins; the picture of each goes by the same name */
const PLACES: Record<string, T> = {
  tuan: { zh: "温村好物", en: "Van Finds" },
  split: { zh: "两清", en: "All Square" },
  when: { zh: "约时间", en: "When Works" },
  go: { zh: "玩什么", en: "What's On" },
  eat: { zh: "随便", en: "Whatever's Fine" },
};
/** where an address leads, and whose picture stands for it */
function placeOf(path: string, lang: Lang): { name: string; art?: string; go: string } {
  const first = path.split(/[/?]/)[1] ?? "";
  const zh = lang === "zh";
  if (first in PLACES) return { name: PLACES[first][lang], art: first, go: zh ? `去${PLACES[first].zh}` : `Open in ${PLACES[first].en}` };
  const route = parse(path.split("?")[0]);
  const id = route.kind === "game" ? route.id : route.kind === "home" ? route.game : undefined;
  return id ? { name: GAME_BY_ID[id].name[lang], art: id, go: zh ? "去玩" : "Play it" } : { name: "changle", go: zh ? "去看看" : "Take a look" };
}

/** Something passed on to a friend, in a chat (shared/passed.ts): its picture, what it is, and the way to it. All of it is the link. */
export function PassedOn({ it, lang }: { it: Passed; lang: Lang }) {
  const place = placeOf(it.path, lang);
  const [noPic, setNoPic] = useState(false);
  const pic = it.pic && place.art === "tuan" && !noPic ? `/tuan/img/${it.pic}/m` : null;
  return (
    <a className="passed" href={it.path} aria-label={`${it.words}，${place.name}`}>
      {pic && <img className="passed-pic" src={pic} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setNoPic(true)} />}
      <span className="passed-what">
        {!pic && place.art && <Art name={place.art} eager />}
        <strong>{it.words}</strong>
      </span>
      <span className="passed-go">
        {place.go}
        <ChevronRight aria-hidden="true" />
      </span>
    </a>
  );
}
