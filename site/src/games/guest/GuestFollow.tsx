import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Heat } from "../../data/truthDare";
import { followed, type Guest } from "../../data/truthGuests";
import type { Lang, T } from "../../i18n";
import { holdBackground } from "../../lib/music";
import type { TruthShow } from "../../shared/protocol";
import type { GuestPerson, Tell } from "./GuestStage";
import { guestName, lightOf } from "./TruthGuest";
import "./guest.css";

/*
 * 串场: a piece that one phone plays and every other screen at the table follows as it goes (你画我猜, 戏精大赏). The big screen shows it over
 * the whole of its picture; without one, everybody's phone has the drawing. A play is watched in the room, so only the phone of whoever has the
 * other part comes up, with their lines.
 */
export type FollowProps = {
  show: TruthShow;
  lang: Lang;
  heat: Heat;
  /** whoever plays it: their name, and their face */
  by: string;
  face?: ReactNode;
  people: GuestPerson[];
  /** the seat the card named (左边的人), while nobody has said who that is */
  aside?: T;
  tv: boolean;
  sound: boolean;
  /** another big screen has the table's sound */
  second: boolean;
  /** stops it, for whoever may (the host) */
  onQuit?: () => void;
  /** puts it away on this phone */
  onHide: () => void;
};

const Draw = lazy(() => import("./DrawWatch"));
const Act = lazy(() => import("./ActWatch"));
const Part = lazy(() => import("./ActBit"));
/** (their files, while the card is up) */
export const fetchFollow = (guest: Guest, tv: boolean) => void (guest.game === "draw" ? import("./DrawWatch") : guest.game === "act" ? (tv ? import("./ActWatch") : import("./ActBit")) : Promise.resolve()).catch(() => {});

export function GuestFollow({ me, tell, here = true, onQuit, ...rest }: Omit<FollowProps, "onHide"> & { me: string; tell: Tell; /** the drawing comes up here too: nobody has a big screen to look at */ here?: boolean }) {
  const p = { ...rest, onQuit };
  const { show, tv, lang } = p;
  const { guest, live } = show;
  // the other part of the play is mine
  const mine = guest.game === "act" && !tv && live?.with === me;
  const up = followed(guest) && show.by !== me && (tv || (guest.game === "draw" && here) || mine);
  const [hidden, setHidden] = useState(false);
  useEffect(() => setHidden(false), [show.at]);
  const on = up && !hidden;
  useEffect(() => {
    if (!on) return;
    return holdBackground();
  }, [on]);
  if (!on) return null;
  const hide = () => setHidden(true);
  const stage = (
    <div className="tg-stage" data-on data-tv={tv || undefined} data-follow style={lightOf(guest)} role={tv ? undefined : "dialog"} aria-modal={!tv || undefined} aria-label={guestName(guest, lang)}>
      <Quietly onLost={hide}>
        <Suspense fallback={null}>
          {guest.game === "draw" ? (
            <Draw {...p} onHide={hide} />
          ) : mine ? (
            <Part guest={guest} lang={lang} heat={p.heat} people={p.people} who={p.by} tv={false} sound={false} seed={show.seed ?? show.at} live={live} aside={p.aside} tell={tell} part={1} onOver={onQuit ?? hide} />
          ) : (
            <Act {...p} onHide={hide} />
          )}
        </Suspense>
      </Quietly>
    </div>
  );
  return tv ? stage : createPortal(stage, document.body);
}

/** It didn't come, or broke: this screen goes on without. */
class Quietly extends Component<{ children: ReactNode; onLost: () => void }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() {
    return { broke: true };
  }
  componentDidCatch() {
    this.props.onLost();
  }
  render() {
    return this.state.broke ? null : this.props.children;
  }
}
