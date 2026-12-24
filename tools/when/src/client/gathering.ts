// A gathering as this phone has it: what the server says, what was tapped and isn't saved yet, who
// this phone is in it, and every request it makes. The screens (ui/Event.tsx and what it shows)
// only read from here and call what's returned.
//
// Someone new fills in first and says who they are last: until there is a name, what they tapped is
// a draft kept on this phone, and it survives the page being closed. A phone that already has a name
// (from any gathering) saves as it goes, half a second after the last tap.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { crewOf, putOff, putSpot, putWho, setDay, turnOf } from "../engine";
import type { Answers, EventState, Here, Person, SlotKey, Spot, Times } from "../engine";
import type { HostAction } from "../room/event";
import type { Snapshot } from "../room/protocol";
import { adoptKey, api, ApiFail, dropDraft, forget, keepDraft, keptDraft, remember, rememberCrew, savedName, saveName, seenBill, storedKey } from "./api";
import { given } from "./given";
import type { Key } from "./i18n";
import { watch } from "./live";

/** One row's answers as this phone has them, with the part of a slot where it isn't all of it. */
export type Row = { answers: Answers; times: Times };
export type SaveState = "idle" | "saving" | "saved" | "failed";
export type Say = (key: Key, vars?: Record<string, string | number>) => void;

const SAVE_AFTER_MS = 450;
const RETRY_SAVE_MS = 3000;
/** How long one of the host's edits waits for the one before it. */
const STUCK_MS = 4000;
/** The row of someone who has tapped but not said who they are yet, as the page counts it. */
export const UNNAMED = "unnamed";

export const sameRow = (a: Row, b: Row): boolean => {
  const keys = Object.keys(a.answers);
  const spans = Object.keys(a.times);
  return (
    keys.length === Object.keys(b.answers).length &&
    keys.every((key) => a.answers[key] === b.answers[key]) &&
    spans.length === Object.keys(b.times).length &&
    spans.every((key) => a.times[key][0] === b.times[key]?.[0] && a.times[key][1] === b.times[key]?.[1])
  );
};
/** Times only for slots that are answered. */
const keepTimes = (answers: Answers, times: Times): Times => Object.fromEntries(Object.entries(times).filter(([slot]) => answers[slot] !== undefined));

export type MoveAsk = { key: string; here: string; there: string };

/**
 * `moving`: a key someone's own "edit on another phone" link brought (换手机也能改). `on.first`: the
 * gathering has been looked at for the first time, with this phone's row in it, if it has one.
 * `on.joined`: this phone's first answer here is saved. `on.moveAsk`: the link's key and this phone's
 * own both have a row: ask which.
 */
