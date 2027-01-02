/**
 * Starting a ledger: a name is all it takes. As it is typed (or one of the ready ones tapped) the
 * little world on the turntable becomes the one the name asks for (worldname.ts), and a tap on it
 * offers the others. Who is in it fills up one box, face by face: you already are, the people you
 * have shared ledgers with are a tap away (familiar.ts), and anyone can come in by the link later and
 * say their own name. The currency is the one most ledgers settle in until it is changed.
 */
import { ChevronDown, ChevronRight, Import } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { Avatar } from "../account/Avatar";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { track } from "../lib/track";
import { BlankBox, boxed } from "../ui/BlankBox";
import { savedName, saveName } from "../online/config";
import { go } from "../router";
import { Button } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { RosterChip } from "../ui/RosterChip";
import { Sheet } from "../ui/Sheet";
import { MAX_MEMBERS } from "./core";
import { freshNames, nameOnce } from "./familiar";
import { CurrencyPills } from "./CurrencyPills";
import { PickFriends } from "./Friends";
import { currencyName } from "./format";
import { justStarted, pickFriends } from "./invites";
import { enterGoesTo } from "./keys";
import { Known } from "./Known";
import { MoveIn } from "./MoveIn";
import { toldOfBox } from "./net";
import { LEDGER_NAME_MAX, NAME_MAX, startLedger, tidy } from "./ops";
import { keepInSight, useKeyboardUp } from "./parts";
import { markOf, TONES } from "./people";
import type { Person } from "./shape";
import { newId, useSaved } from "./store";
import { listed, openLedger, record } from "./syncing";
import { turn } from "./turns";
import { nameIdeas } from "./season";
import { say } from "./words";
import { WorldPicture, WorldStrip } from "./World";
import { worldFor } from "./worldname";
import type { World } from "./worlds";

/** A friend's face in the chips of the others: the size of a small chip's face (src/ui/RosterChip.css, .ui-roster-sm). */
const FACE = 32;

/** Starting one, from the list or from the example: the button's press, and the sheet it opens (a group on Splitwise moves in from there, with a sheet of its own). Nobody needs to be signed in. */
export function useStartLedger(lang: Lang) {
  const [sheet, setSheet] = useState<"start" | "move" | null>(null);
  const close = () => setSheet(null);
  return {
    start: () => setSheet("start"),
    sheet: (
      <>
        <StartLedger open={sheet === "start"} onClose={close} onMoveIn={() => setSheet("move")} lang={lang} />
        <MoveIn open={sheet === "move"} onClose={close} lang={lang} />
      </>
    ),
  };
}

/** The same where it is seldom asked for (an example, the lesson's end): its sheets are on the page only from then on. */
export function useStartLater(lang: Lang) {
  const [asked, setAsked] = useState(0);
  return { start: () => setAsked((n) => n + 1), sheet: asked ? <StartNow key={asked} lang={lang} /> : null };
}
function StartNow({ lang }: { lang: Lang }) {
  const { start, sheet } = useStartLedger(lang);
  useEffect(start, []);
  return sheet;
}

/** One of the others in a ledger being started: a name typed, or a friend on changle.ca picked (by their name there). */
type Other = { name: string; friend?: Person };

/**
 * The sheet that starts a ledger: its name and its world, you, the others if you like (typed, or
 * friends on changle.ca picked, who get an invitation as it starts), and the currency it settles in.
 * Once started, the ledger comes up with its invitation open, for everyone else.
 */
