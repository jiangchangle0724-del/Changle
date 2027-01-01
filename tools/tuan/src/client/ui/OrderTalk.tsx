// 订单留言 (T144): what a buyer and the shop write to each other on an order, over the order's page (Order.tsx) and over the
// shop's lists (MyOrders.tsx, MyOffer.tsx): the messages, what's said most ready to send in a tap, and a field for the
// rest. A ready line is read by each in their own language; words somebody typed stay as they wrote them. While it's open
// it looks again every few seconds. The rules are src/engine/talk.ts's.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { TalkPage } from "../../api";
import { BASE } from "../../base";
import { READY, readyFor, readyWords, TALK_PICTURES, TALK_WORDS, type ReadyLine, type Said, type TalkNote, type TalkSide } from "../../engine/talk";
import type { Order } from "../../engine/types";
import { sendCopies, session, tailWords, type TalkSent } from "../api";
import { ChatBox, ChatList, type ChatNote } from "./Chat";
import { Sheet, useLang } from "./common";
import { t } from "../i18n";
import { nowish } from "../now";
import { drewSmall, PrivatePicture } from "./PrivatePicture";

/** How often it looks for an answer while it's open and in sight. */
const LOOK_MS = 6_000;
const COMING = "coming";

/**
 * `side`: which of the two is reading; `name`: the other; `open`, `was`: whether they may still write, and the last message,
 * as the page under it has them (it opens on those); `get` and `put` ask the server (or, in an example shop's back office,
 * only pretend to); `onPage`: what's written now, for the page under it; `foot`: said under the field. `pictures` (T162):
 * they may send some, the buyer with their order's last four (`tail`), `first` of them picked already.
 */
export function OrderTalk({ side, name, order, open, was, get, put, onPage, onClose, foot, pictures }: {
  side: TalkSide;
  name: string;
  order: Pick<Order, "code" | "status" | "how" | "pickedAt" | "paidAt">;
  open: boolean;
  was: Said | null;
  get: () => Promise<TalkPage>;
  put: (note: TalkSent) => Promise<TalkPage>;
  onPage: (page: TalkPage) => void;
  onClose: () => void;
  foot?: (page: TalkPage) => ComponentChildren;
  pictures?: { tail?: string; first?: readonly File[] };
}) {
  const lang = useLang();
  const [page, setPage] = useState<TalkPage | null>(null);
  const [lost, setLost] = useState(false);
  const [going, setGoing] = useState<Omit<TalkNote, "id"> | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const had = useRef(Infinity);
  // (an answer that was asked for before something was sent says less than what's there)
  const nth = useRef(0);
  const take = (got: TalkPage) => {
    if (had.current === Infinity) had.current = got.notes.length;
    setPage(got);
    setLost(false);
    onPage(got);
  };
  const look = async () => {
    const mine = nth.current;
    try {
      const got = await get();
      if (mine === nth.current) take(got);
    } catch {
      // (quietly, once it's been read: the next look has it)
      setLost(true);
    }
  };
  const again = useRef(look);
  again.current = look;
  useEffect(() => {
    void again.current();
    const later = () => void (document.hidden || again.current());
    const timer = setInterval(later, LOOK_MS);
    document.addEventListener("visibilitychange", later);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", later);
    };
  }, []);
  async function send(note: TalkSent) {
    nth.current++;
    setGoing({ byShop: side === "shop", ready: null, words: "", ...note, at: nowish() });
    try {
      take(await put(note));
    } finally {
      nth.current++;
      setGoing(null);
    }
  }
  const said = (note: Pick<Said, "ready" | "words">) => (note.ready ? readyWords(note.ready, lang) : note.words);
  const notes: ChatNote[] = [
    // (its pictures are known once it's read: till then, as many squares)
    ...(page?.notes ?? (was ? [{ ...was, id: "last", photos: Array.from({ length: was.pics ?? 0 }, (_, n) => COMING + n) }] : [])).map((note: TalkNote) => (note.hid ? { id: note.id, byShop: note.byShop, at: note.at, words: t("otHid"), aside: true } : { id: note.id, byShop: note.byShop, at: note.at, words: said(note), photos: note.photos })),
    ...(going ? [{ id: "going", byShop: going.byShop, at: going.at, words: said(going), photos: going.photos, going: true }] : []),
  ];
  // (only the two of them see its pictures: each asks for them as it asks for the rest)
  const at = `/orders/${order.code}/pictures`;
  async function keep(large: Blob, small: Blob, look: string) {
    const made = await sendCopies(`${BASE}/api${side === "shop" ? "/my" : ""}${at}`, pictures?.tail ? tailWords(pictures.tail) : { authorization: `Bearer ${session()}` }, large, small);
    drewSmall(`${at}/${made.id}`, look);
    return made;
  }
  // (the newest in sight, as it comes)
  useLayoutEffect(() => {
    const body = end.current?.closest(".sheet-body");
    if (body) body.scrollTop = body.scrollHeight;
  }, [notes.length, !!page]);
  // (…and as there's less room for it: the keyboard, a picture by the field)
  useEffect(() => {
    const body = end.current?.closest(".sheet-body");
    if (!body) return;
    const room = new ResizeObserver(() => (body.scrollTop = body.scrollHeight));
    room.observe(body);
    return () => room.disconnect();
  }, []);
  const lines = readyFor(side, order, page ? (page.notes.at(-1) ?? null) : was).map((key) => ({ key, words: READY[key][lang] }));
  return (
    <Sheet
      title={t(side === "buyer" ? "otBuyer" : "otShop", side === "buyer" ? { shop: name } : { name })}
      onClose={onClose}
      footer={
        (page?.open ?? open) ? (
          <>
            <ChatBox of={`${side}.${order.code}`} most={TALK_WORDS} send={send} photos={pictures && { most: TALK_PICTURES, first: pictures.first, send: keep }} lines={lines} onLine={(key) => send({ ready: key as ReadyLine })} />
            {page && foot?.(page)}
          </>
        ) : (
          <p class="hint">{t("otOver")}</p>
        )
      }
    >
      <div class="talk-room" ref={end}>
        {!page && lost && (
          <button type="button" class="link-btn center" onClick={() => void look()}>
            {t("otLost")}
          </button>
        )}
        <ChatList notes={notes} mine={side} theirs={name} empty={t(side === "buyer" ? "otNone" : "otNoneShop", { shop: name })} image={(id, small, alt) => (id.startsWith(COMING) ? <span class="photo-coming" /> : <PrivatePicture path={`${at}/${id}`} tail={pictures?.tail} small={small} alt={alt} />)} seen={!!page?.seen && !going} had={had.current} />
      </div>
    </Sheet>
  );
}

/** (示例店的商家后台) What's written there is only written down on this page: as the server would have it. */
export const pretended = (was: TalkPage | null, note: TalkSent): TalkPage => {
  const now = nowish();
  return { open: true, seen: false, now, notes: [...(was?.notes ?? []), { id: `here${now}`, byShop: true, ready: "ready" in note ? note.ready : null, words: "words" in note ? note.words : "", at: now }] };
};
