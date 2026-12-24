import { useEffect, useRef } from "react";
import type { NgLine } from "../../data/dramaVoiceWords";
import { NG } from "../../data/dramaVoiceWords";
import { haptic, sfx } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import { teamUp, type NgNow } from "./Ng";
import { narrate } from "./narrator";
import { dramaSfx } from "./sound";
import { hushVoice, warmVoice, type Line } from "./voice";

/*
 * 不 NG 挑战, out loud, from the one screen that plays the show: the buzzer, the slate, and the director, who isn't the
 * narrator (somebody else's voice: scripts/drama_voice_words.ts). Every stage says its piece once, as it begins; a
 * screen that comes in late isn't told what's long past.
 */

/** How old a stage can be and still be news, ms. */
const FRESH = 1600;

export function useNgShow(v: DramaView, a: NgNow | null, on: boolean, voice: boolean, zh: boolean, now: () => number) {
  const lang = zh ? "zh" : "en";
  const timers = useRef<number[]>([]);
  const drop = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  const later = (ms: number, fn: () => void) => void timers.current.push(window.setTimeout(fn, Math.max(0, ms)));
  const say = (ms: number, k: NgLine, queue = false) => {
    if (!voice) return;
    const line: Line = { ng: k };
    later(ms, () => narrate(lang, [line], NG[k][lang], queue));
  };
  useEffect(() => drop, []);
  useEffect(() => {
    if (on && voice && v.ng) warmVoice(lang, ["ng"]);
  }, [on, voice, !!v.ng, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const key = a && v.phase === "act" ? `${v.round}|${a.turn}|${a.stage}|${a.ngs}` : "";
  useEffect(() => {
    // (「开拍！」 belongs to the count, and may still be a moment off as the clock starts)
    if (!(a?.stage === "run" && a.take === 1)) drop();
    if (!a || !key || !on || now() - a.at > FRESH) return;
    if (a.stage === "wait") {
      hushVoice();
      sfx.drum(0.7);
      say(350, `side${teamUp(a)}` as NgLine);
    } else if (a.stage === "count") {
      const left = a.from - now();
      (["three", "two", "one"] as const).forEach((k, i) => {
        const at = left - (3 - i) * 1000;
        if (at < -300) return;
        later(at, () => sfx.countdown(3 - i));
        say(at, k);
      });
      later(left, () => {
        dramaSfx.clapper();
        haptic(20);
      });
      say(left + 40, "action");
    } else if (a.stage === "ng") {
      dramaSfx.ng();
      say(420, a.ngs >= 3 ? "cut2" : a.ngs === 2 ? "cut1" : "cut0");
    } else if (a.stage === "run" && a.take > 1) dramaSfx.clapper();
    else if (a.stage === "check") say(120, "check");
    else if (a.stage === "out") {
      const row = a.rows[a.rows.length - 1];
      if (row?.out) {
        sfx.sadTrombone(0.8);
        say(700, "over");
      } else {
        dramaSfx.clapper();
        sfx.applause(2, 0.7);
        say(160, "wrap");
      }
    }
  }, [on, key]); // eslint-disable-line react-hooks/exhaustive-deps

  // the original has been on: time to learn it (after the one above, which drops whatever was still to be said)
  const learn = !!a && v.phase === "brief" && !v.film && a.to !== null ? `${v.round}|${a.to}` : "";
  useEffect(() => {
    if (on && learn) say(500, "learn");
  }, [on, learn]); // eslint-disable-line react-hooks/exhaustive-deps

  // the board
  const end = v.phase === "reveal" && v.result?.ng ? `${v.round}` : "";
  useEffect(() => {
    if (on && end) say(200, "fastest");
  }, [on, end]); // eslint-disable-line react-hooks/exhaustive-deps
}
