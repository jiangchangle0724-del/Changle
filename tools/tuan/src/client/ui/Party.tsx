// 一起点 (T169, Steve: 学习 uber): one order several people fill. Whoever starts it (/tuan/p/new/<group buy or a shop's goods>)
// sends its link; whoever opens that (/tuan/p/<token>) sees who's at the table and what they picked, picks their own from the
// same page of goods as always (…/pick), and the one who started it checks everybody's out (…/pay). Ordered, it says what each
// one's share comes to, and how the order stands. A script of its own with its words (i18n-party.ts), over a group buy's page.
import "../i18n-party";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { OfferPage, PartView, PartyOrder, PartyPage } from "../../api";
import { BASE } from "../../base";
import { COLORS, type Color } from "../../engine/look";
import { plainDollars } from "../../engine/money";
import { PARTY_NAME, PARTY_PEOPLE } from "../../engine/party";
import { vancouverDay } from "../../engine/time";
import { ApiFail, booted, type Cart, getOffer, getShop, photoUrl, saveCart, savedCart } from "../api";
import { useLookAgain } from "../back";
import { came } from "../came";
import { clockSpan, type Key, said, slotDayWords, t, whenText } from "../i18n";
import { go, replaceAddress } from "../nav";
import { myParties } from "../going";
import { calledHere, getParty, inParty, lookParty, moveParty, partyKey, partyOrdered, picked, putPart, startParty } from "../parties";
import { DemoBanner } from "./ShopParts";
import { afterSheets, brandStyle, CopyButton, EmptyArt, Ghosts, IconCheck, IconClock, IconDown, IconNext, IconPin, IconPlus, IconShare, Lines, money, qtyText, Roll, Sheet, Toast, TopBar, Translated, useLang, useTitle } from "./common";
import { SpendNudge } from "./Deals";
import { tick as felt } from "./haptic";
import { Nowhere } from "./NotFound";
import { OfferView, type Together } from "./Offer";
// (its host's checkout comes with it: …/pay is drawn whole)
import "./Checkout";
import { ShareDoor } from "./ShareDoor";

/** While it's being filled, it's looked at this often for what others put in; ordered, for how that stands. */
const AGAIN = 5_000;
const LATER = 30_000;
/** Why somebody is sent back to its page: said there. */
let why: string | null = null;

const at = (token: string): string => `${BASE}/p/${token}`;
/** Back to its page: to the one it was come from, else in this one's place. */
function back(token: string, word?: string) {
  if (word) why = word;
  // (their name was asked for in a sheet, which may only just have closed)
  afterSheets(() => {
    const from: unknown = history.state?.previous;
    if (typeof from === "string" && from.split("?")[0] === at(token)) history.back();
    else go(at(token), { replace: true });
  });
}
/** One by its link: read, and while `watch`, again and again. */
function useParty(token: string, watch: boolean) {
  const [page, setPage] = useState<PartyPage | null>(() => {
    // (what came inside the page is what anybody with the link sees: a phone that's in it asks for its own)
    const sent = getParty.kept(token) ? null : booted<PartyPage>(`/parties/${token}`);
    return sent && !inParty(token) ? getParty.seed(sent, token) : getParty.kept(token);
  });
  const [trouble, setTrouble] = useState<"none" | Key | null>(null);
  const load = () =>
    getParty(token).then(
      (got) => {
        setPage(got);
        setTrouble(null);
      },
      (e) => setTrouble(e instanceof ApiFail && e.code === "notfound" ? "none" : e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"),
    );
  useEffect(() => void load(), [token]);
  useLookAgain(() => void load(), 3_000);
  const skew = useRef(0);
  if (page) skew.current = page.now - Date.now();
  useEffect(() => {
    const every = !page || !watch || page.state === "over" ? 0 : page.state === "open" ? AGAIN : page.order && !page.order.picked && page.order.status !== "cancelled" ? LATER : 0;
    if (!page || !every) return;
    const till = page.until - page.now + Date.now();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      // (its time is up: nothing in it has changed, but what can be done with it has)
      if (page.state === "open" && Date.now() >= till) return void load();
      lookParty(page).then((got) => got && setPage(got), () => undefined);
    }, every);
    return () => clearInterval(timer);
  }, [page, watch]);
  return { page, setPage, trouble, load };
}

function Waiting({ trouble, onAgain }: { trouble: Key | null; onAgain: () => void }) {
  return (
    <div class="page page-grouped page-room page-mid" data-waiting={trouble ? undefined : ""}>
      <TopBar />
      {trouble ? (
        <div class="empty">
          <p>{t(trouble)}</p>
          <button type="button" class="btn btn-quiet" onClick={onAgain}>
            {t("retry")}
          </button>
        </div>
      ) : (
        <Ghosts kind="list" />
      )}
    </div>
  );
}

