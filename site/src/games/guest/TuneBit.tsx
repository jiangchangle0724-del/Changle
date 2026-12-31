import { useState } from "react";
import type { Guest } from "../../data/truthGuests";
import { AV_COLORS } from "../../lib/people";
import type { Person } from "../../lib/crowd";
import { OneTune } from "../../party/king/play/OneTune";
import { raced, recordFor } from "../../shared/kingPlay";
import type { BitProps, GuestPerson } from "./GuestStage";
import { TRUTH_HOME } from "./TruthTune";

/**
 * 猜歌名 for a dare, on one phone in the middle of the table: three songs on that game's own table, the way 国王游戏 borrows it
 * (party/king/play/OneTune.tsx). One alone picks from four titles; two, or everybody, slap their own 团子 first. (At an online table the
 * game itself comes up, on every phone and the big screen: TruthTune.tsx.)
 */
export default function TuneBit({ guest, lang, people, partner, aside, onOver }: BitProps) {
  const zh = lang === "zh";
  const { how } = guest as Extract<Guest, { game: "tune" }>;
  const person = (p: GuestPerson): Person => ({ id: p.id, name: p.name, ...(AV_COLORS.includes(p.color) ? { c: AV_COLORS.indexOf(p.color) } : {}), ...(p.hat ? { h: p.hat } : {}) });
  const [cast] = useState(() => {
    const all = people.map(person);
    if (how === "all") return all;
    if (how === "solo") return all.slice(0, 1);
    // (the one across the table, whom this phone can't name unless it has been told how they sit: in a colour of their own, as far from the
    // other one's as there is)
    const far = ((all[0].c ?? 0) + Math.floor(AV_COLORS.length / 2)) % AV_COLORS.length;
    return [all[0], partner ? person(partner) : { id: "them", name: aside ? aside[lang] : zh ? "对手" : "Them", c: far }];
  });
  const [rec] = useState(() => recordFor(zh ? "zh" : "en", new Date(), Math.random));
  return (
    // (a page of its own, with a page's margins, that scrolls when a small phone has to)
    <div className="tg-tune">
      <div className="app">
        <OneTune
          people={cast}
          rec={rec}
          home={TRUTH_HOME}
          onWrong={(_name, then) => then()}
          onDone={({ scores, named }) => {
            const r = raced(cast.map((p) => p.id), scores, { all: how === "all", named });
            const name = (id: string) => cast.find((p) => p.id === id)?.name ?? "";
            onOver(r.lose.includes(cast[0].id) ? "lost" : "won", { win: r.win.map(name), lose: r.lose.map(name) });
          }}
          onStop={() => onOver("done")}
        />
      </div>
    </div>
  );
}
