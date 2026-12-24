// One table on a phone: who's here, what you feel like, which places, where you eat. Every step is one
// screen with one question and one thing to press; this file only says which one it is now
// (2026-12-21: it used to be all of them, in a thousand lines).
import { useEffect, useState } from "preact/hooks";
import type { Phase, RoomView } from "../../room/protocol";
import { Mascot } from "../art/mascot";
import { draft, opening } from "../draft";
import { t } from "../i18n";
import { prefs } from "../prefs";
import { send, toast, useApp } from "../store";
import { useTicket, type Ticket } from "../ticket";
import { satDown } from "../track";
import { Btn, DemoBanner, Message, MotionScreen, TopBar, atTable } from "./common";
import { Cards } from "./Cards";
import { Duel } from "./Duel";
import { Finding, Looking } from "./Finding";
import { DietSheet } from "./DietCard";
import { Late, Lobby, NameSheet, leads, useDiet } from "./Lobby";
import { Mood } from "./Mood";
import { Result } from "./Result";
import { Across } from "./Seats";
import { Spin } from "./Spin";

/** The two sheets about yourself: what you don't eat, and your name. */
export type Mine = "diet" | "name";

/** Which of the bar's four pips a phase lights. */
const STEP: Record<Phase, number> = { lobby: 0, mood: 1, finding: 1, cards: 2, duel: 2, spin: 3, result: 3 };

export function Table({ home }: { home: () => void }) {
  const { view: v, status, fatal, me } = useApp();
  // What you're saying about yourself, in a sheet: kept here, above the steps, so the host starting
  // the round doesn't throw away what's being typed.
  const [sheet, setSheet] = useState<Mine | null>(null);
  const answer = useDiet();
  // A saved diet card answers by itself, in the lobby or for someone who comes in later.
  const unanswered = !!v && !v.you.limits;
  useEffect(() => {
    if (unanswered && me?.card) send({ t: "limits", limits: me.card });
  }, [unanswered, me?.card]);

  // A signed-in phone with no name yet goes by its account's (it can still be changed: your own seat).
  const nameless = !!v && !v.you.name;
  useEffect(() => {
    const n = me?.user?.name?.trim().slice(0, 16);
    if (!n || !nameless || prefs.name) return;
    prefs.name = n;
    send({ t: "name", name: n });
  }, [me?.user?.name, nameless]);

  const ticket = useTicket(v);
  const guest = v && !v.you.host ? v.code : null;
  useEffect(() => {
    if (guest) satDown(guest);
  }, [guest]);

  // Straight from the home page's line: it's looking already, whatever the connection is doing.
  if (!v && !fatal && opening.code && opening.ask) {
    return (
      <main class="page phase-finding">
        <TopBar title="title" noBack step={STEP.finding} />
        {status === "reconnecting" && <Message class="small">{t("reconnecting")}</Message>}
        <Looking liked={draft.get()?.likes ?? []} ask={opening.ask!}><Across face="think" /></Looking>
      </main>
    );
  }
  if (fatal || !v) {
    return (
      <main class="page">
        <TopBar title="title" home={home} />
        <div class="say-page">
          <Mascot face={fatal ? "oops" : "think"} />
          <div class="said" role={fatal ? "alert" : "status"}><h2>{t(!fatal ? "connecting" : fatal === "identity" ? "identity" : fatal === "full" ? "roomFull" : "noRoom")}</h2></div>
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
  // Straight here from the home page's line, and nobody else at the table: the step before is the line,
  // still there to change.
  const said = v.direct && v.phase === "cards" && v.you.host && atTable(v).length < 2;
  const back = () => (said ? home() : leads(v) ? send({ t: "back", phase: v.phase }) : toast(t("backHostOnly")));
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
      <MotionScreen scene={late ? "late" : v.phase}>{late ? <Late v={v} ask={setSheet} /> : <Screen v={v} home={home} ask={setSheet} ticket={ticket} />}</MotionScreen>
      {sheet === "diet" && <DietSheet initial={v.you.limits ?? me?.card ?? null} saved={!!me?.user} onDone={answer} close={() => setSheet(null)} />}
      {sheet === "name" && <NameSheet now={v.you.name} close={() => setSheet(null)} />}
    </main>
  );
}

function Screen({ v, home, ask, ticket }: { v: RoomView; home: () => void; ask: (what: Mine) => void; ticket: Ticket | null }) {
  switch (v.phase) {
    case "lobby":
      return <Lobby v={v} ask={ask} ticket={ticket} />;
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
      return <Result v={v} home={home} ticket={ticket} />;
  }
}
