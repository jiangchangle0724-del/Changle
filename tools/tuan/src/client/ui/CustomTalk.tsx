// What both sides of something made to order see (定制, T83): how far it's got, what was asked for, its pictures,
// and what they write to each other on it, pictures too (Chat.tsx).
// Only the two of them see any of it, so its pictures come through PrivatePicture.tsx.
import "../i18n-custom";
import type { VNode } from "preact";
import type { Made } from "../../api";
import { CUSTOM_NOTE_PHOTOS, CUSTOM_NOTE_WORDS, type CustomNote, type CustomRequest, type CustomStatus } from "../../engine/custom";
import { LISTED } from "../../engine/words";
import { photoUrl } from "../api";
import { listSaid, t, type Key } from "../i18n";
import { ChatBox, ChatList } from "./Chat";
import { IconCheck, Lines } from "./common";
import { PhotoRow } from "./Reviews";

const STEPS: Key[] = ["ctStep1", "ctStep2", "ctStep3", "ctStep4", "ctStep5"];
const DONE: Record<CustomStatus, number> = { new: 0, quoted: 1, agreed: 2, making: 2, ready: 4, done: 5, declined: 0, cancelled: 0 };
/** 报价 → 说定 → 制作 → 做好 → 拿到: what's done, and what's next, as an order's steps are drawn. */
export function MadeTrack({ status }: { status: CustomStatus }) {
  if (status === "declined" || status === "cancelled") return null;
  const done = DONE[status];
  return (
    <ol class="track" aria-hidden="true">
      {STEPS.map((word, at) => (
        <li key={word} class={at < done ? "track-step track-done" : at === done ? "track-step track-next" : "track-step"}>
          <span class="track-dot">{at < done && <IconCheck />}</span>
          {t(word)}
        </li>
      ))}
    </ol>
  );
}

/** What they asked for: each question with what they said, their own words, the shop's pictures they liked, and the ones they sent. */
export function Wanted({ one, image, name }: { one: Pick<CustomRequest, "answers" | "words" | "photos" | "like">; image: (id: string, small: boolean, alt: string) => VNode; name: string }) {
  return (
    <>
      <PhotoRow photos={one.photos} name={name} image={image} />
      {one.words && <Lines class="made-words" text={one.words} />}
      {one.answers.length > 0 && (
        <dl class="made-answers">
          {one.answers.map((answer) => (
            <div key={answer.name}>
              <dt>{answer.name}</dt>
              {/* (the shop's own choices are read in the reader's language; what they wrote stays as it is) */}
              <dd translate={answer.own ? false : undefined}>{answer.own || !answer.value.includes(LISTED) ? answer.value : listSaid(answer.value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {one.like.length > 0 && (
        <div class="made-likes">
          <span class="field-label">{t("ctLikes")}</span>
          <PhotoRow photos={one.like} name={t("ctLikes")} image={(id, small, alt) => <img class={small ? undefined : "look-photo"} src={photoUrl(id, small ? true : "m")} alt={alt} />} />
        </div>
      )}
    </>
  );
}

/** The messages on it, the newest last, and the field to write one. `mine`: which of the two is reading; `theirs`: what to call the other. */
export function Talk({ code, notes, mine, theirs, empty, image, send, sendPhoto }: {
  code: string;
  notes: readonly CustomNote[];
  mine: "shop" | "buyer";
  theirs: string;
  empty: string;
  image: (id: string, small: boolean, alt: string) => VNode;
  send: (note: { words: string; photos: string[] }) => Promise<void>;
  sendPhoto: (large: Blob, small: Blob) => Promise<Made>;
}) {
  return (
    <>
      <ChatList notes={notes} mine={mine} theirs={theirs} empty={empty} image={image} />
      <ChatBox of={`${mine}.${code}`} most={CUSTOM_NOTE_WORDS} send={send} photos={{ most: CUSTOM_NOTE_PHOTOS, send: sendPhoto }} />
    </>
  );
}