export function useGathering(code: string, moving: string | null, on: { say: Say; first: (state: EventState, mine: Person | undefined) => void; joined: () => void; moveAsk: (ask: MoveAsk) => void }) {
  const tell = useRef(on);
  tell.current = on;
  const say: Say = (key, vars) => tell.current.say(key, vars);

  // 换手机也能改: with no key of its own for the gathering, this phone takes the one the link brought
  // before it asks anything; one it had already is weighed once the page has looked (below)
  const [arrived] = useState(() => {
    if (!moving) return null;
    const own = storedKey(code);
    if (own === null || own === moving) adoptKey(code, moving);
    return { key: moving, taken: own === null || own === moving };
  });
  // which key the page looks and listens with: a key taken later opens the live line again
  const [keyTurn, setKeyTurn] = useState(0);
  // the gathering as the page came with it: the page is whole at once, and asks the server all the same
  const [had] = useState(() => (moving ? null : given(code)));
  const [snap, setSnap] = useState<Snapshot | null>(had);
  // who else has the page open: the newest the page was told, by the server's clock
  const [here, setHere] = useState<Here | null>(had?.here ?? null);
  const takeHere = (fresh: Here) => setHere((before) => (before && before.at > fresh.at ? before : fresh));
  const [gone, setGone] = useState(false);
  /** false after a request couldn't reach the server at all, until one does */
  const [reach, setReach] = useState(true);
  const [name, setName] = useState(savedName);
  const [draft, setDraft] = useState<Row | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  // a host filling in for someone (代填): the grid then fills in that row, not this phone's own
  const [proxy, setProxy] = useState<{ id: string } | null>(null);
  // whose row the draft is: a draft always goes to the row it was made for
  const draftFor = useRef<string | null>(null);

  // the latest of everything, for the timers and callbacks that outlive a render
  const now = useRef({ snap, draft, name, proxy });
  now.current = { snap, draft, name, proxy };
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const saving = useRef(false);
  const firstLook = useRef(true);
  // whose phone this is was the phone's own idea so far: the server's first answer says whether it's right
  const unsure = useRef(had !== null);
  // the first look with a key a link brought says whose row this phone edits now
  const welcome = useRef(arrived?.taken ?? false);

  /** Take a state of the gathering, never an older one than the page already has. */
  const take = (state: EventState, more: Partial<Pick<Snapshot, "host" | "me">> = {}) =>
    setSnap((before) => (before ? { ...before, ...more, state: state.v >= before.state.v ? state : before.state } : before));

  /** The first look at it: whose row this phone has in it, what it had tapped before, and which screen comes first. */
  const look = (first: Snapshot) => {
    if (!firstLook.current) return;
    firstLook.current = false;
    const mine = first.me ? first.state.people.find((p) => p.id === first.me) : undefined;
    if (mine) setName(mine.name);
    else {
      // what someone new tapped here before the page was closed
      const kept = keptDraft(code, first.state);
      if (kept) {
        draftFor.current = null;
        setDraft(kept);
      }
    }
    tell.current.first(first.state, mine);
    if (welcome.current) {
      welcome.current = false;
      if (mine) say("moveDone", { name: mine.name });
      else say("moveNone");
    }
  };
  useLayoutEffect(() => void (had && look(had)), []);

  const refresh = () =>
    api.get(code).then(
      ({ key, ...fresh }) => {
        setReach(true);
        // it was here before, and its browser has cleared what it kept since: it is who it was again,
        // and the live line opens anew as them
        if (key) (adoptKey(code, key), setKeyTurn((n) => n + 1));
        // An answer older than what the page has was on its way while something newer arrived
        // (this phone's name being saved, say): it takes nothing back. Not the gathering, not
        // "this row is yours", not "you manage this".
        setSnap((before) => (before && fresh.state.v < before.state.v ? { ...fresh, state: before.state, host: fresh.host || before.host, me: fresh.me ?? before.me } : fresh));
        if (fresh.here) takeHere(fresh.here);
        remember({ code, title: fresh.state.title, mine: fresh.host, at: Date.now(), days: fresh.state.days, grain: fresh.state.grain, settled: setDay(fresh.state, Date.now()), weekly: fresh.state.weekly, seat: fresh.me !== null, me: fresh.me ?? undefined, n: fresh.state.people.length, places: fresh.state.places, bill: seenBill(code) });
        if (unsure.current && fresh.me !== had!.me && !now.current.draft) firstLook.current = true;
        unsure.current = false;
        look(fresh);
      },
      (error) => {
        if (error instanceof ApiFail && error.status === 404) {
          forget(code);
          setGone(true);
        } else if (error instanceof ApiFail && error.code === "network") setReach(false);
      },
    );

  useEffect(() => {
    void refresh();
    return watch(code, { state: (state) => take(state), here: takeHere, gone: () => setGone(true), live: () => undefined, refresh: () => void refresh() });
  }, [code, keyTurn]);

  /** 换手机也能改: this phone edits the row of the key a link brought from now on (the page looks again, and its live line opens with that key). */
  const switchTo = (key: string, as: string) => {
    adoptKey(code, key);
    setDraft(null);
    setProxy(null);
    firstLook.current = true;
    setKeyTurn((n) => n + 1);
    say("moveDone", { name: as });
  };

  // A link brought a key and this phone had one of its own: the gathering as the link's key sees it
  // decides. Nobody's row in it: nothing changes. This phone runs the gathering and the link's key
  // doesn't: it keeps its own. This phone has no row of its own: it takes the link's. Both have a
  // row: it asks.
  const weighed = useRef(false);
  useEffect(() => {
    if (!snap || !arrived || arrived.taken || weighed.current) return;
    weighed.current = true;
    const ours = snap.me ? snap.state.people.find((p) => p.id === snap.me) : undefined;
    api.peek(code, arrived.key).then(
      (there) => {
        const theirs = there.me ? there.state.people.find((p) => p.id === there.me) : undefined;
        if (!theirs) return say("moveNone");
        if (snap.host && !there.host) return say("moveHostKeep");
        if (!ours) return switchTo(arrived.key, theirs.name);
        tell.current.moveAsk({ key: arrived.key, here: ours.name, there: theirs.name });
      },
      () => say("failed"),
    );
  }, [snap]);

  // the deadline passing changes the page (who's still to answer is marked), and so do the time that was
  // set coming and going (算账, 聚过了; or next week's turn): look again then
  const deadline = snap?.state.deadline ?? null;
  const turn = snap && turnOf(snap.state, Date.now());
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const waits = [deadline ?? 0, ...(turn ? [turn.begins, turn.ends] : [])].map((at) => at - Date.now()).filter((wait) => wait > 0);
    if (!waits.length) return;
    // a timer can wait about 24 days at most; a later one is looked at again then
    const timer = setTimeout(() => setTick((n) => n + 1), Math.min(Math.min(...waits) + 100, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [deadline, turn?.begins, turn?.ends, tick]);

  // the row being filled in for someone is gone (another host removed it): back to this phone's own
  useEffect(() => {
    if (proxy && snap && !snap.state.people.some((p) => p.id === proxy.id)) {
      setProxy(null);
      setDraft(null);
    }
  }, [snap, proxy]);

  // a host's phone keeps who this gathering's people are, to ask them again next time (同一帮人再约)
  useEffect(() => {
    if (!snap?.host) return;
    const self = snap.state.people.find((p) => p.id === snap.me)?.name ?? null;
    rememberCrew({ code, title: snap.state.title, names: crewOf(snap.state.invited, snap.state.people, self), at: Date.now() });
  }, [snap?.host, snap?.state.v]);

  // ---------- saving ----------
  async function flush(): Promise<void> {
    clearTimeout(saveTimer.current);
    if (saving.current) return;
    const { snap: at, draft: row, name: typed, proxy: filling } = now.current;
    const target = row ? draftFor.current : (filling?.id ?? null);
    if (target) return flushFor(target, row);
    const mine = at?.me ? at.state.people.find((p) => p.id === at.me) : undefined;
    const sending: Row = row ?? { answers: mine?.answers ?? {}, times: mine?.times ?? {} };
    const as = typed.trim();
    if (!at || !as) return;
    saving.current = true;
    setSaveState("saving");
    try {
      const saved = await api.save(code, { id: at.me ?? undefined, name: as, answers: sending.answers, times: sending.times });
      saveName(as);
      dropDraft(code);
      setReach(true);
      take(saved.state, { me: saved.id });
      if (!at.me) tell.current.joined();
      // the callbacks below look at `now` before the page has drawn this
      now.current.snap = now.current.snap && { ...now.current.snap, me: saved.id, state: saved.state };
      saving.current = false;
      // taps made while this was on its way go out next
      if (now.current.draft && !sameRow(now.current.draft, sending)) return flush();
      now.current.draft = null;
      setDraft(null);
      setSaveState("saved");
    } catch (error) {
      saving.current = false;
      const why = error instanceof ApiFail ? error.code : "network";
      if (why === "full") return (setSaveState("idle"), say("full"));
      if (why === "notfound" || why === "gone") return setGone(true);
      if (why === "network") setReach(false);
      setSaveState("failed");
      saveTimer.current = setTimeout(() => void flush(), RETRY_SAVE_MS);
    }
  }
  /** Save the row being filled in for someone: its name as it is, the answers as tapped. */
  async function flushFor(id: string, row: Row | null): Promise<void> {
    const was = now.current.snap?.state.people.find((p) => p.id === id);
    if (!was) return setDraft(null);
    const sending: Row = row ?? { answers: was.answers, times: was.times ?? {} };
    saving.current = true;
    setSaveState("saving");
    try {
      const done = await api.host(code, { do: "proxy", id, name: was.name, answers: sending.answers, times: sending.times });
      setReach(true);
      take(done.state);
      saving.current = false;
      if (now.current.draft && !sameRow(now.current.draft, sending)) return flush();
      now.current.draft = null;
      setDraft(null);
      setSaveState("saved");
    } catch (error) {
      saving.current = false;
      const why = error instanceof ApiFail ? error.code : "network";
      if (why === "notfound" || why === "gone") return setGone(true);
      // the row went, or this phone stopped being a host: back to its own row
      if (why === "bad" || why === "forbidden") return (setDraft(null), setProxy(null), setSaveState("idle"), say("failed"));
      if (why === "network") setReach(false);
      setSaveState("failed");
      saveTimer.current = setTimeout(() => void flush(), RETRY_SAVE_MS);
    }
  }
  /** Everything tapped is saved, or couldn't be for now: true when nothing is left to send. */
  async function saveAll(): Promise<boolean> {
    for (let i = 0; i < 40 && (saving.current || now.current.draft); i++) {
      if (saving.current) await new Promise((done) => setTimeout(done, 100));
      else {
        await flush();
        if (now.current.draft && !saving.current) break;
      }
    }
    return !saving.current && !now.current.draft;
  }
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  // ---------- this phone's row, or the one it fills in for someone ----------
  // An answer from the server is a tenth of a second away or more, and a thumb is quicker: what was
  // tapped shows at once, and the next tap builds on it. Once the server has heard it all, its word stands.
  /** what the host is changing about the gathering: who, how many, by when, the switch */
  const [edits, setEdits] = useState<Partial<EventState> | null>(null);
  /** the start times asked about that suit me (几点开始) */
  const [said, setSaid] = useState<number[] | null>(null);
  /** which of those that are every week I come to, by how many weeks after the first (哪次来不了，点一下) */
  const [weeks, setWeeks] = useState<Record<number, boolean> | null>(null);
  const heard = snap?.state;
  const told = heard && (edits || said) ? { ...heard, ...edits, people: said ? heard.people.map((p) => (p.id === snap?.me ? { ...p, starts: said } : p)) : heard.people } : heard;
  const state = told && weeks && snap?.me ? { ...told, once: Object.entries(weeks).reduce((once, [n, comes]) => putWho(once, Number(n), snap.me!, comes), told.once) } : told;
  const me = snap?.me ? state?.people.find((p) => p.id === snap.me) : undefined;
  const proxyRow = proxy ? state?.people.find((p) => p.id === proxy.id) : undefined;
  const editing = proxy ? proxyRow : me;
  const mine: Answers = draft?.answers ?? editing?.answers ?? {};
  const myTimes: Times = draft?.times ?? editing?.times ?? {};

  /** The row being filled in is this now: show it, and save it in a moment (or keep it here, while nobody has said whose it is). */
  function put(answers: Answers, times: Times = myTimes) {
    draftFor.current = proxy?.id ?? null;
    const row = { answers, times: keepTimes(answers, times) };
    now.current.draft = row;
    setDraft(row);
    if (!proxy && !now.current.name.trim()) return keepDraft(code, row);
    setSaveState("saving");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
  }

  /**
   * This phone's person is called that: their row is saved under the name with whatever was tapped
   * (nothing, for someone who can't come at all). True once the server has it.
   */
  async function nameMe(as: string): Promise<boolean> {
    const clean = as.trim();
    if (!clean) return false;
    now.current.name = clean;
    setName(clean);
    // a save under way goes out as it is; this one follows with the name
    for (let i = 0; i < 40 && saving.current; i++) await new Promise((done) => setTimeout(done, 100));
    await flush();
    return !!now.current.snap?.me && !now.current.draft;
  }

  const send = (action: HostAction) =>
    api.host(code, action).then(
      (done) => (take(done.state), done),
      () => (say("failed"), null),
    );
  /** What a change makes of the gathering, shown before the server has said so: an edit, the switch on its ticket (每周都这个时间), and what becomes of one of those that are every week. */
  const shows = (action: HostAction): Partial<EventState> | null => {
    if (!state) return null;
    if (action.do === "weekly") return { weekly: action.on === true, weeks: action.on === true ? 0 : turnOf(state, Date.now())?.n };
    if (action.do === "off") return { once: putOff(state.once, action.n as number, action.off === true) };
    if (action.do === "who") return { once: putWho(state.once, action.n as number, action.id, action.comes === true) };
    if (action.do !== "edit") return null;
    const { do: _edit, only, spot, ...fields } = action;
    const place = spot === undefined ? {} : state.weekly ? putSpot(state, turnOf(state, Date.now())!.n, spot as Spot | null, only === true) : { spot: spot as Spot | null };
    return { ...(fields as Partial<EventState>), ...place };
  };
  /** The host's edits go one after another (or four seconds on, if one is stuck): two on their way at once could arrive the wrong way round. */
  const line = useRef({ waiting: 0, last: Promise.resolve() as Promise<unknown> });
  const act = (action: HostAction) => {
    const fields = shows(action);
    if (!fields) return send(action);
    setEdits((before) => ({ ...before, ...fields }));
    const l = line.current;
    l.waiting += 1;
    const sent = Promise.race([l.last, new Promise((go) => setTimeout(go, STUCK_MS))]).then(() => send(action));
    l.last = sent;
    return sent.then((done) => {
      l.waiting -= 1;
      if (l.waiting === 0) setEdits(null);
      return done;
    });
  };
  /** One at a time too, the newest last; those tapped while one is on its way go together after it. */
  const votes = useRef({ want: null as number[] | null, busy: false });
  const vote = async (starts: number[]) => {
    const v = votes.current;
    setSaid((v.want = starts));
    if (v.busy) return;
    v.busy = true;
    try {
      for (let sent: number[] | null = null; sent !== v.want; ) {
        sent = v.want;
        take((await api.vote(code, sent!)).state);
      }
    } catch {
      say("failed");
    }
    v.busy = false;
    setSaid((v.want = null));
  };

  /** I come to that one, or I don't: at once here, and then one after another to the server, the newest word about each. True once it has them all. */
  const comes = useRef({ want: {} as Record<number, boolean>, busy: null as Promise<boolean> | null });
  const come = (n: number, yes: boolean): Promise<boolean> => {
    const c = comes.current;
    c.want = { ...c.want, [n]: yes };
    setWeeks((before) => ({ ...before, [n]: yes }));
    return (c.busy ??= (async () => {
      let ok = true;
      try {
        for (let next = Object.entries(c.want)[0]; next; next = Object.entries(c.want)[0]) {
          const [key, yes] = next;
          take((await api.come(code, { n: Number(key), comes: yes })).state);
          // (tapped again meanwhile: that goes next)
          if (c.want[Number(key)] === yes) delete c.want[Number(key)];
        }
      } catch {
        ok = false;
        c.want = {};
        say("failed");
      }
      c.busy = null;
      setWeeks(null);
      return ok;
    })());
  };

  /** Fill in for someone (代填): `id`, a row filled in for someone before; or a new one of `name`. False when it couldn't start. */
  async function fillFor(target: { id: string } | { name: string }): Promise<boolean> {
    if (!(await saveAll())) return (say("failed"), false);
    let id = "id" in target ? target.id : null;
    if (!id) {
      try {
        const done = await api.host(code, { do: "proxy", name: (target as { name: string }).name, answers: {} });
        take(done.state);
        id = done.id ?? null;
      } catch {
        return (say("failed"), false);
      }
    }
    if (!id) return false;
    setDraft(null);
    setSaveState("idle");
    setProxy({ id });
    return true;
  }
  /** Back to this phone's own row, once what was tapped for the other is saved. */
  async function doneFilling(): Promise<boolean> {
    if (!(await saveAll())) return (say("failed"), false);
    setDraft(null);
    setProxy(null);
    return true;
  }

  // Everyone as the page shows them: the row being filled in carries what was tapped, saved or not
  // yet, and someone who hasn't said who they are is there as themselves once they have tapped.
  const everyone: Person[] = !state
    ? []
    : editing
      ? state.people.map((p) => (p.id === editing.id ? { ...p, answers: mine, times: myTimes } : p))
      : draft && Object.keys(draft.answers).length > 0
        ? [...state.people, { id: UNNAMED, name: "", must: false, proxy: false, answers: draft.answers, times: draft.times, at: 0 }]
        : state.people;

  return {
    snap,
    state,
    host: !!snap?.host,
    becomeHost: () => setSnap((before) => before && { ...before, host: true }),
    here,
    gone,
    reach,
    me,
    name,
    saveState,
    proxy: proxyRow,
    /** the row on the grid */
    mine,
    myTimes,
    everyone,
    put,
    nameMe,
    act,
    vote,
    come,
    fillFor,
    doneFilling,
    saveAll,
    switchTo,
    hasDraft: !!draft,
  };
}
export type Gathering = ReturnType<typeof useGathering>;
export type { SlotKey };
