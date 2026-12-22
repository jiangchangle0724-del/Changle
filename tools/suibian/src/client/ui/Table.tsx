// One table on a phone: who's here, what you feel like, which places, where you eat. Every step is one
// screen with one question and one thing to press; this file only says which one it is now
// (2026-12-21: it used to be all of them, in a thousand lines).
import { useEffect } from "preact/hooks";
import type { Phase, RoomView } from "../../room/protocol";
import { Mascot } from "../art/mascot";
import { t } from "../i18n";
import { send, toast, useApp } from "../store";
import { Btn, DemoBanner, Message, MotionScreen, TopBar } from "./common";
import { Cards } from "./Cards";
import { Duel } from "./Duel";
import { Finding } from "./Finding";
import { Late, Lobby, leads } from "./Lobby";
import { Mood } from "./Mood";
import { Result } from "./Result";
import { Spin } from "./Spin";

/** Which of the bar's four pips a phase lights. */
const STEP: Record<Phase, number> = { lobby: 0, mood: 1, finding: 1, cards: 2, duel: 2, spin: 3, result: 3 };

export function Table({ home }: { home: () => void }) {
  const { view: v, status, fatal, me } = useApp();
  // A saved diet card answers by itself, in the lobby or for someone who comes in later.
  const unanswered = !!v && !v.you.limits;
  useEffect(() => {
    if (unanswered && me?.card) send({ t: "limits", limits: me.card });
  }, [unanswered, me?.card]);

  if (fatal || !v) {
    return (
      <main class="page">
        <TopBar title="title" home={home} />
        <div class="say-page">
          <Mascot face={fatal ? "oops" : "think"} />
          <h2 role={fatal ? "alert" : "status"}>{t(!fatal ? "connecting" : fatal === "identity" ? "identity" : fatal === "full" ? "roomFull" : "noRoom")}</h2>
          {fatal && <Btn kind="primary" onClick={home}>{t("home")}</Btn>}
        </div>
      </main>
    );
  }

  // Someone who comes in once it has started still says what they can't eat first: the cards carry
  // notes for it. After the result there's nothing left to choose.
  const late = unanswered && !me?.card && v.phase !== "lobby" && v.phase !== "spin" && v.phase !== "result";
  // In the rounds, the bar's back is the step before, for the whole table (Steve, 2026-11-26); only
  // whoever leads it can take it there.
  const round = !late && (v.phase === "mood" || v.phase === "cards" || v.phase === "duel");
  const back = () => (leads(v) ? send({ t: "back", phase: v.phase }) : toast(t("backHostOnly")));
  return (
    <main class={`page phase-${late ? "late" : v.phase}`}>
      <TopBar
        title={v.phase === "result" ? "pickTitle" : "table"}
        vars={{ code: v.code }}
        home={home}
        back={round ? back : undefined}
        noBack={v.phase === "finding" || v.phase === "spin"}
        step={STEP[v.phase]}
      />
      {status === "reconnecting" && <Message class="small">{t("reconnecting")}</Message>}
      <DemoBanner demo={v.demo} />
      <MotionScreen scene={late ? "late" : v.phase}>{late ? <Late v={v} /> : <Screen v={v} home={home} />}</MotionScreen>
    </main>
  );
}

function Screen({ v, home }: { v: RoomView; home: () => void }) {
  switch (v.phase) {
    case "lobby":
      return <Lobby v={v} />;
    case "mood":
      return <Mood key={v.round} v={v} />;
    case "finding":
      return <Finding v={v} />;
    case "duel":
      return v.duel ? <Duel v={v} /> : null;
    case "cards":
      return <Cards key={v.round} v={v} />;
    case "spin":
      return <Spin v={v} />;
    default:
      return <Result v={v} home={home} />;
  }
}
