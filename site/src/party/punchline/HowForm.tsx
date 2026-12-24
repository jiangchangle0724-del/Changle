import { PACKS, seasonPack, type Pack } from "../../data/punchline";
import { Choice, Several, Toggle, Ways } from "../../games/Setup";
import { MembersAiLine } from "../../member/MembersAi";
import { nyeNow } from "../../router";
import type { How } from "../../shared/punchline";
import { useStore } from "../../store";
import { useMayGloss } from "./gloss";

/** What this game can be set to: the same questions on one phone and at an online table (`net`: everybody has a phone of their own; `glossed`: one of them brings the translations). */
export function HowForm({ how, onChange, net = false, glossed = false }: { how: How; onChange: (c: Partial<How>) => void; net?: boolean; glossed?: boolean }) {
  const zh = useStore().lang === "zh";
  const may = useMayGloss();
  // (what the night is for comes first)
  const season = seasonPack(nyeNow().getTime());
  const packs = [...PACKS].sort((a, b) => Number(b.id === season) - Number(a.id === season));
  return (
    <>
      <Ways<"write" | "say">
        label={zh ? "怎么答" : "How you answer"}
        value={how.say ? "say" : "write"}
        options={[
          {
            value: "write",
            label: zh ? "偷偷写" : "Write in secret",
            note: net ? (zh ? "各写各的，写完再开演，不说是谁写的" : "Everyone writes on their own phone, then the show. Nobody says whose is whose") : zh ? "手机传一圈，写完再开演，不说是谁写的" : "Pass the phone round, then the show. Nobody says whose is whose",
          },
          { value: "say", label: zh ? "开口说" : "Say it out loud", note: zh ? "不用打字，两个人当场各说一句" : "No typing. Two people each say theirs on the spot" },
        ]}
        onPick={(way) => onChange({ say: way === "say" })}
      />
      <Several<Pack>
        label={zh ? "题目" : "Prompts"}
        note={zh ? "不选就是什么都有。" : "Pick none for a bit of everything."}
        picked={how.packs}
        options={packs.map((p) => ({ value: p.id, label: zh ? p.name.zh : p.name.en }))}
        onToggle={(id) => onChange({ packs: how.packs.includes(id) ? how.packs.filter((x) => x !== id) : [...how.packs, id] })}
      />
      <Choice<2 | 3>
        label={zh ? "玩多久" : "How long"}
        note={net ? undefined : zh ? "两轮更快，适合五个人以上轮流写。" : "Two rounds is quicker with five or more sharing the phone."}
        value={how.rounds}
        options={[
          { value: 2, label: zh ? "两轮" : "Two rounds" },
          { value: 3, label: zh ? "三轮" : "Three rounds" },
        ]}
        onPick={(n) => onChange({ rounds: n })}
      />
      <Toggle label={zh ? "点名题" : "Prompts about you"} note={zh ? "有些题会写到在座的人" : "Some of them are about people here"} on={how.named} onChange={(on) => onChange({ named: on })} />
      {/* (what the AI does is the members': one of them at an online table is enough, whoever's phone it is on) */}
      {!how.say && (may || net) && (
        <Toggle label={zh ? "回答配翻译" : "Translations"} note={zh ? "中文下面有英文，英文下面有中文" : "English under a Chinese answer, Chinese under an English one"} on={how.gloss !== false} onChange={(on) => onChange({ gloss: on })} />
      )}
      {!how.say && !may && !glossed && how.gloss !== false && (
        <MembersAiLine>
          {net ? (zh ? "翻译是 AI 做的，桌上有一位会员就有" : "The AI translates. One member at the table is enough") : zh ? "会员：回答配翻译，中文下面有英文，英文下面有中文" : "Members: every answer in both languages, by the AI"}
        </MembersAiLine>
      )}
    </>
  );
}

/** The same in a few words: 开口说 · 两轮 · 温哥华 */
export const saysHow = (how: How, zh: boolean): (string | false)[] => {
  const names = how.packs.map((id) => PACKS.find((p) => p.id === id)!.name);
  return [how.say && (zh ? "开口说" : "Say it"), how.rounds === 2 ? (zh ? "两轮" : "2 rounds") : zh ? "三轮" : "3 rounds", names.length ? names.map((t) => (zh ? t.zh : t.en)).join(zh ? "、" : ", ") : zh ? "什么题都有" : "Any prompts"];
};
