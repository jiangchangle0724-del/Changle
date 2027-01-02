import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import type { SelfUser } from "./AccountContext";
import type { Seen } from "./SeenList";

/** the day the site began to keep where an account is used from (worker/seenFrom.ts): whoever signed up since has read it there */
const SINCE = Date.UTC(2027, 0, 2, 12);
const KEY = "changle.news-seen";
const told = () => {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return true;
  }
};

/** Once on your page, for an account from before that day: that the site now keeps it, for how long, and where you see your own. */
export function PrivacyNews({ me, onLook }: { me: SelfUser; onLook: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [on, setOn] = useState(false);
  const old = me.since < SINCE;
  useEffect(() => {
    if (!old || told()) return;
    void api<{ seen: Seen[] }>("/me/seen").then((r) => setOn(r.seen.length > 0), () => {});
  }, [old, me.id]);
  if (!on) return null;
  const read = () => {
    setOn(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* said again next time */
    }
  };
  return (
    <section className="me-news">
      <ShieldCheck size={20} aria-hidden="true" />
      <p>
        {zh ? "隐私说明更新了：你在哪种手机、哪个城市登录过，现在会记下来，留 90 天，账号被偷了好查。你自己随时看得到。" : "The privacy note has changed: what kind of phone and which city you sign in from is now kept for 90 days, to look into if your account is ever stolen. You can see it any time."}{" "}
        <a href="/privacy">{zh ? "隐私说明" : "Read it"}</a>
      </p>
      <div>
        <Button
          size="sm"
          tone="quiet"
          onClick={() => {
            read();
            onLook();
          }}
        >
          {zh ? "看看我的" : "See mine"}
        </Button>
        <Button size="sm" onClick={read}>
          {zh ? "知道了" : "OK"}
        </Button>
      </div>
    </section>
  );
}
