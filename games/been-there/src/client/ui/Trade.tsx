// Trading, by tapping: who with, then two columns, what this team gives and what it gets, each a purse
// and the cities as cards (a tap puts one on the table, another takes it back). A computer team says
// straight away whether it would take it, and can name its price; the city a team is one short of a
// full set for is offered as a deal to start from. The offers going round are over it.
import { useEffect, useMemo, useState } from "preact/hooks";
import { GROUPS, GROUP_SPACES, STYLES, activePlayers, botAcceptsTrade, canGive, cashFor, groupAt, oneShort, priceOf, type Offer } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { cardTitle, groupName, money, spaceName, t } from "../i18n";
import { send, toast } from "../store";
import { PlacePic } from "./AskParts";
import { Btn, Countdown, SeatChip, seatName, teamOf } from "./common";
import { FaceRing } from "./Hud";
import { SwapIcon } from "./icons";
import { spot } from "./spot";

/** The most a trade may ask of a team whose money is hidden. */
const HIDDEN_CAP = 99_990;

const offerText = (o: Offer) => {
  const parts = [...(o.cash ? [money(o.cash)] : []), ...o.deeds.map(spaceName), ...o.cards.map(cardTitle)];
  return parts.length ? parts.join(" + ") : t("nothing");
};

/** The cities a trade is about, the ones asked for first. */
const citiesOf = (o: { give: Offer; get: Offer }) => [...o.get.deeds, ...o.give.deeds];

/** A deal opened from somewhere else: a rival's sheet, or a city this team is one short of a set for. */
export interface DealWith {
  seat: number;
  want?: number;
  key: number;
}

/** The trades (`shown`: where the player sees them, open on a phone): the cities an offer is about light
 * up on the board for a moment (ui/spot.ts) as one comes in for this team, when the trades are opened,
 * and when the offer is tapped; and the ones in an offer being made, as they're picked. */
export function Trade({ v, seat, shown = true, dealWith, onSent }: { v: RoomView; seat: number | undefined; shown?: boolean; dealWith?: DealWith | null; onSent?: () => void }) {
  const g = v.game!;
  const mine = v.you.seats;
  const coming = g.trades.filter((o) => mine.includes(o.to) && citiesOf(o).length);
  const newest = coming[coming.length - 1];
  useEffect(() => {
    if (shown && newest) spot(citiesOf(newest));
  }, [shown, newest?.id]);
  return (
    <div class="trade">
      {g.trades.length > 0 && (
        <ul class="offers">
          {g.trades.map((o) => {
            const incoming = mine.includes(o.to);
            const outgoing = mine.includes(o.from);
            return (
              <li key={o.id} class={incoming ? "incoming" : ""} onClick={() => citiesOf(o).length && spot(citiesOf(o))}>
                <p>
                  {incoming ? t("offerFrom", { from: seatName(v, o.from) }) : outgoing ? t("offerTo", { to: seatName(v, o.to) }) : t("offerBetween", { from: seatName(v, o.from), to: seatName(v, o.to) })}{" "}
                  <Countdown until={o.expiresAt} />
                </p>
                <p class="deal">
                  <span>
                    <SeatChip v={v} seat={o.from} small /> {offerText(o.give)}
                  </span>
                  <span aria-hidden="true">
                    <SwapIcon size={20} />
                  </span>
                  <span>
                    <SeatChip v={v} seat={o.to} small /> {offerText(o.get)}
                  </span>
                </p>
                {incoming && (
                  <div class="choices answers">
                    <Btn onClick={() => send({ t: "offer-reply", id: o.id, accept: false })}>{t("decline")}</Btn>
                    <Btn kind="primary" onClick={() => send({ t: "offer-reply", id: o.id, accept: true })}>
                      {t("acceptDeal")}
                    </Btn>
                  </div>
                )}
                {outgoing && <Btn onClick={() => send({ t: "offer-cancel", id: o.id })}>{t("cancel")}</Btn>}
              </li>
            );
          })}
        </ul>
      )}
      {seat !== undefined && !g.s.ps[seat].out && <Composer v={v} seat={seat} dealWith={dealWith} onSent={onSent} />}
    </div>
  );
}

const empty = (): Offer => ({ cash: 0, deeds: [], cards: [] });
const some = (o: Offer) => o.cash > 0 || o.deeds.length > 0 || o.cards.length > 0;

