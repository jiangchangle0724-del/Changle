import { BookOpen, MessageCircle, Mic, VenetianMask } from "lucide-react";
import { sceneGuide } from "../../data/dramaGuide";
import { INNOCENT, roleScript, type RoleScript, SCRIPTS } from "../../data/dramaScripts";
import type { T } from "../../i18n";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";

/*
 * 新手台词本 (Steve on Nov 26: "看完之后根本不知道怎么去演"): on a 新手 table, a scene with a script
 * hands every actor their lines, the way a 剧本杀 character book or a murder-mystery party kit does:
 * one thing to keep doing, and for each of the four steps a line to say and one to throw at someone.
 * Under the card while the cards are read (`ScriptBook`); on stage they come up one at a time, as
 * karaoke does (CueCard.tsx).
 */

/** The script this phone shows: a 新手 table, a scene with one, and the role's own lines. */
export function scriptFor(v: Pick<DramaView, "diff" | "mode" | "scene">, role: T | null | undefined): RoleScript | undefined {
  if (v.diff !== "starter" || v.mode !== "show") return undefined;
  return roleScript(v.scene?.id, role);
}

/**
 * The two more things for steps 2 and 3: the culprit's (in a monologue, the actor's, who has the
 * real secret), or everyone else's, in the same box.
 */
const extrasFor = (sceneId: string | undefined, culprit: boolean): T[] => (culprit && sceneId ? (SCRIPTS[sceneId]?.culprit ?? []) : INNOCENT);

const q = (x: T, zh: boolean) => (zh ? `「${x.zh}」` : `“${x.en}”`);

/** An actor's lines, step by step, under their card while the cards are read. */
export function ScriptBook({ sceneId, script, culprit, solo }: { sceneId: string; script: RoleScript; culprit: boolean; solo: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const beats = sceneGuide(sceneId)?.beats ?? [];
  const extras = extrasFor(sceneId, culprit || solo);
  return (
    <section className="dm-book" aria-label={zh ? "你的台词本" : "Your script"}>
      <p className="dm-book-head">
        <BookOpen size={18} strokeWidth={2.4} aria-hidden="true" />
        <strong>{zh ? "你的台词本" : "Your script"}</strong>
        <span>{zh ? "照着念就行，演的时候手机会一步一步提示你" : "Just read it out. Your phone prompts you step by step during the scene"}</span>
      </p>
      <ol className="dm-book-steps">
        {script.steps.map((st, i) => (
          <li key={i}>
            <p className="dm-book-beat">
              <span className="dm-book-n">{zh ? `第 ${i + 1} 步` : `Step ${i + 1}`}</span>
              {beats[i] && tx(beats[i])}
            </p>
            <p className="dm-book-say">
              <Mic size={15} aria-hidden="true" />
              <span>
                <strong>{zh ? "你说" : "Say"}</strong>
                {q(st.say, zh)}
              </span>
            </p>
            <p className="dm-book-ask">
              <MessageCircle size={15} aria-hidden="true" />
              <span>
                <strong>{zh ? "再问" : "Then ask"}</strong>
                {q(st.ask, zh)}
              </span>
            </p>
          </li>
        ))}
      </ol>
      {extras.length > 0 && (
        <div className="dm-book-extra">
          <p className="dm-book-extra-head">
            <VenetianMask size={16} aria-hidden="true" />
            {solo ? (zh ? "你的秘密，这样露一点点" : "Let your secret slip, just a little") : culprit ? (zh ? "你是坏人，另外做两件事" : "You're the culprit: two more things") : zh ? "你是好人，另外做两件事" : "You're innocent: two more things"}
          </p>
          <ul>
            {extras.map((x, i) => (
              <li key={i}>
                <strong>{zh ? `第 ${i + 2} 步` : `Step ${i + 2}`}</strong>
                {tx(x)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
