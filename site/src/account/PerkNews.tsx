import { api } from "../lib/api";
import { TrueSheet } from "../home/wish/TrueSheet";
import { useStore } from "../store";
import { useAccount } from "./AccountContext";
import { Avatar } from "./Avatar";

/**
 * The news that something they wished for is live: what it became, and the reward, their face in its new
 * gold frame and the limited outfits in the AI avatar maker. The account's own view carries it (hub.ts,
 * selfView), so it waits for them if they weren't here when it happened.
 */
export function PerkNews() {
  const { me, setMe } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  if (!me) return null;
  const close = () => {
    if (!me.wish) return;
    void api(`/wishes/${me.wish.id}/told`, { method: "POST" }).catch(() => {});
    setMe({ ...me, wish: undefined });
  };
  return (
    <TrueSheet wish={me.wish ?? null} lang={lang} onClose={close}>
      <div className="true-gift">
        <Avatar uid={me.id} name={me.name} av={me.av} ac={me.ac} size={64} frame="gold" />
        <p>{zh ? "金色头像框和三套限量服饰是你的了，框谁都看得到。" : "The gold frame, which everyone sees, and three limited outfits are yours."}</p>
        <a className="link-btn" href="/me" onClick={close}>
          {zh ? "去穿限量款" : "Try the outfits"}
        </a>
      </div>
    </TrueSheet>
  );
}
