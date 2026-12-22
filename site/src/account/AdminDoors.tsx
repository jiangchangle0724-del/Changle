import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Door, Doors } from "../shared/doors";
import { useStore } from "../store";
import { EmptyState } from "../ui/EmptyState";
import { Switch } from "../ui/Switch";
import { useToast } from "../ui/Toast";

const NAMES: [Door, string, string][] = [
  ["eat", "随便", "Whatever's Fine"],
  ["go", "玩什么", "What's On"],
  ["tuan", "温村好物", "Van Finds"],
];

/** 进门先登录 in the back office (src/shared/doors.ts): which tools ask for a sign-in before anything else. A change reaches everyone within a minute. */
export function AdminDoors() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [doors, setDoors] = useState<Doors | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<Door | null>(null);
  const load = useCallback(() => {
    setFailed(false);
    api<Doors>("/doors").then(setDoors, () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  const turn = async (door: Door, on: boolean) => {
    setBusy(door);
    try {
      setDoors((await api<{ doors: Doors }>("/admin/doors", { body: { door, on } })).doors);
    } catch {
      toast(zh ? "没成功，再试一次" : "That didn't go through. Try again");
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="adm-doors" data-copy-off>
      <h2 className="adm-h">{zh ? "进门先登录" : "Sign in at the door"}</h2>
      <p className="hint adm-empty">{zh ? "开了，没登录的人打开这个工具，先去登录或注册。朋友发来的链接和二维码照样能进。一分钟内全站生效。心里有数一直要登录，不用开关。" : "On: anyone not signed in goes to sign in or sign up first. A friend's link or code still lets people in. It reaches everyone within a minute. MoneyLens always asks, so it has no switch."}</p>
      {failed ? (
        <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: load }} />
      ) : (
        <ul className="adm-list">
          {NAMES.map(([door, name, en]) => (
            <li key={door} className="adm-row">
              <Switch block on={!!doors?.[door]} disabled={!doors || busy !== null} onChange={(on) => void turn(door, on)}>
                {zh ? name : en}
              </Switch>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
