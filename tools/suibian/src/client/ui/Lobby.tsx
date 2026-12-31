// The table before it starts (2026-12-21): the invite in its middle, so friends can scan it the moment
// it opens, everyone's face around it, and one question for whoever just sat down: 有不能吃的吗？ For
// most people that's one tap. (The diet card used to be a page and a half in front of the QR code.)
import { Copy, Salad, Send, TriangleAlert, UserPlus } from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { NO_LIMITS, type Limits, type OccasionId, type RangeId } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { Mascot } from "../art/mascot";
import { copyText } from "../copy";
import { t, type Key } from "../i18n";
import { api } from "../net";
import { prefs } from "../prefs";
import { send, toast, useApp } from "../store";
import type { Ticket } from "../ticket";
import { track } from "../track";
import { Btn, Dock, Qr, atTable } from "./common";
import { dietWords } from "./DietCard";
import { RangePicker } from "./RangePicker";
import { Seats } from "./Seats";
import { Sheet } from "./Sheet";
import { Susan } from "./Susan";
import type { Mine } from "./Table";
import { Wish, Wishes } from "./Wishes";

/** changle.ca/eat/r/1234, and which way it went out (counted without saying who: track.ts). */
export const joinUrl = (code: string, from: "qr" | "friend") => `${location.origin}${BASE}/r/${code}?from=${from}`;

/**
 * What places for each occasion usually cost a person at least: a diet card budget below it would
 * leave most of them off the list, so the lobby says so (to that person only; budgets are private).
 */
const OCCASION_BUDGET: Partial<Record<OccasionId, number>> = { business: 60, date: 35, birthday: 35 };

function lowBudget(v: RoomView): boolean {
  const floor = OCCASION_BUDGET[v.occasion];
  const b = v.you.limits?.budget ?? 0;
  return !!floor && b > 0 && b < floor;
}

/** Whoever leads the table: the host, or anyone once the host's phone is gone. */
export const leads = (v: RoomView) => v.you.host || !v.members.find((m) => m.host)?.online;

/** My answer about food: to the table, and kept with my account when I'm signed in. */
export function useDiet() {
  const { me } = useApp();
  return (l: Limits) => {
    send({ t: "limits", limits: l });
    if (me?.user) void api("/api/me/card", { method: "PUT", body: JSON.stringify(l) });
  };
}

/** `ticket`: the one in 约时间 this table is on, whose people come in from there. */
export function Lobby({ v, ask, ticket }: { v: RoomView; ask: (what: Mine) => void; ticket: Ticket | null }) {
  const [inviting, setInviting] = useState(false);
  const lead = leads(v);
  const others = atTable(v).length - 1;
  const answered = !!v.you.limits;

  if (v.error) return <NoLuck v={v} ask={ask} />;
  return (
    <>
      <section class="stage lobby-stage">
        <Susan
          plates={[]}
          label={t("people")}
          hub={
            <button type="button" class="invite press" aria-label={t("inviteBig", { code: v.code })} onClick={() => setInviting(true)}>
              <Qr text={joinUrl(v.code, "qr")} />
              <span class="code num">{v.code}</span>
            </button>
          }
        >
          <Seats v={v} tick={(m) => m.ready} face={others ? "yum" : "hi"} onMe={() => ask("name")} onEmpty={() => setInviting(true)} />
        </Susan>
      </section>

      {!answered ? <Question named={!!v.you.name} /> : (
        <section class="ask center">
          <h2>{others ? t("seated", { n: others + 1 }) : t(v.occasion === "solo" ? "soloReady" : "callFriends")}</h2>
          <p>{lead ? (!others && ticket?.title ? t("ticketHint", { title: ticket.title }) : t(others ? "seatedHint" : v.occasion === "solo" ? "soloHint" : "callHint")) : t("waitHost")}</p>
        </section>
      )}
      {answered && <Wishes
        at={v.at}
        range={v.range}
        area={v.area}
        occasion={v.occasion}
        setAt={lead ? (at) => send({ t: "when", at }) : undefined}
        setRange={lead ? (range: RangeId) => send({ t: "again", range }) : undefined}
        setOccasion={lead ? (occasion) => send({ t: "occasion", occasion }) : undefined}
      >
        <Wish icon={Salad} say="diet" ask={t("editCard")} label={dietWords(v.you.limits)} onClick={() => ask("diet")} />
      </Wishes>}
      {lowBudget(v) && (
        <div class="budget-low warn">
          <TriangleAlert aria-hidden="true" />
          <span>{t("budgetLow", { n: v.you.limits!.budget, occasion: t(`occFor_${v.occasion}` as Key) })}{" "}
            <button type="button" class="btn link-btn change-budget press" onClick={() => ask("diet")}>{t("budgetChange")}</button></span>
        </div>
      )}

      {!answered ? <DietDock more={() => ask("diet")} /> : (
        <Dock>
          {!lead ? <Btn kind="primary" wide onClick={() => setInviting(true)}><UserPlus aria-hidden="true" />{t("inviteGo")}</Btn>
            : others || v.occasion === "solo" ? (
              <>
                <button type="button" class="round big press" aria-label={t("inviteGo")} onClick={() => setInviting(true)}><UserPlus aria-hidden="true" /></button>
                <Btn kind="primary" wide onClick={() => send({ t: "start" })}>{t("start")}</Btn>
              </>
            ) : (
              <>
                <Btn kind="quiet" onClick={() => send({ t: "start" })}>{t("start")}</Btn>
                <Btn kind="primary" wide onClick={() => setInviting(true)}><UserPlus aria-hidden="true" />{t("inviteGo")}</Btn>
              </>
            )}
        </Dock>
      )}

      {inviting && <InviteSheet code={v.code} close={() => setInviting(false)} />}
    </>
  );
}

