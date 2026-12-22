/**
 * Starting a ledger: a name is all it takes. As it is typed (or one of the ready ones tapped) the
 * little world on the turntable becomes the one the name asks for (worldname.ts), and a tap on it
 * offers the others. Who is in it fills up one box, face by face: you already are, the people you
 * have shared ledgers with are a tap away (familiar.ts), and anyone can come in by the link later and
 * say their own name. The currency is the one most ledgers settle in until it is changed.
 */
import { ChevronDown, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { Avatar } from "../account/Avatar";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { savedName } from "../online/config";
import { go } from "../router";
import { CURRENCIES } from "../tools/money";
import { Button } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { RosterChip } from "../ui/RosterChip";
import { Sheet } from "../ui/Sheet";
import { MAX_MEMBERS } from "./core";
import { familiar, namesIn } from "./familiar";
import { PickFriends } from "./Friends";
import { currencyName } from "./format";
import { justStarted, pickFriends } from "./invites";
import { enterGoesTo } from "./keys";
import { LEDGER_NAME_MAX, NAME_MAX, startLedger, tidy } from "./ops";
import { keepInSight } from "./parts";
import { markOf, TONES } from "./people";
import type { Person } from "./shape";
import { newId, useSaved } from "./store";
import { listed, openLedger, record } from "./syncing";
import { turn } from "./turns";
import { NAME_IDEAS, say } from "./words";
import { WorldPicture, WorldStrip } from "./World";
import { worldFor } from "./worldname";
import type { World } from "./worlds";

/** A friend's face in the chips of the others: the size of a small chip's face (src/ui/RosterChip.css, .ui-roster-sm). */
const FACE = 32;

/** Both the list and the example start an entirely new ledger through the same sign-in. */
export function useStartLedger(lang: Lang) {
  const { me: user, status, openSignIn, signInOpen } = useAccount();
  const account = status === "in" && user ? user.id : null;
  const [starting, setStarting] = useState(false);
  // Signed out, the button signs in first, and once that is done the sheet it was pressed for opens.
  // Pressed while the page is still finding out who is signed in, it waits to know. The sign-in
  // closed without signing in, it was never pressed.
  const wants = useRef<"no" | "wait" | "signin">("no");
  useEffect(() => {
    if (wants.current === "no") return;
    if (account) {
      wants.current = "no";
      setStarting(true);
    } else if (wants.current === "wait" && status === "out") {
      wants.current = "signin";
      openSignIn();
    } else if (wants.current === "signin" && !signInOpen) wants.current = "no";
  }, [account, status, signInOpen, openSignIn]);
  const start = () => {
    if (account) return setStarting(true);
    wants.current = status === "loading" ? "wait" : "signin";
    if (status !== "loading") openSignIn();
  };
  const sheet = <StartLedger open={starting} onClose={() => setStarting(false)} lang={lang} />;
  return { account, status, start, sheet };
}

/** One of the others in a ledger being started: a name typed, or a friend on changle.ca picked (by their name there). */
type Other = { name: string; friend?: Person };

/**
 * The sheet that starts a ledger: its name and its world, you, the others if you like (typed, or
 * friends on changle.ca picked, who get an invitation as it starts), and the currency it settles in.
 * Once started, the ledger comes up with its invitation open, for everyone else.
 */
function StartLedger({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  const { me: user } = useAccount();
  const [name, setName] = useState("");
  /** the world picked, whatever the name says; none: the one the name asks for */
  const [picked, setPicked] = useState<World | null>(null);
  const [choosing, setChoosing] = useState(false);
  const world = picked ?? worldFor(name);
  // (the name you go by on the site, on this phone or on your account)
  const [me, setMe] = useState(() => tidy(savedName(), NAME_MAX));
  const known = tidy(user?.name ?? "", NAME_MAX);
  useEffect(() => setMe((now) => now || known), [known]);
  /** your own name is asked for only when the site has none; a tap on your face changes it (and then it stays asked: nothing jumps) */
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
  const isIn = (name: string, among: Other[]) => same(name, tidy(me, NAME_MAX)) || among.some((o) => same(o.name, name));
  const room = MAX_MEMBERS - 1 - others.length;
  /** the names typed that are nobody's here yet, each once, as many as there is room for */
  const freshOf = (text: string) => namesIn(text).reduce<Other[]>((list, name) => (isIn(name, [...others, ...list]) || list.length >= room ? list : [...list, { name }]), []);
  const typed = namesIn(next);
  const fresh = freshOf(next);
  const full = room <= 0;
  const taken = !full && ((typed.length > 0 && !fresh.length) || others.some((o) => same(o.name, tidy(me, NAME_MAX))));
  const add = (names: Other[]) => {
    if (!names.length) return;
    haptic(8);
    setOthers([...others, ...names]);
    setNext("");
    if (elseField.current) keepInSight(elseField.current);
  };
  // (a comma after a name puts it in the box, as it does in a letter's address)
  const type = (text: string) => (/[,，、;；]\s*$/.test(text) && freshOf(text).length ? add(freshOf(text)) : setNext(text));
  // a name typed but not added yet still counts: people forget the Add button
  const everyoneElse: Other[] = [...others, ...fresh];
  const ready = !!tidy(name, LEDGER_NAME_MAX) && !!tidy(me, NAME_MAX) && !everyoneElse.some((o) => same(o.name, tidy(me, NAME_MAX)));
  // whoever you have shared ledgers with, less those already in this one
  const saved = useSaved();
  const account = user?.id ?? null;
  const before = useMemo(() => familiar(saved.ledgers.flatMap((ledger, i) => (listed(saved.held[i], account) ? [{ ledger, me: saved.me[ledger.id] }] : [])), known), [saved, account, known]);
  const offered = before.people.filter((n) => !isIn(n, others));
  const table = freshOf(before.last.join(","));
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

  const start = () => {
    if (!ready) return;
    const mine = newId();
    const people = everyoneElse.map((o) => ({ ...o, id: newId() }));
    const ledger = startLedger(newId(), name, currency, [{ id: mine, name: me }, ...people.map(({ id, name: n }) => ({ id, name: n }))]);
    // (it is held on this phone from here on, and made on the server as soon as that can be reached)
    openLedger(ledger, mine);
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
        <Button size="lg" block disabled={!ready} onClick={start}>
          {say(lang, "startIt")}
        </Button>
      }
    >
      <div className={`split-form split-start is-world-${world}`}>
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
            {NAME_IDEAS[lang].map((idea) => (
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
              add(fresh);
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
          {/* the people you have shared ledgers with, a tap away: everyone from the last one at once, or one by one */}
          {(offered.length > 0 || table.length > 1) && !full && (
            <div className="split-known" role="group" aria-label={say(lang, "knownPeople")}>
              {table.length > 1 && (
                <button type="button" className="split-known-one is-table" onClick={() => add(table)}>
                  <Users aria-hidden="true" />
                  {say(lang, "sameTable")}
                </button>
              )}
              {offered.map((n) => (
                <button key={n} type="button" className="split-known-one" onClick={() => add([{ name: n }])}>
                  <span className="split-face" aria-hidden="true">
                    {markOf(n)}
                  </span>
                  {n}
                </button>
              ))}
            </div>
          )}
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
            <div className="split-pills" role="group" aria-label={say(lang, "settleIn")}>
              {CURRENCIES.map((c) => (
                // the light is on the one that is chosen, and only there
                <Pill
                  key={c.code}
                  kind="toggle"
                  tone={currency === c.code ? "tool" : "neutral"}
                  selected={currency === c.code}
                  onToggle={() => {
                    setCurrency(c.code);
                    setCurrencies(false);
                  }}
                >
                  {lang === "zh" ? c.zh : c.code}
                </Pill>
              ))}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
