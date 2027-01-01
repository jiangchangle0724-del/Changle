import { useLayoutEffect } from "react";
import type { TuneHow } from "../../data/truthGuests";
import type { Lang } from "../../i18n";
import { Curtain } from "../../party/king/play/Curtain";
import { Lent, useLentScreen } from "../../party/king/play/Lent";
import { LentTv, useLentTv } from "../../party/king/play/LentTv";
import { castLine } from "../../party/king/play/Played";
import { useSwap } from "../../party/king/play/useSwap";
import type { TruthView } from "../../shared/protocol";
import { Art } from "../../ui/Art";
import { TRUTH_HOME } from "./TruthTune";

type RaceProps = {
  play: TruthView["play"];
  how: TuneHow;
  lang: Lang;
  me: string;
  nameOf: (id: string) => string;
  /** its screen is up, and the table's own is out of sight */
  onAway: (away: boolean) => void;
};

/**
 * 猜歌名 for a dare, at a table: that game itself on every phone and the big screen, for three songs, and back to the card. The rooms server
 * runs it inside this one (shared/engine/games/kingPlay.ts), and its screens come and go behind 国王游戏's curtain (party/king/play/).
 */
export default function RaceTable({ play, how, lang, me, nameOf, onAway, runs, onLeave }: RaceProps & { /** this phone may stop it */ runs: boolean; onLeave: () => void }) {
  const swap = useSwap(!!play?.v, useLentScreen("tune"));
  useLayoutEffect(() => {
    onAway(swap.away);
    return () => onAway(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swap.away]);
  const zh = lang === "zh";
  return (
    <>
      {swap.away && <Lent play={play} runs={runs} order={null} home={TRUTH_HOME} onLeave={onLeave} />}
      <Curtain at={swap.cloth} game="tune" going={swap.going} lang={lang} who={play && castLine({ game: "tune", who: play.who, all: how === "all", lang, me, name: (id) => (id !== me ? nameOf(id) : zh ? "你" : "You") })} back={<Art name="truth" eager />} />
    </>
  );
}

/** ...on the big screen. */
export function RaceTv({ play, how, lang, nameOf, onAway, sound }: Omit<RaceProps, "me"> & { sound: boolean }) {
  const swap = useSwap(!!play?.v, useLentTv("tune"));
  useLayoutEffect(() => {
    onAway(swap.away);
    return () => onAway(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swap.away]);
  return (
    <>
      {swap.away && <LentTv play={play} sound={sound} />}
      <Curtain tv at={swap.cloth} game="tune" going={swap.going} lang={lang} who={play && castLine({ game: "tune", who: play.who, all: how === "all", lang, name: nameOf })} back={<Art name="truth" eager />} />
    </>
  );
}