// ---------- who's who ----------

/** (a name is as its owner typed it, whatever a shop has by that name) */
const Name = ({ of: name }: { of: string }) => <span translate={false}>{name}</span>;
const letter = (name: string): string => ([...name.trim()][0] ?? "").toUpperCase();
/** On a face: 小王 is 王 and 阿梅 梅 (at one table half of them may be 小 somebody). */
const called = (name: string): string => letter(name.trim().replace(/^[小老阿大](?=\p{Script=Han})/u, ""));
/** Everybody's color, one of the shops', the same each time it's looked at; nobody has another's while there are enough of them. */
const colorsOf = (parts: readonly Pick<PartView, "id">[]): Map<string, Color> => {
  const out = new Map<string, Color>();
  for (const { id } of parts) {
    const first = [...id].reduce((sum, one) => sum * 7 + one.charCodeAt(0), 0) % COLORS.length;
    const turn = COLORS.map((_, n) => COLORS[(first + n) % COLORS.length]);
    out.set(id, turn.find((color) => ![...out.values()].includes(color)) ?? turn[0]);
  }
  return out;
};
const Face = ({ page, part }: { page: Pick<PartyPage, "parts">; part: Pick<PartView, "id" | "name"> }) => (
  <span class="party-face" style={brandStyle(colorsOf(page.parts).get(part.id)!)} aria-hidden="true" translate={false}>
    {called(part.name)}
  </span>
);

/** Everybody at one table: a plate each, what they picked first on it, their face on its rim; `children`: an empty one, to call somebody to. */
function Table({ page, children }: { page: PartyPage; children?: ComponentChildren }) {
  return (
    <ul class="party-table" data-many={page.parts.length + (children ? 1 : 0) > 4 ? "" : undefined}>
      {page.parts.map((part) => {
        const first = part.goods.find((good) => good.photo) ?? part.goods[0];
        return (
          <li key={part.id} class="party-seat">
            <span class="party-plate" data-empty={first ? undefined : ""}>
              {first?.photo ? <img key={first.photo} src={photoUrl(first.photo, true)} alt="" width={64} height={64} decoding="async" /> : first && <span aria-hidden="true">{letter(said(first.name))}</span>}
              {part.goods.length > 1 && (
                <span class="party-more" aria-hidden="true">
                  +{part.goods.length - 1}
                </span>
              )}
              <Face page={page} part={part} />
            </span>
            <span class="party-who" translate={false}>
              {part.id === page.me?.id ? t("ptYou") : part.name}
            </span>
          </li>
        );
      })}
      {children}
    </ul>
  );
}

/** Its link and picture to send on: `children`, the button. */
function Call({ page, open, class: look, children }: { page: PartyPage; open?: boolean; class?: string; children?: ComponentChildren }) {
  const { token, shop, offer } = page;
  const link = `${location.origin}${at(token)}`;
  const { name } = page.parts[0];
  const store = offer.kind === "store";
  return (
    <ShareDoor
      name={t("ptCalls", { name })}
      by={said(shop.name)}
      link={link}
      words={t("ptCallText", { name, shop: shop.name })}
      color={shop.color}
      page="order"
      open={open}
      class={look}
      parts={async ({ offerFlyer, shopFlyer }) => ({
        ...(store ? shopFlyer(await getShop(shop.slug), link) : offerFlyer(await getOffer(offer.id), link)),
        name: t("ptCalls", { name }),
        detail: [said(shop.name), !store && said(offer.title)].filter(Boolean).join(" · "),
        scan: t("ptScan"),
      })}
    >
      {children}
    </ShareDoor>
  );
}

// ---------- starting one ----------

