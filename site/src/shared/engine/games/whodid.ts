import { CARDS, catAt, deedIn, festAt, isFamily, isTonights, type Cat, type Fest } from "../../../data/prompts";
import type { GameAction, HuntView } from "../../protocol";
import { CARD_ROOM, fitCard, hasWho, promptsFlips } from "../../prompts";
import { DEEDS_EACH, DEEDS_FROM, judge, payers, WHO_SHAKE, whoCounted, type Verdict, type WhoTally } from "../../whodid";
import { clean, type Api } from "../api";

/*
 * 谁干的 online (shared/whodid.ts has the rules): what everyone hands in from their own phone, read out one at a
 * time. Whose each one is stays here. A phone hears it only of its own, and of the others once it's out: nobody
 * can look it up in what the room sends.
 */

/** Something someone at the table has done, as they handed it in. `at`: one of the deck's, by its place in CARDS.never. */
type Deed = { id: number; by: string; zh: string; en: string; at?: number; cat?: Cat; season?: Fest };
export type Hunt = {
  phase: "hand" | "guess" | "told" | "over";
  /** still to be read out, and the one that's out */
  pile: Deed[];
  up: Deed | null;
  /** how many things each has handed in this round, how many have been read out, and the last number given to one */
  given: Record<string, number>;
  n: number;
  seq: number;
  /** the deck's own that have been handed in tonight: no table gets one twice */
  used: number[];
  votes: Record<string, string>;
  verdict: Verdict | null;
  /** the ones nobody got; `told`: they owned up after all */
  cold: (Deed & { told?: boolean })[];
  tally: Record<string, WhoTally>;
  endsAt: number;
};

/** Long enough to look round the table and talk about it. */
export const WHO_GUESS_MS = 60_000;

export const newHunt = (used: number[] = []): Hunt => ({ phase: "hand", pile: [], up: null, given: {}, n: 0, seq: 0, used, votes: {}, verdict: null, cold: [], tally: {}, endsAt: 0 });

/** What it needs from the game it belongs to (engine/games/prompts.ts): whose turn it is to read, and what the table plays with. */
type Table = { hunt?: Hunt | null; reader: string; packs: Cat[]; festive?: boolean };

const everyoneIn = (h: Hunt, api: Api) => api.ids().every((id) => (h.phase === "hand" ? h.given[id] : h.votes[id]));
/** Enough to begin with (or a round that was under way is picked up again). */
const enough = (h: Hunt) => new Set(h.pile.map((d) => d.by)).size >= (h.n > 0 ? 1 : DEEDS_FROM);

function read(s: Table, h: Hunt, api: Api) {
  h.up = h.pile.splice(api.int(h.pile.length), 1)[0];
  h.n++;
  h.votes = {};
  h.verdict = null;
  h.phase = "guess";
  h.endsAt = api.now + WHO_GUESS_MS;
  api.timer("answer", h.endsAt);
  api.fx("card", s.reader);
}

/** Everyone has pointed, or the time is up. */
export function tell(s: Table, api: Api) {
  const h = s.hunt;
  if (!h?.up || h.phase !== "guess") return;
  api.clear("answer");
  const players = api.ids();
  const { up } = h;
  const verdict = judge(up.by, h.votes, players);
  h.verdict = verdict;
  h.phase = "told";
  h.tally = whoCounted(h.tally, verdict, up.by);
  if (verdict.how === "cold") h.cold.push(up);
  api.fx("reveal");
  // a family tells the story, and that's all
  if (isFamily(s.packs)) return;
  const who = payers(verdict, players);
  const delay = promptsFlips(players.length) + WHO_SHAKE + 1300;
  // (the card says who drinks, with the bag off and everyone talking: no big word over it, unless the table has to read what its own penalty is)
  const lead = deedIn(up.season);
  if (who.length) api.penalty(who, verdict.how === "cold" ? "everyone" : "sip", { zh: `${lead.zh}${up.zh}`, en: `${lead.en} ${up.en}` }, { delay, quiet: !api.customPenalty });
}

