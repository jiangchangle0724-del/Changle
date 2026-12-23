// The ⋯ sheet: language, sound, music, reduced motion, full screen (on an iPhone, how to add it to the Home
// Screen instead), this device as the big screen, the way back (during a round too), the rules and
// where the art comes from.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Lang } from "../../room/protocol";
import { t } from "../i18n";
import { lineWord } from "../line";
import { musicOn, setMusic, setSound, soundOn } from "../sound";
import { Icon, Sheet, Switch } from "./chrome";
import { CreditsText } from "./Credits";
import { HomeGuideBody } from "./HomeScreen";
import { Rules } from "./Rules";

export interface MenuProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
  reduced: boolean;
  onReduced: (on: boolean) => void;
  /** full screen, where the page may ask for it */
  fullscreen?: { on: boolean; toggle: () => void };
  /** an iPhone that would get the whole screen from its Home Screen: the guide, inside this sheet */
  homeScreen?: boolean;
  /** this game's big screen, to open on this device */
  screenHref?: string | null;
  /** the way out: back to the table (or the game's card); `ask` first when it ends the game for everyone (the host) */
  leave?: { label: string; ask: boolean; go: () => void };
  custom: string;
  /** in a room online: how late this phone sees it, ms (line.ts; 0: not known yet) */
  line?: number;
  /** once there's one to put on: 闯关's hats (ui/Hats.tsx), inside this sheet */
  hats?: ComponentChildren;
  /** a round by yourself waits while this is open: what it's about, on with it, from the start again, or out of it */
  pause?: { about?: ComponentChildren; again?: () => void; out: { label: string; go: () => void } };
}

export function Menu(props: MenuProps) {
  const [credits, setCredits] = useState(false);
  const [sound, setSoundOn] = useState(soundOn);
  const [music, setMusicOn] = useState(musicOn);
  const [asking, setAsking] = useState(false);
  const [home, setHome] = useState(false);
  const [hats, setHats] = useState(false);
  useEffect(() => {
    if (props.open) return;
    setCredits(false);
    setAsking(false);
    setHome(false);
    setHats(false);
  }, [props.open]);
  // (the question is asked here, not in a sheet of its own: one sheet closing as another opens would trip over the back button)
  if (asking && props.leave)
    return (
      <Sheet open={props.open} title={t("endTitle")} onClose={props.onClose}>
        <p class="sheet-text">{t("endBody")}</p>
        <div class="sheet-actions">
          <button type="button" class="btn btn-quiet" onClick={() => setAsking(false)}>
            {t("stay")}
          </button>
          <button type="button" class="btn btn-primary" onClick={props.leave.go}>
            {t("endYes")}
          </button>
        </div>
      </Sheet>
    );
  if (home)
    return (
      <Sheet open={props.open} title={t("homeTitle")} onClose={props.onClose} wide>
        <HomeGuideBody onDone={() => setHome(false)} doneLabel={t("back")} />
      </Sheet>
    );
  if (hats)
    return (
      <Sheet open={props.open} title={t("hats")} onClose={props.onClose} wide>
        {props.hats}
        <button type="button" class="btn btn-ghost btn-block" onClick={() => setHats(false)}>
          {t("back")}
        </button>
      </Sheet>
    );
  const { pause } = props;
  const leave = pause ? undefined : props.leave;
  return (
    <Sheet open={props.open} title={t(credits ? "credits" : pause ? "paused" : "menu")} onClose={props.onClose}>
      {credits ? (
        <>
          <CreditsText />
          <button type="button" class="btn btn-ghost btn-block" onClick={() => setCredits(false)}>
            {t("back")}
          </button>
        </>
      ) : (
        <>
          {pause && (
            <div class="menu-pause">
              {pause.about}
              <button type="button" class="btn btn-primary btn-lg btn-block" onClick={props.onClose}>
                {t("resume")}
              </button>
              <div class="sheet-actions">
                {pause.again && (
                  <button type="button" class="btn btn-quiet" onClick={pause.again}>
                    {t("levelOver")}
                  </button>
                )}
                <button type="button" class="btn btn-quiet" onClick={pause.out.go}>
                  {pause.out.label}
                </button>
              </div>
            </div>
          )}
          <div class="menu-list">
            <div class="lang-switch" role="group" aria-label={t("languageName")}>
              <button type="button" class="lang-option" aria-pressed={props.lang === "zh"} onClick={() => props.onLang("zh")} lang="zh-CN">
                中文
              </button>
              <button type="button" class="lang-option" aria-pressed={props.lang === "en"} onClick={() => props.onLang("en")} lang="en">
                English
              </button>
            </div>
            <Switch
              label={t("sound")}
              hint={t("soundHint")}
              on={sound}
              onChange={(value) => {
                setSound(value);
                setSoundOn(value);
              }}
            />
            <Switch
              label={t("music")}
              hint={t("musicHint")}
              on={music}
              onChange={(value) => {
                setMusic(value);
                setMusicOn(value);
              }}
            />
            <Switch label={t("reduceMotion")} on={props.reduced} onChange={props.onReduced} />
            {!!props.line && (
              <div class={`menu-line is-${lineWord(props.line)}`}>
                <span class="switch-text">
                  <span class="switch-label">{t("line")}</span>
                  {lineWord(props.line) === "lineBad" && <span class="switch-hint">{t("lineHint")}</span>}
                </span>
                <span class="menu-line-is tabular">
                  <Icon name="signal" size={18} />
                  {t("lineMs", { ms: props.line })} · {t(lineWord(props.line))}
                </span>
              </div>
            )}
            {props.homeScreen ? (
              <button type="button" class="btn btn-quiet btn-block" onClick={() => setHome(true)}>
                {t("homeTitle")}
              </button>
            ) : (
              props.fullscreen && (
                <button type="button" class="btn btn-quiet btn-block" onClick={props.fullscreen.toggle}>
                  {t(props.fullscreen.on ? "exitFullscreen" : "fullscreen")}
                </button>
              )
            )}
            {props.hats && (
              <button type="button" class="btn btn-quiet btn-block" onClick={() => setHats(true)}>
                {t("hats")}
              </button>
            )}
            {props.screenHref && (
              <a class="btn btn-quiet btn-block" href={props.screenHref}>
                {t("openScreenHere")}
              </a>
            )}
            <button type="button" class="btn btn-ghost btn-block" onClick={() => setCredits(true)}>
              {t("credits")}
            </button>
            {leave && (
              <button type="button" class="btn btn-ghost btn-block" onClick={() => (leave.ask ? setAsking(true) : leave.go())}>
                {leave.label}
              </button>
            )}
          </div>
          <h3 class="menu-heading">{t("rulesTitle")}</h3>
          <Rules custom={props.custom} />
        </>
      )}
    </Sheet>
  );
}