export function StartView({ offerId }: { offerId: string }) {
  useLang();
  useTitle(t("ptTitle"));
  const [offer, setOffer] = useState<OfferPage | null>(() => getOffer.kept(offerId));
  const [gone, setGone] = useState(false);
  const [name, setName] = useState(() => [...calledHere()].slice(0, PARTY_NAME).join(""));
  const [problem, setProblem] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => void getOffer(offerId).then(setOffer, (e) => setGone(e instanceof ApiFail && e.code === "notfound")), []);
  // (one started here and not ordered yet: that one, unless they'd rather have another)
  const [open] = useState(() => myParties().find((one) => one.offerId === offerId && one.host && one.state === "open"));
  if (gone) return <Nowhere title={t("goneTitle")} line={t("goneBody")} />;
  const cart = savedCart(offerId);
  const pieces = Object.keys(cart).length;
  const shut = offer && offer.offer.state !== "open";
  async function start(event: Event) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setProblem("ptNameNeed");
      return field.current?.focus();
    }
    setBusy(true);
    setProblem(null);
    try {
      const page = await startParty(offerId, name.trim(), cart);
      // (what was in the cart is in this one now, and comes back to it if this is called off)
      saveCart(offerId, {});
      felt();
      go(`${at(page.token)}?new=1`, { replace: true });
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : "failed";
      setBusy(false);
      setProblem(code === "name" ? "ptNameNeed" : code === "closed" ? "ptShut" : code === "network" ? "netDown" : code === "limit" ? "limit" : code === "soldout" || code === "item" || code === "qty" || code === "perbuyer" ? "ptRunOut" : "failed");
      if (code === "name") field.current?.focus();
    }
  }
  const named = problem === "ptNameNeed";
  return (
    <form class="page page-room page-mid party-page" style={offer ? brandStyle(offer.shop.look.color) : undefined} onSubmit={start} noValidate>
      <TopBar />
      <section class="hero">
        <h1>{t("ptStart")}</h1>
        {offer && (
          <a class="shop-name" href={`${BASE}/s/${offer.shop.slug}`}>
            {offer.shop.name}
            <IconNext size={14} />
          </a>
        )}
      </section>
      <ol class="party-how">
        {(["ptStep1", "ptStep2", "ptStep3"] as const).map((step, n) => (
          <li key={step} style={{ "--n": n }}>
            <span class="party-step" aria-hidden="true">
              {n === 0 ? <IconShare size={22} /> : n === 1 ? <IconPlus size={22} /> : <IconCheck size={22} />}
            </span>
            {t(step)}
          </li>
        ))}
      </ol>
      <section class="panel stack">
        <label class="field">
          <span class="field-label">{t("ptName")}</span>
          <input ref={field} type="text" name="nickname" maxLength={PARTY_NAME} autocomplete="nickname" enterkeyhint="go" placeholder={t("namePlaceholder")} value={name} aria-invalid={named ? "true" : undefined} onInput={(event) => (setName(event.currentTarget.value), named && setProblem(null))} />
          {named ? (
            <span class="problem" role="alert">
              {t("ptNameNeed")}
            </span>
          ) : (
            <span class="hint">{t("ptNameSeen")}</span>
          )}
        </label>
        {pieces > 0 && <p class="hint">{t("ptCartIn", { n: pieces })}</p>}
        {problem && !named && (
          <p class="problem" role="alert">
            {t(problem)}
          </p>
        )}
        {shut && !problem && <p class="problem">{t("ptShut")}</p>}
        <button type="submit" class="btn btn-primary btn-block btn-lg" disabled={busy || !!shut}>
          {t(busy ? "ptGoing" : "ptGo")}
        </button>
        {open && (
          <a class="link-btn center" href={at(open.token)}>
            {t("togOpen")}
          </a>
        )}
      </section>
    </form>
  );
}

// ---------- its page ----------

export function PartyView({ token, fresh }: { token: string; fresh: boolean }) {
  useLang();
  const { page, setPage, trouble, load } = useParty(token, true);
  // (just started: what to send comes up by itself, once)
  useLayoutEffect(() => {
    if (fresh) replaceAddress(at(token));
  }, []);
  const host = page?.parts[0].name ?? "";
  useTitle(!page ? t("ptTitle") : page.me?.host ? t("ptYours") : page.state === "open" && !page.me ? t("ptCalls", { name: host }) : t("ptWith", { name: host }));
  if (trouble === "none") return <Nowhere title={t("ptNoSuch")} line={t("ptNoSuchLine")} />;
  if (!page) return <Waiting trouble={trouble} onAgain={() => void load()} />;
  return (
    <>
      {page.shop.demo && <DemoBanner slug={page.shop.slug} />}
      {page.order ? <Ordered page={page} order={page.order} onPage={setPage} /> : page.state === "open" ? <Open page={page} onPage={setPage} onAgain={load} fresh={fresh} /> : <Over page={page} />}
    </>
  );
}

/** Whose it is, and the shop it's at. */
function Head({ page, title, line, children }: { page: PartyPage; title: string; line?: ComponentChildren; children?: ComponentChildren }) {
  const { shop, offer } = page;
  const store = offer.kind === "store";
  return (
    <section class="hero party-hero">
      <h1>{title}</h1>
      <a class={shop.logo ? "shop-name shop-name-logo" : "shop-name"} href={`${BASE}/s/${shop.slug}`}>
        {shop.logo && <img class="shop-name-pic" src={photoUrl(shop.logo, true)} alt="" width={28} height={28} decoding="async" />}
        {shop.name}
        <IconNext size={14} />
      </a>
      {!store && <p class="hint">{offer.title}</p>}
      {line}
      {children}
    </section>
  );
}

