import { ChevronDown } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { PENALTIES } from "../games/penalties";
import { sfx, unlockAudio } from "../lib/sfx";
import { useStore } from "../store";
import { setSoundEnabled } from "../lib/sound";
import { Pill } from "../ui/Pill";
import { Switch } from "../ui/Switch";
import { Sheet } from "./Sheet";
import { LangTab } from "./TopBar";
import "./SettingsSheet.css";

/** This phone's settings: what a table changes most comes first, and nothing has to be typed. */
export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ui, lang, sound, setSound, music, setMusic, family, setFamily, customPenalty, setCustomPenalty } = useStore();
  const zh = lang === "zh";
  const penaltyId = useId();
  // words of the table's own: some are there already, or someone is about to write them
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    if (!open) setWriting(false);
  }, [open]);
  const ready = PENALTIES.some((p) => p[lang] === customPenalty);
  const own = writing || (!!customPenalty && !ready);
  const pick = (text: string) => {
    setWriting(false);
    setCustomPenalty(text);
    if (sound) sfx.tap();
  };
  const previews: { zh: string; en: string; play: () => void }[] = [
    { zh: "喝！", en: "Drink!", play: () => sfx.stamp() },
    { zh: "答对", en: "Correct", play: () => sfx.correct() },
    { zh: "碰杯", en: "Cheers", play: () => sfx.clink() },
    { zh: "骰子", en: "Dice", play: () => sfx.dice() },
    { zh: "礼花", en: "Poppers", play: () => sfx.firecrackers() },
    { zh: "揭晓", en: "Reveal", play: () => sfx.reveal() },
    { zh: "倒酒", en: "Pour", play: () => sfx.pour(1) },
    { zh: "抢答", en: "Buzzer", play: () => sfx.buzz(2) },
    { zh: "鼓掌", en: "Applause", play: () => sfx.applause(2) },
  ];
  return (
    <Sheet open={open} onClose={onClose} title={ui("settings")}>
      <div className="settings-penalty" role="group" aria-labelledby={penaltyId}>
        <span id={penaltyId}>{zh ? "输了罚什么" : "What a penalty is"}</span>
        <div className="picker">
          <Pill kind="toggle" selected={!own && !customPenalty} onToggle={() => pick("")}>
            {ui(family ? "familyPenalty" : "penaltyDefault")}
          </Pill>
          {PENALTIES.map((p) => (
            <Pill key={p.en} kind="toggle" selected={!own && customPenalty === p[lang]} onToggle={() => pick(p[lang])}>
              {p[lang]}
            </Pill>
          ))}
          <Pill
            kind="toggle"
            selected={own}
            onToggle={() => {
              if (ready) setCustomPenalty("");
              setWriting(true);
            }}
          >
            {zh ? "自己写" : "Our own"}
          </Pill>
        </div>
        {own && (
          <label className="field">
            <input
              aria-label={ui("penaltyCustom")}
              value={customPenalty}
              onChange={(e) => {
                // (still writing when the field is emptied, or happens to say one of the others)
                setWriting(true);
                setCustomPenalty(e.target.value);
              }}
              placeholder={ui("penaltyCustomPlaceholder")}
              maxLength={24}
              autoFocus={writing}
              enterKeyHint="done"
            />
          </label>
        )}
      </div>
      <div className="settings-row">
        <Switch block on={family} onChange={setFamily}>
          {ui("family")}
          <span className="hint settings-line">{zh ? "收起喝酒的游戏，罚的也不是酒" : "No drinking games, and no drinking for a penalty"}</span>
        </Switch>
      </div>
      <div className="settings-row">
        <Switch
          block
          on={sound}
          onChange={(on) => {
            setSound(on);
            setSoundEnabled(on);
            if (on) {
              unlockAudio();
              window.setTimeout(() => sfx.clink(), 60);
            }
          }}
        >
          {ui("sound")}
        </Switch>
      </div>
      <div className="settings-row">
        <Switch block on={music && sound} disabled={!sound} onChange={setMusic}>
          {ui("music")}
          <span className="hint settings-line">{zh ? "跟着时间换风格，早上轻松、晚上热闹；同一时刻每台手机和电视放的都一样。" : "It follows the time of day, easy in the morning and livelier at night, and every phone and TV plays the same song at once."}</span>
        </Switch>
      </div>
      <div className="settings-row">
        <span>{ui("language")}</span>
        <LangTab />
      </div>
      {sound && (
        <details className="settings-hear">
          <summary>
            {zh ? "听不到声音？" : "No sound?"}
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <p className="hint">{zh ? "听不到的话，把手机音量调大。在微信里打开也可以。" : "Nothing? Turn the volume up. Works inside WeChat too."}</p>
          <div className="picker">
            {previews.map((p) => (
              <button
                key={p.zh}
                type="button"
                className="chip"
                onClick={() => {
                  unlockAudio();
                  p.play();
                }}
              >
                {zh ? p.zh : p.en}
              </button>
            ))}
          </div>
        </details>
      )}
      {!family && (
        <p className="hint" style={{ marginTop: 22 }}>
          {ui("adultsOnly")}
          {zh ? "。" : ". "}
          {ui("responsible")}
        </p>
      )}
      {/* (in the hint color like the line above: fog on the sheet was 4.38:1, under the 4.5 text needs) */}
      <p className="hint" style={{ marginTop: 6 }}>
        {zh ? "Steve Jiang 做的" : "Made by Steve Jiang"}
      </p>
    </Sheet>
  );
}