/** Someone who sits down once it has started: the same table and the same question, then straight in. */
export function Late({ v, ask }: { v: RoomView; ask: (what: Mine) => void }) {
  return (
    <>
      <section class="stage lobby-stage">
        <Susan plates={[]} label={t("people")} hub={<p class="hub-note">{t("startedAlready")}</p>}>
          <Seats v={v} tick={(m) => m.ready} />
        </Susan>
      </section>
      <Question named={!!v.you.name} late />
      <DietDock more={() => ask("diet")} />
    </>
  );
}

/** The one question for whoever just sat down; their name too, if the phone doesn't know it. */
function Question({ named, late }: { named: boolean; late?: boolean }) {
  const [name, setName] = useState(prefs.name);
  /** Only what was typed here counts: the account's own name may come in meanwhile. */
  const typed = useRef(false);
  const say = () => {
    const n = name.trim();
    if (!typed.current || n === prefs.name) return;
    prefs.name = n;
    send({ t: "name", name: n });
  };
  // Answered with the keyboard still up: the box goes before it says it lost the focus.
  const latest = useRef(say);
  latest.current = say;
  useEffect(() => () => latest.current(), []);
  return (
    <section class="ask center">
      <h2>{t("askDiet")}</h2>
      <p>{t(late ? "dietLate" : "dietPrivateShort")}</p>
      {!named && (
        <input
          class="name-input"
          value={name}
          maxLength={16}
          autocomplete="nickname"
          enterKeyHint="done"
          placeholder={t("nameOptional")}
          aria-label={t("yourName")}
          onInput={(e) => {
            typed.current = true;
            setName((e.target as HTMLInputElement).value);
          }}
          onBlur={say}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      )}
    </section>
  );
}

/** Its two answers, under the thumb: 都能吃 is done; 有忌口 opens the card. */
function DietDock({ more }: { more: () => void }) {
  const answer = useDiet();
  return (
    <Dock>
      <Btn kind="quiet" class="diet-some" onClick={more}>{t("dietSome")}</Btn>
      <Btn kind="primary" wide class="diet-none" onClick={() => answer(NO_LIMITS)}>{t("dietNone")}</Btn>
    </Dock>
  );
}

export function NameSheet({ now, close }: { now: string; close: () => void }) {
  const [name, setName] = useState(now || prefs.name);
  const input = useRef<HTMLInputElement>(null);
  const leave = useRef<(() => void) | null>(null);
  useEffect(() => input.current?.focus(), []);
  const save = () => {
    prefs.name = name.trim();
    send({ t: "name", name: name.trim() });
    leave.current?.();
  };
  return (
    <Sheet title={t("yourName")} close={close} leave={leave}>
      <form class="name-form" onSubmit={(e) => (e.preventDefault(), save())}>
        <input ref={input} value={name} maxLength={16} autocomplete="nickname" enterKeyHint="done" placeholder={t("nameOptional")} aria-label={t("yourName")} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <Btn kind="primary" wide onClick={save}>{t("done")}</Btn>
      </form>
    </Sheet>
  );
}

/** The invite, big enough to scan across a table, and to send. */
export function InviteSheet({ code, close }: { code: string; close: () => void }) {
  const url = joinUrl(code, "friend");
  const copy = async () => {
    const ok = await copyText(url);
    toast(t(ok ? "linkCopied" : "copyFailed"));
    if (ok) track("share", "invite");
  };
  const share = async () => {
    try {
      // (an iPhone gets the link alone: with words beside it, Copy in its share sheet takes the words and leaves the link behind)
      const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      await navigator.share({ title: t("docTable", { code }), ...(!iphone && { text: t("inviteText") }), url });
      track("share", "invite");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") await copy();
    }
  };
  return (
    <Sheet title={t("inviteGo")} close={close}>
      <div class="invite-big">
        <Qr text={joinUrl(code, "qr")} />
        <p class="code num">{code}</p>
        <p class="muted small">{t("scan", { host: location.host + BASE })}</p>
      </div>
      <div class="two">
        <Btn kind={"share" in navigator ? undefined : "primary"} wide onClick={() => void copy()}><Copy aria-hidden="true" />{t("copyLink")}</Btn>
        {"share" in navigator && <Btn kind="primary" wide onClick={() => void share()}><Send aria-hidden="true" />{t("sendLink")}</Btn>}
      </div>
    </Sheet>
  );
}

/** The search came back with nothing: what happened, and a wider look. */
function NoLuck({ v, ask }: { v: RoomView; ask: (what: Mine) => void }) {
  const [range, setRange] = useState<RangeId>(v.range);
  const lead = leads(v);
  const again = lead && v.error !== "searchLimit";
  return (
    <>
      <section class="ask center no-luck" role="alert">
        <Mascot face="oops" />
        <h2>{t(v.error!)}</h2>
        <p>{lead ? again && t(v.error === "nothingFits" ? "noLuckBudget" : "noLuckHint") : t("waitHost")}</p>
      </section>
      {again && (
        <>
          <RangePicker value={range} onChange={setRange} area={v.area} />
          <Wishes at={v.at} occasion={v.occasion} setAt={(at) => send({ t: "when", at })} setOccasion={(occasion) => send({ t: "occasion", occasion })}>
            <Wish icon={Salad} say="diet" ask={t("editCard")} label={dietWords(v.you.limits)} onClick={() => ask("diet")} />
          </Wishes>
          <Dock><Btn kind="primary" wide class="again" onClick={() => send({ t: "again", range })}>{t("wider")}</Btn></Dock>
        </>
      )}
    </>
  );
}