/** How many, and how much: "3 个人 · 5 件". */
const many = (page: PartyPage): string => {
  const people = page.parts.filter((part) => part.goods.length).length;
  return [people > 1 ? t("ptPeople", { n: people }) : people && page.me?.host && page.parts.length === 1 ? t("ptAlone") : "", page.pieces > 0 && t("cartCount", { n: page.pieces })].filter(Boolean).join(" · ");
};

/** One's own at the top, where it's looked for. */
const mineFirst = ({ parts, me }: PartyPage): PartView[] => [...parts].sort((a, b) => Number(b.id === me?.id) - Number(a.id === me?.id));

/** What changed since it was last looked at, in somebody else's part; or nothing. */
function news(before: readonly PartView[], page: PartyPage): string | null {
  const [was, is] = [before, page.parts].map((parts) => new Map(parts.filter((part) => part.id !== page.me?.id).map((part) => [part.id, part])));
  for (const [id, part] of is) if (!was.has(id) || (!was.get(id)!.goods.length && part.goods.length)) return t("ptCame", { name: part.name });
  for (const [id, part] of was) if (!is.has(id)) return t("ptWent", { name: part.name });
  const said = (part: PartView) => part.goods.map(({ itemId, qty }) => `${itemId}${qty}`).join();
  for (const [id, part] of is) if (said(was.get(id)!) !== said(part)) return t("ptMoved", { name: part.name });
  return null;
}

