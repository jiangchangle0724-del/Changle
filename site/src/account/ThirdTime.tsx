import { Trophy, UserPlus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { sfx } from "../lib/sfx";
import { track } from "../lib/track";
import { due, noteAsked, readCame } from "../lib/visits";
import { go } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useAccount } from "./AccountContext";
import "../styles/third.css";

/** Something open over the page, or somebody typing: not now. */
const busy = () => document.visibilityState !== "visible" || !!document.querySelector(".sheet, dialog[open], .called") || !!document.activeElement?.matches("input, textarea");

/**
 * The third time somebody opens the site by themselves (lib/visits.ts): would they like an account? What it's for in three
 * lines, a way to it and a way past it; once more on the tenth visit, and never again. With an account and no 公仔 yet, it asks for
 * that instead: it is who they are at every table. Games are played without either.
 */
export function ThirdTime() {
  const { me, status } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  /** nothing of it is fetched on the other visits; once it has been up it stays, to be closed */
  const [up, setUp] = useState(false);
  const [turn, setTurn] = useState(0);
  // (the site on a home screen is picked up again, not opened)
  useEffect(() => {
    const again = () => document.visibilityState === "visible" && setTurn((n) => n + 1);
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);
  const what = status === "out" ? "account" : me && !me.toy && me.face === "none" ? "toy" : null;
  useEffect(() => {
    if (!what || open || !due(readCame())) return;
    // (as soon as there's nothing over the page; not at once: they came for something)
    let timer = window.setTimeout(function look() {
      if (busy()) return void (timer = window.setTimeout(look, 1500));
      noteAsked();
      track("open", "third");
      setUp(true);
      setOpen(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [what, open, turn]);
  const close = () => setOpen(false);
  const on = () => {
    sfx.tap();
    track("fill", "third");
    close();
    // (the sheet takes its own step off the history first)
    window.setTimeout(() => (what === "account" ? go({ kind: "signin", next: "/me" }) : go({ kind: "me" })), 60);
  };
  if (!up) return null;
  const account = what !== "toy";
  const lines = [
    { icon: UserRound, say: zh ? "捏一个公仔，坐在每一桌的就是你" : "Make your Mini: it's you at every table" },
    { icon: UserPlus, say: zh ? "同桌的点一下就是好友，下次一点就叫来" : "Add who you play with, call them over with a tap" },
    { icon: Trophy, say: zh ? "玩过的、赢过的，都替你记着" : "Your games and your wins are kept" },
  ];
  return (
    <Sheet open={open} onClose={close} lang={lang} title={account ? (zh ? "又见面了，认识一下？" : "You again! Shall we meet?") : zh ? "给自己捏一个公仔？" : "Make a Mini of yourself?"} gel="var(--color-text)">
      <div className="third">
        <img className="third-crew" src="/art/v1/people/crew.webp" alt="" width={831} height={340} draggable={false} />
        {account ? (
          <ul>
            {lines.map(({ icon: Icon, say }) => (
              <li key={say}>
                <Icon aria-hidden="true" />
                {say}
              </li>
            ))}
          </ul>
        ) : (
          <p>{zh ? "联机的桌上、好友那边，看到的就是它。点几下就好，随时能换。" : "It's who friends see at every online table. A few taps, and you can change it any time."}</p>
        )}
        <div className="third-ways">
          <Button size="lg" block onClick={on}>
            {account ? (zh ? "登录 / 注册，一分钟" : "Sign in or sign up") : zh ? "去捏一个" : "Make mine"}
          </Button>
          <Button tone="quiet" block onClick={close}>
            {zh ? "先玩，下次再说" : "Not now, let me play"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
