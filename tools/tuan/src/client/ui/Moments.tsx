// 发朋友圈 (T181): a post for WeChat's Moments, made here: its pictures, laid out as Moments will, and the words with them. A
// micro shop sells there more than anywhere, and nine pictures by hand, with their prices and a code, are an evening's work.
// Which pictures there are: src/engine/moments.ts; how they look: squares.ts. All drawn on this phone. A script of its own,
// fetched when it's asked for (MyOffer.tsx, MyShopTab.tsx).
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import type { Color } from "../../engine/look";
import { type Cell, cellsOf, MOMENTS_GOODS, postText } from "../../engine/moments";
import { photoUrl } from "../api";
import { inWeChat, t } from "../i18n";
import "../i18n-moments";
import { saveFile } from "../save";
import { brandStyle, CopyButton, Sheet, useLang } from "./common";
import { type Drawn, drawnOf, sendsPictures } from "./drawing";
import type { FlyerItem, FlyerParts } from "./flyer";
import { drawSquare, type Square } from "./squares";
import { signOf } from "./standin";

export interface Posted {
  /** what a picture of it says (flyers.ts) */
  parts: FlyerParts;
  /** whose it is, where its name doesn't say */
  by: string;
  /** "截单 12月27日 周日 20:00", "随时都能订" */
  when: string;
  link: string;
  color: Color;
  /** what's had there is a time (在线预约), not goods */
  books?: boolean;
  /** the shop's own photos, after its goods' */
  photos?: readonly string[];
}

/** `get`: what it's of; a shop's is asked for as the sheet opens. */
export function MomentsSheet({ get, onClose }: { get: () => Promise<Posted> | Posted; onClose: () => void }) {
  useLang();
  const [post, setPost] = useState<Posted | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    void (async () => get())().then(
      (one) => !gone && setPost(one),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, []);
  if (post?.parts.items.length) return <Post post={post} onClose={onClose} />;
  if (post)
    return (
      <Sheet
        title={t("moTitle")}
        onClose={onClose}
        footer={
          <a class="btn btn-primary btn-block" href={`${BASE}/my/goods`}>
            {t("moNoneGo")}
          </a>
        }
      >
        <p>{t("moNone")}</p>
      </Sheet>
    );
  return (
    <Sheet title={t("moTitle")} onClose={onClose}>
      {failed ? (
        <p class="problem" role="alert">
          {t("posterFailed")}
        </p>
      ) : (
        <p class="loading">{t("posterBusy")}</p>
      )}
    </Sheet>
  );
}

const priced = ({ name, price, sign = signOf(name) }: FlyerItem) => ({ sign: /\p{Extended_Pictographic}/u.test(sign) ? sign : "", name, price });

