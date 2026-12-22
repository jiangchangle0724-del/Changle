import type { Lang } from "../../i18n";
import { Art } from "../../ui/Art";
import { Sheet } from "../../ui/Sheet";

/** Tapped by someone who isn't a member: what the anime avatar is, whose it is, and the way in. */
export function ForMembers({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  const zh = lang === "zh";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={zh ? "动漫头像是会员的" : "Anime avatars are for members"}
      gel="var(--gel-amber)"
      footer={
        <a className="ui-button ui-button-primary ui-button-block" href="/member">
          <span className="ui-button-content">{zh ? "看看会员" : "See membership"}</span>
        </a>
      }
    >
      <div className="for-members">
        <Art name="vip" set="hero" />
        <p>{zh ? "拍张照片，AI 照着画一个动漫的你。发型、穿搭、配饰都能挑。" : "Take a photo and the AI draws you as an anime figure. Pick the hair, the clothes and the extras."}</p>
      </div>
    </Sheet>
  );
}
