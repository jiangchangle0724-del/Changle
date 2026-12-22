// Round 1: what do you feel like? A page of dishes seen from above (2026-12-21). Tap one: 想吃. Its
// little ✕: 不想. Nothing tapped is 都行, and that's an answer too. Both ways in (by cuisine, by dish;
// Steve, 2026-11-19) are one switch away, and a kind with more inside opens as a sheet. The answers
// are always buttons you can see, never counted taps (Steve, 2026-12-03). The server still only hears
// which menu items each person likes or refuses.
import { ChevronRight, Heart, X } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { CUISINES, type CuisineId, type MoodPick } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { Dish } from "../art/dishes";
import { dishName, t, tx } from "../i18n";
import { moodTap } from "../motion";
import { PATHS, groupState, leafText, setAll, type Group, type Leaf, type PathId, type Picks } from "../paths";
import { send } from "../store";
import { Btn, Dock, Faces, Segmented } from "./common";
import { leads } from "./Lobby";
import { takeLikes } from "../draft";
import { Sheet } from "./Sheet";
import { NextRound, Waiting } from "./Waiting";

export function Mood({ v }: { v: RoomView }) {
  const [picks, setPicks] = useState<Picks>(v.you.mood);
  const [path, setPath] = useState<PathId>("cuisine");
  const [open, setOpen] = useState<Group | null>(null);
  const leave = useRef<(() => void) | null>(null);
  const push = (p: Picks, finished: boolean) => send({ t: "mood", picks: p, done: finished, round: v.round });
  const change = (p: Picks) => {
    setPicks(p);
    push(p, false);
  };
  // Dishes picked on the home page's table, or said in the line: liked already in the first round.
  useEffect(() => {
    if (v.round !== 1 || Object.keys(v.you.mood).length) return;
    const likes = takeLikes().filter((c): c is CuisineId => c in CUISINES);
    if (likes.length) change(setAll({}, likes, "like"));
  }, []);
  const done = v.members.find((m) => m.id === v.you.id)?.done ?? false;
  const chosen = Object.keys(picks).length > 0;

  if (done) {
    const mine = (Object.keys(picks) as CuisineId[]).filter((c) => picks[c] === "like").slice(0, 8);
    return (
      <Waiting
        v={v}
        plates={mine.map((c) => ({ key: c, dish: c, label: dishName(c) }))}
        note={mine.length ? undefined : t("anythingGoes")}
        dock={<>
          <Btn kind="quiet" wide={!leads(v)} onClick={() => push(picks, false)}>{t("changeMind")}</Btn>
          <NextRound v={v} />
        </>}
      />
    );
  }
  return (
    <>
      <section class="ask-row">
        <h2>{t("round1")}</h2>
        <Segmented
          class="path-switch"
          label={t("pathAsk")}
          value={path}
          onChange={setPath}
          options={(["cuisine", "dish"] as const).map((p) => ({ id: p, label: t(p === "cuisine" ? "byCuisine" : "byDish"), data: { "data-path": p } }))}
        />
        <p>{t("round1Hint")}</p>
      </section>
      <div class="moods" key={path}>
        {PATHS[path].map((g) =>
          g.leaves.length === 1 ? <LeafTile key={g.id} l={g.leaves[0]} picks={picks} change={change} /> : <GroupTile key={g.id} g={g} picks={picks} change={change} openIt={() => setOpen(g)} />,
        )}
      </div>
      {open && (
        <Sheet title={tx(open.text)} close={() => setOpen(null)} leave={leave} foot={<Btn kind="primary" wide onClick={() => leave.current?.()}>{t("done")}</Btn>}>
          <div class="moods inside">
            {open.leaves.map((l) => <LeafTile key={l.id} l={l} picks={picks} change={change} />)}
          </div>
        </Sheet>
      )}
      <Dock side={v.members.length > 1 ? <Faces v={v} /> : undefined}>
        <Btn kind="primary" wide class="mood-done" onClick={() => push(picks, true)}>{t(chosen ? "picksDone" : "anything")}</Btn>
      </Dock>
    </>
  );
}

/** A dish with its two answers: the dish itself says 想吃, the ✕ on its corner 不想. The one already chosen takes it back. */
function Tile({ state, art, name, set, data, children }: {
  state: MoodPick | "none" | "some";
  art: Group["art"];
  name: string;
  set: (to: MoodPick | "none") => void;
  data: Record<string, string>;
  /** Its name, as words or as a button that opens it. */
  children: ComponentChildren;
}) {
  const answer = (to: MoodPick, e: MouseEvent) => {
    const next = state === to ? "none" : to;
    moodTap((e.currentTarget as HTMLElement).closest<HTMLElement>(".mood")!, next);
    set(next);
  };
  return (
    <div class={`mood ${state}`} {...data}>
      <button type="button" class="pick like" aria-pressed={state === "like"} aria-label={t("pickYesFor", { name })} onClick={(e) => answer("like", e)}>
        <Dish id={art} />
        <span class="mood-tag" aria-hidden="true"><Heart />{t("pickYes")}</span>
      </button>
      <button type="button" class="pick ban" aria-pressed={state === "ban"} aria-label={t("pickNoFor", { name })} onClick={(e) => answer("ban", e)}>
        <span class="x"><X aria-hidden="true" /></span>
      </button>
      {children}
    </div>
  );
}

function LeafTile({ l, picks, change }: { l: Leaf; picks: Picks; change: (p: Picks) => void }) {
  const name = tx(leafText(l));
  return (
    <Tile state={picks[l.id] ?? "none"} art={l.art ?? l.id} name={name} set={(to) => change(setAll(picks, [l.id], to))} data={{ "data-cuisine": l.id }}>
      <span class="mood-name">{name}</span>
    </Tile>
  );
}

function GroupTile({ g, picks, change, openIt }: { g: Group; picks: Picks; change: (p: Picks) => void; openIt: () => void }) {
  const { state, likes, bans } = groupState(g, picks);
  const name = tx(g.text);
  const status = state === "some" ? t("someYes", { likes, bans }) : "";
  return (
    <Tile state={state} art={g.art} name={name} set={(to) => change(setAll(picks, g.leaves.map((l) => l.id), to))} data={{ "data-group": g.id }}>
      <button type="button" class="mood-name press" aria-label={status ? t("insideStatus", { inside: t("insideOf", { name }), status }) : t("insideOf", { name })} onClick={openIt}>
        <span>{name}<ChevronRight aria-hidden="true" /></span>
        {state === "some" && <small class="num" aria-hidden="true">{likes > 0 && <><Heart />{likes}</>}{bans > 0 && <><X />{bans}</>}</small>}
      </button>
    </Tile>
  );
}
