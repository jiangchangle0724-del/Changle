import { Shirt } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../../i18n";
import { AV_COLORS } from "../../lib/people";
import { reduced } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { go } from "../../router";
import { randomToy, type Toy } from "../../shared/toy";
import { Button } from "../../ui/Button";
import { prop } from "../../ui/props";
import { useToast } from "../../ui/Toast";
import type { SelfUser } from "../AccountContext";
import { keepToy, readToy } from "../toy/keep";
import type { ToyStage } from "../toy/stage";
import type { ToyIs } from "../toy/Toy3D";
import { BigName, colorOfUser, ToyHero } from "./ToyHero";

/** how many looks it tries on by itself before it waits for you */
const TRIES = 6;

/**
 * Nobody's toy yet: one is standing there already, trying things on. Take it as it is, roll another,
 * or dress it yourself. Signed out it works the same; an account is only for keeping it.
 */
export function InviteHero({ me, lang, onKept, onSignIn }: { me: SelfUser | null; lang: Lang; onKept?: (u: SelfUser) => void; onSignIn?: () => void }) {
  const zh = lang === "zh";
  const toast = useToast();
  const draft = useRef(readToy());
  const [toy, setToy] = useState<Toy>(() => draft.current ?? randomToy());
  const [stage, setStage] = useState<ToyStage | null>(null);
  const [is, setIs] = useState<ToyIs>("loading");
  const [saving, setSaving] = useState(false);
  const [tint, setTint] = useState(() => Math.floor(Math.random() * 10));
  const mine = useRef(!!draft.current);
  const [auto, setAuto] = useState(!draft.current);
  const color = me ? colorOfUser(me) : AV_COLORS[tint];

  const roll = (byHand: boolean) => {
    if (byHand) {
      setAuto(false);
      sfx.dice(0.55, 0.7);
    }
    stage?.whirl();
    window.setTimeout(
      () => {
        const next = randomToy();
        setToy(next);
        if (!me) setTint((t) => (t + 3) % 10);
        // (one you rolled yourself is kept on this phone, like one you dressed)
        if (byHand) {
          mine.current = true;
          keepToy(next);
          sfx.pop();
        }
      },
      stage && is === "on" ? 230 : 0,
    );
  };
  const rolling = useRef(roll);
  rolling.current = roll;
  // on its own for a while, quietly, until somebody touches it
  useEffect(() => {
    if (!auto || is !== "on" || reduced()) return;
    let n = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (++n > TRIES) return window.clearInterval(id);
      rolling.current(false);
    }, 3000);
    return () => window.clearInterval(id);
  }, [auto, is]);

  const dressIt = () => {
    sfx.tap();
    keepToy(toy);
    go({ kind: "toy" });
  };
  const take = async () => {
    if (!stage || !me) return;
    setAuto(false);
    setSaving(true);
    try {
      const { saveToy } = await import("../toy/pictures");
      const u = await saveToy(stage, toy, color);
      keepToy(null);
      sfx.correct();
      onKept?.(u);
    } catch {
      toast(zh ? "没存上，检查一下网络再点一次" : "That didn't save. Check your connection and tap again", { tone: "danger" });
      setSaving(false);
    }
  };

  return (
    <>
      <div className="me-hero" onPointerDown={() => setAuto(false)}>
        <BigName name={me ? me.name : zh ? "这是你？" : "Is it you?"} behind />
        <ToyHero toy={toy} color={color} greet={false} label={zh ? "一个公仔，左右拖动可以转" : "A Mini. Drag sideways to turn it"} onStage={setStage} onIs={setIs}>
          {null}
        </ToyHero>
        {(is === "on" || is === "still") && (
          <button type="button" className="toy-dice hero-dice" onClick={() => roll(true)} aria-label={zh ? "随便摇一个" : "Roll a random one"}>
            <img src={prop("die-5")} alt="" width={96} height={96} draggable={false} />
          </button>
        )}
      </div>
      <div className="hero-foot">
        <p className="hero-say">
          {me
            ? zh
              ? "你的公仔还没定。摇到喜欢的就留下，联机的桌上、好友那边看到的就是它。"
              : "You don't have a Mini yet. Roll until one feels right: it's you at every online table."
            : zh
              ? "先捏一个公仔，不用登录。登录以后它替你坐在每一桌，玩过的都有记录，还能加好友聊天。"
              : "Make your Mini first, no account needed. Sign in and it sits at every table for you, your games are saved, and you can add friends."}
        </p>
        <div className="two">
          {me ? (
            <>
              <Button tone="quiet" block icon={Shirt} onClick={dressIt}>
                {zh ? "自己捏" : "Dress it"}
              </Button>
              <Button block busy={saving} disabled={!stage} onClick={() => void take()}>
                {zh ? "就要它" : "Keep this one"}
              </Button>
            </>
          ) : (
            <>
              <Button tone="quiet" block onClick={() => onSignIn?.()}>
                {zh ? "登录 / 注册" : "Sign in"}
              </Button>
              <Button block icon={Shirt} onClick={dressIt}>
                {zh ? "捏一个" : "Make mine"}
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
