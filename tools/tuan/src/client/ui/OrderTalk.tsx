// 订单留言 (T144): what a buyer and the shop write to each other on an order, over the order's page (Order.tsx) and over the
// shop's lists (MyOrders.tsx, MyOffer.tsx): the messages, what's said most ready to send in a tap, and a field for the
// rest. A ready line is read by each in their own language; words somebody typed stay as they wrote them. While it's open
// it looks again every few seconds. The rules are src/engine/talk.ts's.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { TalkPage } from "../../api";
import { READY, readyFor, readyWords, TALK_WORDS, type ReadyLine, type Said, type TalkNote, type TalkSide } from "../../engine/talk";
import type { Order } from "../../engine/types";
import { ChatBox, ChatList, type ChatNote } from "./Chat";
import { Sheet, useLang } from "./common";
import { t } from "../i18n";

export type TalkSent = { ready: ReadyLine } | { words: string };

/** How often it looks for an answer while it's open and in sight. */
const LOOK_MS = 6_000;

/**
 * `side`: which of the two is reading; `name`: the other; `open`, `was`: whether they may still write, and the last message,
 * as the page under it has them (it opens on those); `get` and `put` ask the server (or, in an example shop's back office,
 * only pretend to); `onPage`: what's written now, for the page under it; `foot`: said under the field.
 */
export function OrderTalk({ side, name, order, open, was, get, put, onPage, onClose, foot }: {
  side: TalkSide;
  name: string;
  order: Pick<Order, "status" | "how" | "pickedAt" | "paidAt">;
  open: boolean;
  was: Said | null;
  get: () => Promise<TalkPage>;
  put: (note: TalkSent) => Promise<TalkPage>;
  onPage: (page: TalkPage) => void;
  onClose: () => void;
  foot?: (page: TalkPage) => ComponentChildren;
}) {
  const lang = useLang();
  const [page, setPage] = useState<TalkPage | null>(null);
  const [lost, setLost] = useState(false);
  const [going, setGoing] = useState<Said | null>(null);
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
    setGoing({ byShop: side === "shop", ready: "ready" in note ? note.ready : null, words: "words" in note ? note.words : "", at: Date.now() });
    try {
      take(await put(note));
    } finally {
      nth.current++;
      setGoing(null);
    }
  }
  const said = (note: Said) => (note.ready ? readyWords(note.ready, lang) : note.words);
  const notes: ChatNote[] = [
    ...(page?.notes ?? (was ? [{ id: "last", ...was }] : [])).map((note: TalkNote) => (note.hid ? { id: note.id, byShop: note.byShop, at: note.at, words: t("otHid"), aside: true } : { id: note.id, byShop: note.byShop, at: note.at, words: said(note) })),
    ...(going ? [{ id: "going", byShop: going.byShop, at: going.at, words: said(going), going: true }] : []),
  ];
  // (the newest in sight, as it comes)
  useLayoutEffect(() => {
    const body = end.current?.closest(".sheet-body");
    if (body) body.scrollTop = body.scrollHeight;
  }, [notes.length, !!page]);
  const lines = readyFor(side, order, page ? (page.notes.at(-1) ?? null) : was).map((key) => ({ key, words: READY[key][lang] }));
  return (
    <Sheet
      title={t(side === "buyer" ? "otBuyer" : "otShop", side === "buyer" ? { shop: name } : { name })}
      onClose={onClose}
      footer={
        (page?.open ?? open) ? (
          <>
            <ChatBox most={TALK_WORDS} send={({ words }) => send({ words })} lines={lines} onLine={(key) => send({ ready: key as ReadyLine })} />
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
        <ChatList notes={notes} mine={side} theirs={name} empty={t(side === "buyer" ? "otNone" : "otNoneShop", { shop: name })} seen={!!page?.seen && !going} had={had.current} />
      </div>
    </Sheet>
  );
}

/** (示例店的商家后台) What's written there is only written down on this page: as the server would have it. */
export const pretended = (was: TalkPage | null, note: TalkSent): TalkPage => {
  const now = Date.now();
  return { open: true, seen: false, now, notes: [...(was?.notes ?? []), { id: `here${now}`, byShop: true, ready: "ready" in note ? note.ready : null, words: "words" in note ? note.words : "", at: now }] };
};