/** One of 谁干的's own moves? Then it's done here (or turned away), and the cards' rules needn't look at it. */
export function huntAct(s: Table, pid: string, g: GameAction, api: Api): boolean {
  const h = s.hunt;
  if (!h) return false;
  const host = api.isHost(pid);
  switch (g.x) {
    case "hand": {
      if (!api.has(pid) || h.phase === "over" || (h.given[pid] ?? 0) >= DEEDS_EACH) return true;
      let deed: Omit<Deed, "id" | "by"> | null = null;
      if (typeof g.at === "number") {
        const card = CARDS.never[g.at];
        const tonight = card?.season ? isTonights(card, s.packs, s.festive === false ? null : festAt(api.now)) : true;
        if (card && !card.off && tonight && !hasWho(card) && !h.used.includes(g.at)) {
          deed = { zh: card.zh, en: card.en, at: g.at, cat: catAt(card, s.packs), ...(card.season && { season: card.season }) };
          h.used.push(g.at);
        }
      } else {
        const text = fitCard(clean(g.text, 2 * CARD_ROOM));
        if (text) deed = { zh: text, en: text };
      }
      if (!deed) return true;
      h.pile.push({ id: ++h.seq, by: pid, ...deed });
      h.given[pid] = (h.given[pid] ?? 0) + 1;
      return true;
    }
    case "take": {
      // second thoughts, while everyone is still handing in: the last one comes back
      const mine = h.pile.filter((d) => d.by === pid).at(-1);
      if (h.phase !== "hand" || !mine) return true;
      h.pile = h.pile.filter((d) => d !== mine);
      h.used = h.used.filter((at) => at !== mine.at);
      h.given[pid]--;
      return true;
    }
    case "draw": {
      const next = api.next(s.reader);
      if (h.phase === "hand") {
        // the reader once everyone has handed something in; the host whenever there's enough to guess between
        if (!enough(h) || !(host || (pid === s.reader && everyoneIn(h, api)))) return true;
        read(s, h, api);
      } else if (h.phase === "told") {
        if (!host && pid !== s.reader && pid !== next) return true;
        s.reader = next;
        if (h.pile.length) read(s, h, api);
        else {
          h.phase = "over";
          h.up = null;
          api.fx("crown");
        }
      } else if (h.phase === "over") {
        if (!host && pid !== s.reader && pid !== next) return true;
        s.reader = next;
        s.hunt = newHunt(h.used);
      }
      return true;
    }
    case "guess": {
      const target = String(g.target ?? "");
      if (h.phase !== "guess" || !api.has(pid) || !api.has(target) || target === pid) return true;
      h.votes[pid] = target;
      if (everyoneIn(h, api)) tell(s, api);
      return true;
    }
    case "force": {
      if (host) tell(s, api);
      return true;
    }
    case "own": {
      // 认了: only ever from the phone of whoever did it
      const deed = h.cold.find((d) => d.id === g.id && d.by === pid && !d.told);
      if (!deed || h.phase === "guess") return true;
      deed.told = true;
      if (h.phase === "told" && h.up?.id === deed.id && h.verdict) h.verdict = { ...h.verdict, by: pid, how: "owned" };
      api.fx("reveal", pid);
      return true;
    }
    case "ans":
    case "vote":
    case "next":
    case "act":
    case "skip":
      return true;
  }
  return false;
}

/** To the other ways to play: whatever has been handed in waits here till they come back to it. */
export function pauseHunt(h: Hunt, api: Api) {
  api.clear("answer");
  if (h.phase === "guess" && h.up) {
    h.pile.push(h.up);
    h.n--;
  }
  if (h.phase !== "over") h.phase = "hand";
  h.up = null;
  h.votes = {};
  h.verdict = null;
}

export function huntLeave(s: Table, pid: string, api: Api) {
  const h = s.hunt;
  if (!h) return;
  h.pile = h.pile.filter((d) => d.by !== pid);
  delete h.given[pid];
  delete h.votes[pid];
  for (const [from, to] of Object.entries(h.votes)) if (to === pid) delete h.votes[from];
  if (h.phase !== "guess") return;
  // whoever did it has gone home: on to the next one
  if (h.up?.by === pid) {
    api.clear("answer");
    h.up = null;
    if (h.pile.length) read(s, h, api);
    else h.phase = h.n > 1 ? "over" : "hand";
  } else if (everyoneIn(h, api)) tell(s, api);
}

/** What `pid`'s phone hears of it. */
export function huntView(h: Hunt, pid: string, api: Api): HuntView {
  const mine = h.pile.filter((d) => d.by === pid).at(-1);
  const out = h.phase === "guess" || h.phase === "told";
  return {
    phase: h.phase,
    gave: api.ids().filter((id) => h.given[id]),
    left: h.pile.length,
    n: h.n,
    enough: enough(h),
    given: h.given[pid] ?? 0,
    last: h.phase === "hand" && mine ? { zh: mine.zh, en: mine.en, ...(mine.cat && { cat: mine.cat }) } : null,
    yours: out && h.up?.by === pid ? h.up.id : null,
    pick: h.votes[pid] ?? null,
    verdict: h.phase === "told" ? h.verdict : null,
    cold: h.phase === "over" ? h.cold.map((d) => ({ id: d.id, zh: d.zh, en: d.en, by: d.told ? d.by : null, mine: d.by === pid && !d.told })) : [],
    tally: h.tally,
  };
}