function StartLedger({ open, onClose, onMoveIn, lang }: { open: boolean; onClose: () => void; onMoveIn: () => void; lang: Lang }) {
  const { me: user } = useAccount();
  const [name, setName] = useState("");
  /** the world picked, whatever the name says; none: the one the name asks for */
  const [picked, setPicked] = useState<World | null>(null);
  const [choosing, setChoosing] = useState(false);
  const world = picked ?? worldFor(name);
  // (over a phone's keyboard the sheet is as low as it goes: split.css, is-typing)
  const typing = useKeyboardUp(open);
  // (the name you go by on the site, on this phone or on your account; or in the ledger you were in last)
  const saved = useSaved();
  const [me, setMe] = useState(() => tidy(savedName(), NAME_MAX));
  const known = tidy(user?.name ?? "", NAME_MAX) || nameOnce(saved.ledgers.flatMap((l, i) => (listed(saved.held[i], user?.id ?? null) ? [{ ledger: l, me: saved.me[l.id] }] : [])));
  useEffect(() => setMe((now) => now || known), [known]);
  /** your own name is asked for only when there is none to go by; a tap on your face changes it (and then it stays asked: nothing jumps) */
  const [naming, setNaming] = useState(false);
  const asked = naming || !(known || tidy(savedName(), NAME_MAX));
  const [others, setOthers] = useState<Other[]>([]);
  const [next, setNext] = useState("");
  const [currency, setCurrency] = useState("CAD");
  const [currencies, setCurrencies] = useState(false);
  /** a friend picked whose name is already someone's here: said under the friends */
  const [clash, setClash] = useState<"nameTaken" | "full" | null>(null);
  /** where the keyboard's 下一项 goes: 账本名, then 你的名字, then 还有谁 (which adds with its own form) */
  const meField = useRef<HTMLInputElement>(null);
  const elseField = useRef<HTMLInputElement>(null);

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const here = [tidy(me, NAME_MAX), ...others.map((o) => o.name)].filter(Boolean);
  const room = MAX_MEMBERS - 1 - others.length;
  const fresh = freshNames(next, here, room);
  const clashing = others.some((o) => same(o.name, tidy(me, NAME_MAX)));
  const full = room <= 0;
  const taken = clashing || (!full && !fresh.length && !!tidy(next, NAME_MAX));
  const add = (people: Other[]) => {
    if (!people.length) return;
    haptic(8);
    setOthers([...others, ...people]);
    setNext("");
    if (elseField.current) keepInSight(elseField.current);
  };
  // (a comma after a name puts it in the box, as it does in a letter's address)
  const type = (text: string) => {
    const names = /[,，、;；]\s*$/.test(text) ? freshNames(text, here, room) : [];
    if (names.length) add(names.map((n) => ({ name: n })));
    else setNext(text);
  };
  // a name typed but not added yet still counts: people forget the Add button
  const everyoneElse: Other[] = [...others, ...fresh.map((n) => ({ name: n }))];
  const ready = !!tidy(name, LEDGER_NAME_MAX) && !!tidy(me, NAME_MAX) && !clashing;
  const friends = new Set(others.flatMap((o) => (o.friend ? [o.friend.id] : [])));
  /** A friend picked, or picked again to take back. A name typed that is theirs becomes them; one that is someone else's here can't be had twice. */
  const pick = (friend: Person) => {
    setClash(null);
    if (friends.has(friend.id)) return setOthers(others.filter((o) => o.friend?.id !== friend.id));
    const theirs = tidy(friend.name, NAME_MAX);
    const typed = others.findIndex((o) => !o.friend && same(o.name, theirs));
    if (typed >= 0) return setOthers(others.map((o, i) => (i === typed ? { ...o, friend } : o)));
    if (!theirs || same(theirs, tidy(me, NAME_MAX)) || others.some((o) => same(o.name, theirs))) return setClash("nameTaken");
    if (full) return setClash("full");
    setOthers([...others, { name: theirs, friend }]);
  };

  /** the box nobody sees was filled in: not made yet (a phone that did it by itself gets it with the next press) */
  const unseen = useRef<HTMLInputElement>(null);
  const [again, setAgain] = useState(false);
  const start = () => {
    if (!ready) return;
    const box = boxed(unseen);
    setAgain(!!box.subject);
    if (box.subject) return toldOfBox(box);
    const mine = newId();
    const people = everyoneElse.map((o) => ({ ...o, id: newId() }));
    const ledger = startLedger(newId(), name, currency, [{ id: mine, name: me }, ...people.map(({ id, name: n }) => ({ id, name: n }))]);
    track(saved.held.length ? "again" : "start", "split");
    // (it is held on this phone from here on, and made on the server as soon as that can be reached)
    openLedger(ledger, mine);
    // (nobody signed in, and no name on this phone yet: this is it, and neither the next ledger nor a game asks again)
    if (!user && !tidy(savedName(), NAME_MAX)) saveName(tidy(me, NAME_MAX));
    if (picked && picked !== worldFor(ledger.name)) record(ledger.id, { do: "world", world: picked });
    // the friends picked are invited once the server has it, as the person made for each
    pickFriends(ledger.id, people.flatMap((p) => (p.friend ? [{ to: p.friend.id, name: p.friend.name, member: p.id }] : [])));
    justStarted(ledger.id);
    turn("next", () => go({ kind: "split", id: ledger.id }), true);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "start")}
      footer={
        <>
          {again && (
            <p className="split-note" role="status">
              {say(lang, "startAgain")}
            </p>
          )}
          <Button size={typing ? "md" : "lg"} block disabled={!ready} onClick={start}>
            {say(lang, "startIt")}
          </Button>
        </>
      }
    >
      <div className={`split-form split-start is-world-${world}${typing ? " is-typing" : ""}`}>
        <div className="split-start-world">
          <button type="button" aria-expanded={choosing} aria-label={say(lang, "worldPick")} onClick={() => setChoosing(!choosing)}>
            <WorldPicture world={world} />
          </button>
        </div>
        {choosing && <WorldStrip now={world} lang={lang} onPick={setPicked} />}
        <div>
          <label>
            <span className="field-label">{say(lang, "ledgerName")}</span>
            <span className="field">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LEDGER_NAME_MAX} placeholder={say(lang, "ledgerNameHint")} enterKeyHint="next" onKeyDown={enterGoesTo(() => (asked ? meField : elseField).current)} autoComplete="off" />
            </span>
          </label>
          {/* a name in one tap, its world with it: nothing to type */}
          <div className="split-ideas" role="group" aria-label={say(lang, "nameIdeas")}>
            {nameIdeas(lang).map((idea) => (
              <Pill key={idea} kind="toggle" tone={name === idea ? "tool" : "neutral"} selected={name === idea} onToggle={() => setName(idea)}>
                {idea}
              </Pill>
            ))}
          </div>
        </div>
        {asked && (
          <label>
            <span className="field-label">{say(lang, "yourName")}</span>
            <span className="field">
              <input ref={meField} id="split-who-me" value={me} onChange={(e) => setMe(e.target.value)} maxLength={NAME_MAX} placeholder={say(lang, "nameHint")} enterKeyHint="next" onKeyDown={enterGoesTo(() => elseField.current)} autoComplete="off" autoFocus={naming} />
            </span>
          </label>
        )}
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add(fresh.map((n) => ({ name: n })));
            }}
          >
            <label htmlFor="split-who-else" className="field-label">
              {say(lang, "whoIn")}
            </label>
            {/* one box, filled face by face, as a letter is addressed: each has the colour and the mark
                it will have in the ledger (小王's is 王), and a friend picked their face on changle.ca */}
            <div className="field split-party">
              {(!!tidy(me, NAME_MAX) || others.length > 0) && (
                <ul className="split-chips">
                  {!!tidy(me, NAME_MAX) && (
                    <li className="split-party-me is-tone-0">
                      <RosterChip name={tidy(me, NAME_MAX)} lang={lang} size="sm" me face={markOf(tidy(me, NAME_MAX))} onClick={() => (asked ? meField.current?.focus() : setNaming(true))} />
                    </li>
                  )}
                  {others.map((o, i) => (
                    <li key={o.name} className={o.friend ? undefined : `is-tone-${(i + 1) % TONES}`}>
                      <RosterChip
                        name={o.name}
                        lang={lang}
                        size="sm"
                        face={o.friend ? <Avatar uid={o.friend.id} name={o.friend.name} av={o.friend.av} ac={o.friend.ac} size={FACE} /> : markOf(o.name)}
                        onRemove={() => setOthers(others.filter((x) => x !== o))}
                      />
                    </li>
                  ))}
                </ul>
              )}
              <div>
                <input ref={elseField} id="split-who-else" value={next} onChange={(e) => type(e.target.value)} maxLength={NAME_MAX * 8} placeholder={say(lang, "whoElseHint")} enterKeyHint="done" autoComplete="off" aria-describedby="split-who-else-note" />
                <Button tone="quiet" size="sm" type="submit" disabled={!fresh.length}>
                  {say(lang, "add")}
                </Button>
              </div>
            </div>
          </form>
          <Known table here={here} room={room} onAdd={(names) => add(names.map((n) => ({ name: n })))} lang={lang} />
          <p className="split-note" id="split-who-else-note" role="status">
            {taken ? say(lang, "nameTaken") : full ? say(lang, "full", { n: MAX_MEMBERS }) : say(lang, "moreLater")}
          </p>
        </div>
        <PickFriends lang={lang} open={open} picked={friends} onPick={pick} note={clash && say(lang, clash, { n: MAX_MEMBERS })} />
        {/* (nearly every ledger settles in the one offered: the others wait behind a tap) */}
        <div className="split-choice">
          <button type="button" className="split-field" aria-expanded={currencies} onClick={() => setCurrencies(!currencies)}>
            <span>{say(lang, "settleIn")}</span>
            <strong>{lang === "zh" ? currencyName(currency, lang) : currency}</strong>
            <ChevronDown aria-hidden="true" />
          </button>
          {currencies && (
            <CurrencyPills
              value={currency}
              lang={lang}
              label={say(lang, "settleIn")}
              onPick={(code) => {
                setCurrency(code);
                setCurrencies(false);
              }}
            />
          )}
        </div>
        <BlankBox box={unseen} />
        {/* (a group that has been on Splitwise until now: it needn't start from nothing) */}
        <button type="button" className="split-field split-menu-row" onClick={onMoveIn}>
          <Import aria-hidden="true" />
          <strong>{say(lang, "moveIn")}</strong>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </Sheet>
  );
}