function Goods({ goods }: { goods: PartView["goods"] }) {
  return (
    <ul class="sum-lines sum-lines-pics">
      {goods.map((good) => (
        <li key={good.itemId}>
          <span class="sum-what">
            {good.photo ? (
              <img class="sum-pic" src={photoUrl(good.photo, true)} alt="" width={44} height={44} decoding="async" />
            ) : (
              <span class="sum-pic sum-pic-none" aria-hidden="true">
                {letter(said(good.name))}
              </span>
            )}
            <span>
              {said(good.name)} <span class="hint">{`×\u00a0${qtyText(good.unit, good.qty)}`}</span>
              {good.short && <span class="item-tag item-tag-warn">{t("ptShort")}</span>}
            </span>
          </span>
          <span>{money(good.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Being filled. */
function Open({ page, onPage, onAgain, fresh }: { page: PartyPage; onPage: (page: PartyPage) => void; onAgain: () => Promise<void>; fresh: boolean }) {
  const { token, me, parts, trouble } = page;
  const [toast, setToast] = useState<string | null>(() => why);
  const [asking, setAsking] = useState<PartView | "end" | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    why = null;
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3_500);
    return () => clearTimeout(timer);
  }, [toast]);
  // (somebody put theirs in while this was looked at)
  const before = useRef(parts);
  useEffect(() => {
    const word = before.current === parts ? null : news(before.current, page);
    before.current = parts;
    if (!word) return;
    felt();
    setToast(word);
  }, [parts]);
  const mine = parts.find((part) => part.id === me?.id);
  const host = parts[0];
  const total = page.goods - page.off;
  const some = page.pieces > 0;
  const act = async (what: () => Promise<PartyPage>) => {
    setBusy(true);
    try {
      onPage(await what());
      setAsking(null);
    } catch (e) {
      // (ordered or over meanwhile: its page says so)
      if (e instanceof ApiFail && (e.code === "taken" || e.code === "over" || e.code === "bad")) await onAgain();
      else setToast(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
      setAsking(null);
    } finally {
      setBusy(false);
    }
  };
  const callOff = () =>
    act(async () => {
      const over = await moveParty(token, "end");
      // (what was theirs is in their cart again)
      if (mine?.goods.length && !Object.keys(savedCart(page.offer.id)).length) saveCart(page.offer.id, cartOf(mine));
      return over;
    });
  return (
    <div class={`page page-room page-mid party-page${(me?.host && some) || !mine?.goods.length ? " page-with-dock" : ""}`} style={brandStyle(page.shop.color)}>
      <TopBar>
        <Call page={page} />
      </TopBar>
      <Head
        page={page}
        title={me?.host ? t("ptYours") : me ? t("ptWith", { name: host.name }) : t("ptCalls", { name: host.name })}
        line={page.offer.kind === "group" && (
          <p class="state state-open">
            <IconClock />
            {t("closesAt", { when: whenText(page.until) })}
          </p>
        )}
      >
        <Table page={page}>
          {parts.length < PARTY_PEOPLE && (
            <li class="party-seat">
              <Call page={page} open={fresh} class="party-plate party-plate-free">
                <IconPlus size={24} />
                <span class="hidden-words">{t("ptCallThem")}</span>
              </Call>
              <span class="party-who" aria-hidden="true">
                {t("ptCall")}
              </span>
            </li>
          )}
        </Table>
        {!me && <p class="party-lead">{t("ptLead", { name: host.name })}</p>}
        {me && !me.host && <p class="party-lead">{t("ptWait", { name: host.name })}</p>}
        {me?.host && parts.length === 1 && (
          <Call page={page} class="btn btn-primary btn-block">
            <IconShare />
            {t("ptCallThem")}
          </Call>
        )}
        {page.shop.demo && parts.length > 1 && me?.host && (
          <p class="hint" role="note">
            {t("ptMadeUp")}
          </p>
        )}
      </Head>
      {trouble && (
        <p class="demo-note party-trouble" role="status">
          {t(trouble === "closed" ? "ptShut" : trouble === "days" ? "ptApart" : "ptRunOut")}
        </p>
      )}
      <section class="panel" aria-labelledby="party-things">
        <div class="row-between">
          <h2 class="panel-title" id="party-things">
            {t("ptThings")}
          </h2>
          <span class="hint">
            <Roll text={many(page)} />
          </span>
        </div>
        <ul class="party-parts">
          {mineFirst(page).map((part) => (
            <li key={part.id}>
              <div class="party-part-top">
                <Face page={page} part={part} />
                <h3 class="party-name">
                  {part.id === me?.id ? t("ptYou") : <Name of={part.name} />}
                  {part === host && !me?.host && <span class="item-tag">{t("ptHost")}</span>}
                </h3>
                {part.goods.length > 0 ? <strong>{money(part.sum)}</strong> : <span class="hint">{t("ptNone")}</span>}
              </div>
              {part.goods.length > 0 && <Goods goods={part.goods} />}
              {part.id === me?.id ? (
                <div class="party-acts">
                  <a class="btn btn-quiet btn-sm" href={`${at(token)}/pick`}>
                    {t(part.goods.length ? "ptChange" : "ptPick")}
                  </a>
                  {part !== host && (
                    <button type="button" class="link-btn" disabled={busy} onClick={() => void act(() => putPart(token, part.name, {}))}>
                      {t("ptLeave")}
                    </button>
                  )}
                </div>
              ) : (
                me?.host && (
                  <div class="party-acts">
                    <button type="button" class="link-btn" aria-label={t("ptOutAsk", { name: part.name })} onClick={() => setAsking(part)}>
                      {t("ptOut")}
                    </button>
                  </div>
                )
              )}
            </li>
          ))}
        </ul>
        {some && (
          <dl class="sums">
            {page.off > 0 && (
              <>
                <div>
                  <dt>{t(page.estimate ? "goodsEstimate" : "goods")}</dt>
                  <dd>{money(page.goods)}</dd>
                </div>
                <div class="sums-saved">
                  <dt>{t("ptOff")}</dt>
                  <dd>−{money(page.off)}</dd>
                </div>
              </>
            )}
            <div class="sums-total">
              <dt>{t(page.estimate ? "totalEstimate" : "total")}</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>
        )}
        {page.more && some && <SpendNudge deals={page.more.deals} goods={page.more.left} />}
      </section>
      {me?.host && (
        <button type="button" class="link-btn center party-end" onClick={() => setAsking("end")}>
          {t("ptEnd")}
        </button>
      )}
      <Translated of={[page.shop.name, page.offer.title, ...parts.flatMap((part) => part.goods.map((good) => good.name))]} />
      {me?.host && some ? (
        <div class="dock dock-ink">
          <span class="dock-cart">
            <span class="dock-count">
              <Roll text={many(page)} />
            </span>
            <span class="dock-total">
              <Roll text={`${page.estimate ? `${t("estimate")} ` : ""}${money(total)}`} />
            </span>
          </span>
          <a class="btn btn-primary" href={`${at(token)}/pay`}>
            {t("checkout")}
          </a>
        </div>
      ) : (
        !mine?.goods.length && (
          <div class="dock">
            <a class="btn btn-primary btn-block" href={`${at(token)}/pick`}>
              {t("ptPick")}
            </a>
          </div>
        )
      )}
      {asking && (
        <Sheet
          title={asking === "end" ? t("ptEnd") : t("ptOutAsk", { name: asking.name })}
          onClose={() => setAsking(null)}
          footer={
            <div class="row">
              <button type="button" class="btn btn-quiet grow" onClick={() => setAsking(null)}>
                {t("ptKeep")}
              </button>
              <button type="button" class="btn btn-danger grow" disabled={busy} onClick={() => void (asking === "end" ? callOff() : act(() => moveParty(token, "out", { id: asking.id })))}>
                {t(asking === "end" ? "ptEnd" : "ptOut")}
              </button>
            </div>
          }
        >
          {asking === "end" ? <p>{t("ptEndAsk")}</p> : <Goods goods={asking.goods} />}
        </Sheet>
      )}
      <Toast text={toast} />
    </div>
  );
}

const cartOf = (part: Pick<PartView, "goods">): Cart => Object.fromEntries(part.goods.map(({ itemId, qty }) => [itemId, qty]));

/** Called off, or its time is up; or somebody who picked too late for one that was ordered. */
function Over({ page }: { page: PartyPage }) {
  return (
    <div class="page page-room page-mid party-page" style={brandStyle(page.shop.color)}>
      <TopBar />
      <div class="empty">
        <EmptyArt />
        <h1>{t("ptOver")}</h1>
        <p>{t("ptOverLine")}</p>
        <OnOne page={page} />
        {page.me?.host && (
          <a class="link-btn" href={`${BASE}/p/new/${page.offer.id}`}>
            {t("ptAgain")}
          </a>
        )}
      </div>
    </div>
  );
}
/** To the goods, with what they had picked in their own cart. */
function OnOne({ page }: { page: PartyPage }) {
  const { id } = page.offer;
  const mine = page.parts.find((part) => part.id === page.me?.id);
  const theirs = picked.of(page.token) ?? (page.state === "over" && mine ? cartOf(mine) : {});
  return (
    <a
      class="btn btn-primary btn-block"
      href={`${BASE}/t/${id}`}
      onClick={() => {
        if (!Object.keys(savedCart(id)).length && Object.keys(theirs).length) saveCart(id, theirs);
        picked.forget();
      }}
    >
      {t("ptOwn")}
    </a>
  );
}

// ---------- ordered ----------

/** How the order stands, in a line. */
function standing({ status, picked: had, how, post, arrived }: PartyOrder): Key {
  if (status === "cancelled") return "stageCancelled";
  if (had) return post ? "stageSent" : how === "delivery" ? "stageDelivered" : "stagePicked";
  if (arrived) return post ? "stageArrivedPost" : how === "delivery" ? "stageArrivedDelivery" : "stageArrivedPickup";
  return status === "confirmed" ? "ptConfirmed" : "stageWaitConfirm";
}

function Ordered({ page, order, onPage }: { page: PartyPage; order: PartyOrder; onPage: (page: PartyPage) => void }) {
  const { me, parts, token } = page;
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(() => why);
  useEffect(() => {
    why = null;
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4_000);
    return () => clearTimeout(timer);
  }, [toast]);
  const host = parts[0];
  const mine = parts.find((part) => part.id === me?.id && part.goods.length > 0);
  const gone = order.status === "cancelled";
  const eating = mineFirst(page).filter((part) => part.goods.length);
  const day = order.slot && slotDayWords(vancouverDay(order.slot.at), vancouverDay(page.now));
  const tick = async (part: PartView) => {
    setBusy(part.id);
    felt();
    try {
      onPage(await moveParty(token, "paid", { id: part.id, on: !part.paid }));
    } catch (e) {
      setToast(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
    } finally {
      setBusy(null);
    }
  };
  // what's sent to the others: who, what, how much
  const bill = () =>
    [
      t("ptCopyHead", { shop: page.shop.name }),
      ...eating.map((part) => `${part.name} ${plainDollars(part.share!.total)}（${part.goods.map((good) => `${said(good.name)}×${qtyText(good.unit, good.qty)}`).join("、")}）`),
      `${t(page.estimate ? "totalEstimate" : "total")} ${plainDollars(order.total)}`,
      `${location.origin}${at(token)}`,
    ].join("\n");
  const row = (label: string, cents: number, less = false) =>
    cents > 0 && (
      <div class={less ? "sums-saved" : undefined}>
        <dt>{label}</dt>
        <dd>
          {less && "−"}
          {money(cents)}
        </dd>
      </div>
    );
  return (
    <div class="page page-room page-mid party-page" style={brandStyle(page.shop.color)}>
      <TopBar />
      <Head page={page} title={gone ? t("stageCancelled") : me?.host ? t("ptDone") : t("ptDoneBy", { name: host.name })}>
        <Table page={page} />
        {!me?.host && !gone && (mine ? (
          <div class="party-owe">
            <span>{t("ptOwe", { name: host.name })}</span>
            <strong>
              {page.estimate && <small>{t("estimate")} </small>}
              {money(mine.share!.total)}
            </strong>
            {mine.paid && (
              <span class="chip chip-good">
                <IconCheck size={14} />
                {t("ptThanks", { name: host.name })}
              </span>
            )}
          </div>
        ) : (
          <>
            <p class="party-lead">{t("ptNoOwe")}</p>
            <OnOne page={page} />
          </>
        ))}
      </Head>
      <section class="panel">
        <div class="fact">
          <h2>{t(standing(order))}</h2>
          {order.slot && day && (
            <p class="order-slot">
              <IconClock size={14} />
              {`${day.top} ${clockSpan(order.slot.at, order.slot.end)}`}
            </p>
          )}
          <p class="party-place">
            <IconPin size={14} />
            <span>
              {[t(order.post ? "post" : order.how), order.place].filter(Boolean).join(" · ")}
              {order.address && <Lines text={order.address} />}
              {!order.slot && order.hours && <span class="hint">{order.hours}</span>}
            </span>
          </p>
        </div>
        {order.mine && (
          <a class="btn btn-quiet btn-block" href={`${BASE}/o/${order.mine.code}`}>
            {t("ptSee")}
          </a>
        )}
      </section>
      {!gone && (
        <>
          <section class="panel" aria-labelledby="party-bill">
            <div class="row-between">
              <h2 class="panel-title" id="party-bill">
                {t("ptBill")}
              </h2>
              <span class="hint">{many(page)}</span>
            </div>
            <ul class="party-parts party-bill">
              {eating.map((part) => {
                const share = part.share!;
                return (
                  <li key={part.id}>
                    <details>
                      <summary>
                        <Face page={page} part={part} />
                        <span class="party-name">{part.id === me?.id ? t(me.host ? "ptBillYou" : "ptYou") : <Name of={part.name} />}</span>
                        <strong>{money(share.total)}</strong>
                        <IconDown size={16} />
                      </summary>
                      <Goods goods={part.goods} />
                      {share.total !== share.goods && (
                        <dl class="sums">
                          {row(t("ptOff"), share.off, true)}
                          {row(t(order.post ? "postFee" : "fee"), share.fee)}
                          {row(t("ptTax"), share.tax)}
                          {row(t("tipLine"), share.tip)}
                          {row(t("ptBack"), share.back, true)}
                        </dl>
                      )}
                    </details>
                    {me?.host && part.paid !== undefined && (
                      <button type="button" class="party-got" aria-pressed={part.paid} aria-label={t("ptGotFrom", { name: part.name })} disabled={busy !== null} onClick={() => void tick(part)}>
                        {part.paid && <IconCheck size={14} />}
                        {t("ptGot")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <dl class="sums">
              <div class="sums-total">
                <dt>{t(page.estimate ? "totalEstimate" : "total")}</dt>
                <dd>{money(order.total)}</dd>
              </div>
            </dl>
            {eating.length > 1 && <p class="hint">{t("ptSplit")}</p>}
            {page.estimate && <p class="hint">{t("ptAbout")}</p>}
            {me?.host && eating.length > 1 && <CopyButton class="btn btn-primary btn-block" text={bill()} label={t("ptCopy")} />}
          </section>
          <Translated of={[page.shop.name, page.offer.title, ...parts.flatMap((part) => part.goods.map((good) => good.name))]} />
        </>
      )}
      <Toast text={toast} />
    </div>
  );
}

// ---------- picking one's own, and its host's checkout ----------

const NO_QUERY = new URLSearchParams();
/** So many of them by name, at checkout. */
const NAMED = 4;

/** Their name, where this phone isn't in it yet. */
function NameSheet({ onName, onClose }: { onName: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(() => [...calledHere()].slice(0, PARTY_NAME).join(""));
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const done = (event: Event) => {
    event.preventDefault();
    if (name.trim()) return onName(name.trim());
    setWrong(true);
    field.current?.focus();
  };
  return (
    <Sheet title={t("ptName")} onClose={onClose}>
      <form class="stack" onSubmit={done} noValidate>
        <label class="field">
          <span class="hidden-words">{t("ptName")}</span>
          <input ref={field} type="text" name="nickname" maxLength={PARTY_NAME} autocomplete="nickname" enterkeyhint="done" placeholder={t("namePlaceholder")} value={name} aria-invalid={wrong ? "true" : undefined} onInput={(event) => (setName(event.currentTarget.value), setWrong(false))} />
          {wrong ? (
            <span class="problem" role="alert">
              {t("ptNameNeed")}
            </span>
          ) : (
            <span class="hint">{t("ptNameSeen")}</span>
          )}
        </label>
        <button type="submit" class="btn btn-primary btn-block">
          {t("ptPut")}
        </button>
      </form>
    </Sheet>
  );
}

export function PickView({ token }: { token: string }) {
  useLang();
  const { page, trouble, load } = useParty(token, false);
  const [naming, setNaming] = useState<{ done: (name: string | null) => void } | null>(null);
  // (what's picked is this page's from here on, whatever its page says later)
  const start = useRef<Cart | null>(null);
  // (said once: not asked again as it goes in a second time, less what there wasn't enough of)
  const said = useRef<string | null>(null);
  const over = page && page.state !== "open";
  useEffect(() => {
    if (over) back(token, t(page.state === "ordered" ? "ptLate" : "ptOver"));
  }, [over]);
  if (trouble === "none") return <Nowhere title={t("ptNoSuch")} line={t("ptNoSuchLine")} />;
  if (!page || over) return <Waiting trouble={trouble} onAgain={() => void load()} />;
  const mine = page.parts.find((part) => part.id === page.me?.id);
  start.current ??= picked.of(token) ?? (mine ? cartOf(mine) : {});
  const put: NonNullable<Together["put"]>["go"] = async (cart) => {
    const name = mine?.name ?? said.current ?? (await new Promise<string | null>((done) => setNaming({ done })));
    setNaming(null);
    if (!name) return null;
    said.current = name;
    try {
      await putPart(token, name, cart);
      felt();
      back(token);
      return null;
    } catch (e) {
      const { code, detail } = e instanceof ApiFail ? e : { code: "failed", detail: {} as ApiFail["detail"] };
      if (code === "taken" || code === "over") {
        await getParty(token).catch(() => undefined);
        back(token, t(code === "taken" ? "ptLate" : "ptOver"));
        return null;
      }
      if (code === "name") said.current = null;
      const words: Key = code === "perbuyer" ? "ptLimit" : code === "soldout" ? "errSoldout" : code === "crowd" ? "ptCrowd" : code === "closed" ? "ptShut" : code === "name" ? "ptNameNeed" : code === "network" ? "netDown" : code === "limit" ? "limit" : code === "item" || code === "qty" ? "errGone" : "failed";
      return { items: detail.items ?? [], text: t(words) };
    }
  };
  const together: Together = {
    cart: start.current,
    said: (
      <p class="party-into" style={brandStyle(page.shop.color)}>
        <Face page={page} part={page.parts[0]} />
        <strong>{page.me?.host ? t("ptIntoOurs") : t("ptInto", { name: page.parts[0].name })}</strong>
      </p>
    ),
    put: { label: t("ptPut"), go: put, keep: (cart) => picked.keep(token, cart) },
    leave: (word) => back(token, word),
  };
  return (
    <>
      <OfferView offerId={page.offer.id} changeCode={null} query={NO_QUERY} together={together} />
      {naming && <NameSheet onName={naming.done} onClose={() => naming.done(null)} />}
    </>
  );
}

export function PayView({ token }: { token: string }) {
  useLang();
  const { page, trouble, load } = useParty(token, true);
  const key = partyKey(token);
  // (somebody else's to order, ordered already, or nothing in it: its page says what there is to do)
  const away = page && (!page.me?.host || !key || page.state !== "open" || !page.pieces);
  useEffect(() => {
    if (away) back(token);
  }, [away]);
  if (trouble === "none") return <Nowhere title={t("ptNoSuch")} line={t("ptNoSuchLine")} />;
  if (!page || away) return <Waiting trouble={trouble} onAgain={() => void load()} />;
  const cart: Cart = {};
  for (const { goods } of page.parts) for (const { itemId, qty } of goods) cart[itemId] = (cart[itemId] ?? 0) + qty;
  const eating = page.parts.filter((part) => part.goods.length);
  const together: Together = {
    cart,
    said: (
      <p class="hint" translate={false}>
        {t(eating.length > NAMED ? "ptOfMany" : "ptOf", { n: eating.length, names: eating.slice(0, NAMED).map((part) => (part.id === page.me?.id ? t("ptYou") : part.name)).join(t("homeAnd")) })}
      </p>
    ),
    order: { token, key },
    done: () => partyOrdered(token),
    leave: (word) => back(token, word),
  };
  return <OfferView offerId={page.offer.id} changeCode={null} query={NO_QUERY} together={together} />;
}

came("party", { StartView, PartyView, PickView, PayView, getParty });
export { getParty };