function Post({ post: { parts, by, when, link, color, books = false, photos = [] }, onClose }: { post: Posted; onClose: () => void }) {
  // the ones with a photo first: they're what's looked at
  const goods = useMemo(() => [...parts.items].sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null)), []);
  const [chosen, choose] = useState<readonly FlyerItem[]>(() => goods.slice(0, MOMENTS_GOODS));
  const cells = useMemo(() => cellsOf(chosen.length, [...new Set([...chosen.flatMap((one) => one.photos ?? []), ...photos])]), [chosen]);
  const facts = [when, ...parts.facts].filter(Boolean);
  const squareOf = (cell: Cell): Square => {
    if (cell.kind === "good") return { kind: "good", item: chosen[cell.at] };
    if (cell.kind === "photo") return cell;
    if (cell.kind === "list") return { kind: "list", items: chosen, rest: goods.length - chosen.length };
    if (cell.kind === "how") return { kind: "how", facts: [["⏰", when], ["📍", parts.facts[0] ?? ""]], books };
    return { kind: "code", line: facts[0] ?? "", books };
  };
  const keyOf = (cell: Cell): string =>
    cell.kind === "good" ? `good ${goods.indexOf(chosen[cell.at])}` : cell.kind === "photo" ? cell.id : cell.kind === "list" ? `list ${chosen.map((one) => goods.indexOf(one)).join()}` : cell.kind;
  const calledOf = (cell: Cell): string => (cell.kind === "good" ? chosen[cell.at].name : t(({ photo: "moPhoto", list: "moPrices", how: books ? "moHowBook" : "moHow", code: "moCode" } as const)[cell.kind]));

  // One after another, in order, each kept: another good chosen, and only what's new is drawn. (One that won't come leaves its place empty.)
  const drawn = useRef(new Map<string, Drawn | null>());
  const [, again] = useState(0);
  const keys = cells.map(keyOf);
  useEffect(() => {
    let gone = false;
    void (async () => {
      for (const cell of cells) {
        const key = keyOf(cell);
        if (drawn.current.has(key)) continue;
        let made: Drawn | null = null;
        try {
          made = await drawnOf(await drawSquare(parts, squareOf(cell)), calledOf(cell));
        } catch (e) {
          console.error("tuan moments", e);
        }
        if (gone) return;
        drawn.current.set(key, made);
        again((n) => n + 1);
      }
    })();
    return () => {
      gone = true;
    };
  }, [cells]);
  const pictures = keys.map((key) => drawn.current.get(key));
  const left = pictures.findIndex((one) => one === undefined);
  const made = pictures.filter((one) => one != null);
  // (numbered: a phone's album and a folder keep them in this order)
  const files = left < 0 ? made.map((one, n) => new File([one.file], `${n + 1} ${one.name}`, { type: one.file.type })) : [];

  const words = postText({ title: parts.name, by, goods: chosen.map(priced), all: goods.length, facts, link }, (n) => t("xhsMore", { n }), t(books ? "moToBook" : "moScan"));
  const [typed, type] = useState<string | null>(null);
  const chat = inWeChat();
  const full = chosen.length >= MOMENTS_GOODS;
  return (
    <Sheet
      title={t("moTitle")}
      onClose={onClose}
      footer={
        <div class="row">
          <div class="grow">
            <CopyButton class={chat ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"} text={typed ?? words} label={t("moCopy")} />
          </div>
          {!chat && (
            <button
              type="button"
              class="btn btn-primary grow"
              disabled={!files.length}
              onClick={() => {
                if (sendsPictures()) void navigator.share({ files }).catch(() => undefined);
                // (a computer keeps them one by one: all in one breath, and it takes only the first)
                else files.forEach((file, n) => setTimeout(() => void saveFile(file.name, file), n * 250));
              }}
            >
              {t(sendsPictures() ? "moSend" : "moSave", { n: cells.length })}
            </button>
          )}
        </div>
      }
    >
      <div class="stack">
        <ol class="nine" data-n={cells.length} aria-label={t("moGrid")} style={brandStyle(color)}>
          {cells.map((cell, n) => {
            const one = pictures[n];
            return <li key={keys[n]}>{one && <img src={one.url} alt={t("moOf", { n: n + 1, name: calledOf(cell) })} width={one.width} height={one.height} />}</li>;
          })}
        </ol>
        <p class="hint center" role="status">
          {left < 0 ? t(chat ? "moHold" : "moNext") : t("moBusy", { n: left + 1, of: cells.length })}
        </p>
        {goods.length > 1 && (
          <div class="field">
            <h3 class="field-label" id="mo-pick">
              {t("moPick", { n: MOMENTS_GOODS })}
            </h3>
            <div class="pick-goods" role="group" aria-labelledby="mo-pick">
              {goods.map((good, at) => {
                const on = chosen.includes(good);
                return (
                  <button type="button" key={at} class="pick-good" aria-pressed={on} disabled={on ? chosen.length === 1 : full} onClick={() => choose(on ? chosen.filter((one) => one !== good) : goods.filter((one) => one === good || chosen.includes(one)))}>
                    <span class="pick-pic" aria-hidden="true">
                      {good.photo ? <img src={photoUrl(good.photo, true)} alt="" loading="lazy" decoding="async" /> : (good.sign ?? signOf(good.name))}
                    </span>
                    <span class="pick-name">{good.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <label class="field">
          <span class="field-label">{t("moText")}</span>
          <textarea class="xhs-body" rows={8} value={typed ?? words} onInput={(event) => type(event.currentTarget.value)} />
        </label>
      </div>
    </Sheet>
  );
}