function Composer({ v, seat, dealWith, onSent }: { v: RoomView; seat: number; dealWith?: DealWith | null; onSent?: () => void }) {
  const s = v.game!.s;
  const others = activePlayers(s).filter((q) => q !== seat);
  const [picked, setTo] = useState<number | null>(null);
  // (one other team: there's nobody to pick)
  const to = picked !== null && others.includes(picked) ? picked : others.length === 1 ? others[0] : null;
  const [give, setGive] = useState<Offer>(empty());
  const [get, setGet] = useState<Offer>(empty());
  /** The city the deal began with: first on its side, so it's seen on the table. */
  const [lead, setLead] = useState<number | null>(null);
  const styleOf = (q: number) => {
    const bot = teamOf(v, q)?.bot;
    return bot ? STYLES[bot] : null;
  };
  /** With this team, for this city: what would be fair on the table to begin with. */
  const start = (q: number, want?: number) => {
    const wants: Offer = want === undefined ? empty() : { cash: 0, deeds: [want], cards: [] };
    setTo(q);
    setGet(wants);
    setLead(want ?? null);
    if (want === undefined) return;
    const style = styleOf(q);
    const cash = s.ps[q].cash < 0 || !style ? Math.min(s.ps[seat].cash, Math.ceil((priceOf(s, want) * 1.5) / 10) * 10) : cashFor(s, seat, q, empty(), wants, style);
    setGive({ ...empty(), cash: Math.max(0, cash ?? 0) });
    spot([want]);
  };
  useEffect(() => {
    if (dealWith && others.includes(dealWith.seat)) start(dealWith.seat, dealWith.want);
  }, [dealWith?.key]);
  const tradeable = (p: number) =>
    s.deeds
      .map((d, at) => ({ d, at }))
      .filter(({ d, at }) => {
        if (!d || d.owner !== p) return false;
        const grp = groupAt(at);
        return grp === null || GROUP_SPACES[grp].every((x) => s.deeds[x]!.owner !== p || s.deeds[x]!.houses === 0);
      })
      .map((x) => x.at)
      .sort((a, b) => Number(b === lead) - Number(a === lead) || (groupAt(a) ?? 99) - (groupAt(b) ?? 99) || a - b);
  const toggle = (o: Offer, set: (o: Offer) => void, at: number) => {
    const on = !o.deeds.includes(at);
    const next = { ...o, deeds: on ? [...o.deeds, at] : o.deeds.filter((x) => x !== at) };
    set(next);
    // (the offer's cities light up as they're picked, the one just picked first)
    const all = o === give ? [...next.deeds, ...get.deeds] : [...give.deeds, ...next.deeds];
    spot(on ? [at, ...all.filter((x) => x !== at)] : all);
  };
  const toggleCard = (o: Offer, set: (o: Offer) => void, c: string) =>
    set({ ...o, cards: o.cards.includes(c) ? o.cards.filter((x) => x !== c) : [...o.cards, c] });
  const pd = s.pending;
  const inDebt = pd?.k === "debt" && (pd.who === seat || pd.who === to);
  // With the money hidden (更多规则) the other team's cash isn't known here (-1): ask for any amount,
  // and the server says whether they have it.
  const cashOf = (p: number) => (s.ps[p].cash < 0 ? HIDDEN_CAP : s.ps[p].cash);
  const known = (p: number) => (s.ps[p].cash < 0 ? { ...s, ps: s.ps.map((x, i) => (i === p ? { ...x, cash: HIDDEN_CAP } : x)) } : s);
  const ok = to !== null && !inDebt && canGive(s, seat, give) && canGive(known(to), to, get) && (some(give) || some(get));
  // What a computer team would say; and, if no, the cash that would turn it.
  const style = to !== null ? styleOf(to) : null;
  const judged = ok && style && s.ps[to!].cash >= 0 ? { yes: botAcceptsTrade(s, to!, get, give, style) } : null;
  const price = judged && !judged.yes ? cashFor(s, seat, to!, give, get, style!) : null;
  const deals = useMemo(() => oneShort(s, seat), [s, seat]);
  const purse = (p: number, o: Offer, set: (o: Offer) => void, label: string) => {
    const max = cashOf(p);
    const put = (n: number) => set({ ...o, cash: Math.max(0, Math.min(max, Math.floor(n) || 0)) });
    const step = o.cash >= 200 ? 50 : 10;
    return (
      <div class="purse">
        <button type="button" aria-label={`${label} -`} disabled={o.cash <= 0} onClick={() => put(o.cash - (o.cash > 200 ? 50 : 10))}>
          −
        </button>
        <label>
          <span class="sr">{label}</span>
          <i>$</i>
          <input type="number" inputMode="numeric" min={0} max={max} step={10} value={o.cash} onInput={(e) => put(Number((e.target as HTMLInputElement).value))} />
        </label>
        <button type="button" aria-label={`${label} +`} disabled={o.cash >= max} onClick={() => put(o.cash + step)}>
          ＋
        </button>
      </div>
    );
  };
  const side = (p: number, o: Offer, set: (o: Offer) => void, title: string) => {
    const cities = tradeable(p);
    return (
      <fieldset>
        <legend>
          <FaceRing color={teamOf(v, p)?.color ?? 0} size={30} p={null} />
          {title}
        </legend>
        {purse(p, o, set, title)}
        <ul class="table-cards">
          {cities.map((at) => {
            const grp = groupAt(at);
            return (
              <li key={at}>
                <button
                  type="button"
                  class="mini"
                  aria-pressed={o.deeds.includes(at)}
                  style={grp !== null ? { "--g": GROUPS.find((x) => x.id === grp)!.color } : undefined}
                  onClick={() => toggle(o, set, at)}
                >
                  <PlacePic at={at} />
                  <span>
                    <b>{spaceName(at)}</b>
                    <small class="num">{s.deeds[at]!.mort ? t("mortgaged") : money(priceOf(s, at))}</small>
                  </span>
                </button>
              </li>
            );
          })}
          {s.ps[p].keep.map((c) => (
            <li key={c}>
              <button type="button" class="mini card" aria-pressed={o.cards.includes(c)} onClick={() => toggleCard(o, set, c)}>
                <span>
                  <b>{cardTitle(c)}</b>
                </span>
              </button>
            </li>
          ))}
          {!cities.length && !s.ps[p].keep.length && <li class="muted">{t("noCitiesYet")}</li>}
        </ul>
        {s.deeds.some((d, at) => d && d.owner === p && !cities.includes(at)) && <p class="hint">{t("tradeNoHouses")}</p>}
      </fieldset>
    );
  };
  return (
    <div class="composer">
      {others.length > 1 && (
        <div class={`partners choices${to !== null ? " picked" : ""}`} role="group" aria-label={t("tradeWith")}>
          {others.map((q) => (
            <button type="button" key={q} class="btn partner" aria-pressed={to === q} onClick={() => to !== q && start(q)}>
              <FaceRing color={teamOf(v, q)?.color ?? 0} size={to === null ? 48 : 30} p={null} />
              <b>{seatName(v, q)}</b>
            </button>
          ))}
        </div>
      )}
      {to === null && deals.length === 0 && <p class="hint center">{t("tradePick")}</p>}
      {to === null &&
        deals.map(({ at, owner, group }) => (
          <button key={at} type="button" class="deal-tip" onClick={() => start(owner, at)}>
            <PlacePic at={at} />
            <span>
              <b>{t("dealTip", { space: spaceName(at), set: groupName(group) })}</b>
              <small>{t("dealTipWho", { team: seatName(v, owner) })}</small>
            </span>
            <em>{t("dealTipGo")}</em>
          </button>
        ))}
      {to !== null && (
        <>
          <div class="sides">
            {side(seat, give, setGive, t("youGive"))}
            {side(to, get, setGet, t("youGet"))}
          </div>
          <div class="trade-foot">
            {inDebt ? (
              <p class="hint center">{t("noTradeInDebt")}</p>
            ) : judged ? (
              <p class={`says${judged.yes ? " yes" : " no"}`}>
                <span>{t(judged.yes ? "botYes" : price !== null ? "botMore" : "botNo", { team: seatName(v, to) })}</span>
                {price !== null && (
                  <button type="button" onClick={() => setGive({ ...give, cash: price })}>
                    {t("botPrice", { amount: money(price) })}
                  </button>
                )}
              </p>
            ) : (
              !ok && <p class="hint center">{t("tradeHow")}</p>
            )}
            <Btn
              kind="primary"
              wide
              disabled={!ok}
              onClick={() => {
                send({ t: "offer", to, give, get, seat });
                setGive(empty());
                setGet(empty());
                // (back to the table, where a deal is seen to be made; a computer answers in a moment)
                if (!teamOf(v, to)?.bot) toast(t("offerSent", { team: seatName(v, to) }));
                onSent?.();
              }}
            >
              {t("sendOffer")}
            </Btn>
          </div>
        </>
      )}
    </div>
  );
}
