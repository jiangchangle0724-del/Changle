// 帮我挑: too much to choose from, so 骰子团子, who is a die, rolls for one. It lands only on what suits
// whom it's for, likelier on what's worth going to, and never twice on the same.
import { esc } from "../labels";
import type { Card, View, World } from "../view/days";
import { dayOf, type Ev } from "../view/ev";
import { candidates, MOODS, type Mood } from "../view/find";
import { pick2, ticket, toy } from "../view/parts";
import { ART } from "../view/sky";
import type { Saved } from "./saved";
import { Sheet } from "./sheet";
import { still, tick } from "./spring";

interface Tools {
  close: string;
  saved: Saved;
  open: (slug: string, day: string, from: HTMLElement | null) => void;
  say: (words: string) => void;
}

const KEY = "changle.go.mood.v1";
/** Frames of the die turning over; the one after them is 团子 glad. */
const TURNS = 12;

export function openRoll(pool: { e: Ev; day: string }[], w: World, v: View, o: Tools) {
  const t = pick2(w.lang);
  let mood: Mood = "any";
  try {
    const kept = localStorage.getItem(KEY) as Mood | null;
    if (MOODS.some((m) => m.key === kept)) mood = kept!;
  } catch {
    // no storage: 都行
  }
  const when = v.weekend ? t("这个周末", "this weekend") : v.day === w.today ? t("今天", "today") : t("这天", "that day");
  const s = Sheet.open({
    id: "s-roll",
    close: o.close,
    html:
      `<div class="roll"><h2>${esc(t(`${when}去哪？我来摇一个`, `Can't pick for ${when}? I'll roll`))}</h2><div class="moods" role="group" aria-label="${t("跟谁去", "Who with")}">${MOODS.map((m) => `<button type="button" class="mood" data-mood="${m.key}" aria-pressed="${m.key === mood}">${toy(m.toy)}<span>${m.name[w.lang === "zh" ? 0 : 1]}</span></button>`).join("")}</div>` +
      `<div class="ring"><div class="die-shade"></div><div class="die" style="background-image:url(${ART}/mascot/roll.webp)"></div></div><div class="won" hidden aria-live="polite"></div><button type="button" class="btn main" data-roll>${t("摇一个", "Roll")}</button></div>`,
  });
  const die = s.el.querySelector<HTMLElement>(".die")!;
  const shade = s.el.querySelector<HTMLElement>(".die-shade")!;
  const won = s.el.querySelector<HTMLElement>(".won")!;
  const box = s.el.querySelector<HTMLElement>(".roll")!;
  const ring = s.el.querySelector<HTMLElement>(".ring")!;
  const btn = s.el.querySelector<HTMLButtonElement>("[data-roll]")!;
  const frame = (i: number) => (die.style.backgroundPosition = `${(i / TURNS) * 100}% 0`);
  frame(0);
  if (!still()) die.animate({ translate: ["0 -150px", "0 0"], scale: ["1 1", "1.08 .9", "1 1"] }, { duration: 460, easing: "cubic-bezier(.3,0,.5,1)" });
  const seen = new Set<string>();
  let rolling = false;

  const choose = (): { e: Ev; day: string } | null => {
    const byEv = new Map(pool.map((p) => [p.e, p.day]));
    let list = candidates([...byEv.keys()], mood, w.me).filter((c) => !seen.has(c.e.s));
    if (!list.length && seen.size) {
      seen.clear();
      list = candidates([...byEv.keys()], mood, w.me);
    }
    let at = Math.random() * list.reduce((n, c) => n + c.w, 0);
    for (const c of list) if ((at -= c.w) <= 0) return { e: c.e, day: byEv.get(c.e)! };
    return list[0] ? { e: list[0].e, day: byEv.get(list[0].e)! } : null;
  };

  const land = (hit: { e: Ev; day: string } | null) => {
    rolling = false;
    btn.disabled = false;
    if (!hit) {
      won.hidden = false;
      won.innerHTML = `<p>${t("这样的一个都没有，换一个试试", "Nothing like that, try another")}</p>`;
      return;
    }
    seen.add(hit.e.s);
    frame(TURNS);
    tick(16);
    const { e, day } = hit;
    const h = e.k || dayOf(e.a) < day ? 13 : +e.a.slice(11, 13) + +e.a.slice(14, 16) / 60;
    const card: Card = { e, day, h, soft: false };
    won.innerHTML = `<p>${t("就它了！", "This one!")}</p>${ticket(card, true, w).replace(/^<li/, "<div").replace(/li>$/, "div>")}`;
    won.hidden = false;
    btn.textContent = t("再摇一次", "Roll again");
    o.saved.show(won);
    box.classList.add("done");
    if (still()) return;
    won.animate({ opacity: [0, 1], translate: ["0 46px", "0 0"], scale: [0.86, 1] }, { duration: 420, easing: "cubic-bezier(.34,1.4,.64,1)" });
    confetti(ring);
  };

  const go = () => {
    if (rolling) return;
    rolling = true;
    btn.disabled = true;
    won.hidden = true;
    box.classList.remove("done");
    const hit = choose();
    if (still()) return land(hit);
    // up and over, lower each time, slower as it comes to rest on its face
    const T = 1250;
    const t0 = performance.now();
    let last = -1;
    const hops = [
      [0, 0.44, 118],
      [0.44, 0.74, 62],
      [0.74, 0.92, 22],
      [0.92, 1, 6],
    ];
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / T);
      const turn = (1 - (1 - k) ** 2.1) * TURNS * 4;
      frame(Math.floor(turn) % TURNS);
      const hop = hops.findIndex(([a, b]) => k >= a && k < b);
      if (hop !== last && hop > 0) tick(14 - hop * 3);
      last = hop;
      const [a, b, up] = hops[hop] ?? [0, 1, 0];
      const p = (k - a) / (b - a);
      const y = 4 * up * p * (1 - p);
      const x = Math.sin(k * 7) * 34 * (1 - k);
      die.style.transform = `translate(${x.toFixed(1)}px,${(-y).toFixed(1)}px)`;
      shade.style.transform = `translateX(${x.toFixed(1)}px) scale(${(1 - y / 230).toFixed(3)})`;
      shade.style.opacity = String(1 - y / 190);
      if (k < 1 && s.el.isConnected) requestAnimationFrame(step);
      else {
        die.style.transform = shade.style.transform = "";
        frame(0);
        setTimeout(() => land(hit), 90);
      }
    };
    requestAnimationFrame(step);
  };

  s.el.addEventListener("click", (e) => {
    const el = (e.target as Element).closest<HTMLElement>("button,a");
    if (!el) return;
    if (el.dataset.mood) {
      mood = el.dataset.mood as Mood;
      for (const b of s.el.querySelectorAll<HTMLElement>("[data-mood]")) b.setAttribute("aria-pressed", String(b === el));
      try {
        localStorage.setItem(KEY, mood);
      } catch {
        // asked again next time
      }
      tick(4);
      go();
    } else if ("roll" in el.dataset || el === die) go();
  });
  die.addEventListener("pointerdown", go);
}

/** A handful of paper squares, once. */
function confetti(box: HTMLElement) {
  const colors = ["--gel-amber", "--gel-pink", "--gel-mint", "--gel-cyan", "--gel-violet", "--gel-lemon"];
  for (let i = 0; i < 22; i++) {
    const p = document.createElement("i");
    p.setAttribute("aria-hidden", "true");
    p.style.cssText = `position:absolute;left:50%;bottom:70px;width:${7 + (i % 3) * 2}px;height:${9 + (i % 4)}px;border-radius:2px;background:var(${colors[i % 6]});pointer-events:none`;
    box.append(p);
    const a = (-160 + (i / 21) * 140) * (Math.PI / 180);
    const r = 90 + Math.random() * 90;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    p.animate({ transform: ["translate(0,0) rotate(0)", `translate(${x}px,${y}px) rotate(${200 + Math.random() * 300}deg)`, `translate(${x * 1.25}px,${y + 190}px) rotate(${600 + Math.random() * 300}deg)`], opacity: [1, 1, 0] }, { duration: 1000 + Math.random() * 500, easing: "cubic-bezier(.15,.7,.5,1)" }).finished.then(() => p.remove(), () => p.remove());
  }
}
