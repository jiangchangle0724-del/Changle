import { Play, RadioTower, Smartphone, Sparkles, Tv, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Sheet } from "../components/Sheet";
import type { GameId, GameMeta } from "../games/registry";
import { primeAudio } from "../lib/primeAudio";
import { go } from "../router";
import { ONLINE_GAMES } from "../shared/protocol";
import { usePenaltyText, useStore } from "../store";

/** How many seats 马上开始 fills: at least 4 (most games play best with 4), within the game's range. */
export const quickSeats = (g: GameMeta) => Math.min(g.maxPlayers, Math.max(g.solo?.min ?? g.minPlayers, 4));

/** A game's card: what it is, how many it takes, and the two ways to play it. */
export function GameSheet({
  game,
  need,
  onClose,
  onPlay,
  onQuickStart,
  onOnline,
  onAddPeople,
  onWishlist,
}: {
  game: GameMeta | null;
  need: number;
  onClose: () => void;
  onPlay: (id: GameId) => void;
  /** not enough people yet: numbered seats added (names kept), and the game starts (the plan's 两下开局) */
  onQuickStart: (id: GameId) => void;
  onOnline: (id: GameId) => void;
  onAddPeople: () => void;
  onWishlist: () => void;
}) {
  const { ui, tr, lang } = useStore();
  // this phone's own penalty instead of drinking (settings): the card says so too
  const custom = usePenaltyText().isCustom;
  const g = game;
  const Icon = g?.icon;
  const [tvHelp, setTvHelp] = useState(false);
  useEffect(() => setTvHelp(false), [g?.id]);
  const zh = lang === "zh";
  // a computer (or a TV browser) can become the big screen right here; a phone gets told where to go
  const bigScreen = () => {
    const wide = window.matchMedia("(min-width: 900px) and (hover: hover)").matches;
    // a stage on its own Worker (一起跳) is a real page load, not a page of this site
    if (wide && g?.stage) window.location.assign(g.stage.screen);
    else if (wide && g) go({ kind: "tv", game: g.id }, true);
    else setTvHelp((x) => !x);
  };
  // the DJ booth: this device is the speaker at once (Steve on Nov 11: a phone everyone shares,
  // mirrored to the TV, "直接开始播放音乐"). The tap wakes the sound (an iPhone allows it only in a
  // tap), and a phone goes full screen and sideways where the browser lets a page (Android)
  const phoneHere = !window.matchMedia("(min-width: 900px) and (hover: hover)").matches;
  const speakHere = () => {
    if (!g) return;
    primeAudio();
    if (phoneHere)
      void document.documentElement
        .requestFullscreen?.({ navigationUI: "hide" })
        .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
        .catch(() => {});
    go({ kind: "tv", game: g.id }, true);
  };
  const where = g?.stage ? `${window.location.host}${g.stage.screen}` : g?.speaker ? `${window.location.host}${g.speaker}` : `${window.location.host}/tv`;
  return (
    // the card's own address (/g/<slug>) is its history entry, so the sheet adds none
    <Sheet open={!!g} onClose={onClose} gel={g?.gel} history={false} label={g ? (lang === "zh" ? g.name.zh : g.name.en) : undefined}>
      {g && Icon && (
        <div className="game-card" style={{ ["--gel" as string]: g.gel }}>
          <div className="game-card-head">
            <span className="game-card-icon" aria-hidden="true">
              <Icon size={34} strokeWidth={1.8} />
            </span>
            <div className="game-card-names">
              <h2 className={`game-card-title ${lang === "zh" ? "is-zh" : ""}`}>{lang === "zh" ? g.name.zh : g.name.en}</h2>
              <p className="game-card-sub">{lang === "zh" ? g.name.en : g.name.zh}</p>
            </div>
          </div>
          <p className="game-card-how">{tr(custom && g.howCustom ? g.howCustom : g.how)}</p>
          <p className="game-card-meta">
            {g.minPlayers === g.maxPlayers ? ui("playersExactly", { n: g.minPlayers }) : ui("playersRange", { min: g.minPlayers, max: g.maxPlayers })}
          </p>

          {g.ready && g.stage ? (
            // on its own Worker (一起跳, 抓紧了): a TV or computer is the stage, phones join it there; the
            // stage can be this device mirrored to the TV (`mirror`). A game that also plays on phones
            // alone (抓紧了, `phone`) puts that first on a phone
            <div className="game-card-modes">
              {g.stage.phone && phoneHere && (
                <button type="button" className="mode-btn mode-primary" onClick={() => window.location.assign(g.stage!.phone!.url)}>
                  <RadioTower size={22} />
                  <span>
                    <strong>{zh ? "用手机玩" : "Play on phones"}</strong>
                    <small>{tr(g.stage.phone.note)}</small>
                  </span>
                </button>
              )}
              <button type="button" className={g.stage.phone && phoneHere ? "mode-btn" : "mode-btn mode-primary"} onClick={bigScreen} aria-expanded={tvHelp}>
                <Tv size={22} />
                <span>
                  <strong>{g.stage.mirror ? (zh ? "这台手机/电脑投屏电视" : "Mirror this phone or computer to the TV") : zh ? "电视或电脑当舞台" : "A TV or computer is the stage"}</strong>
                  {g.stage.note && <small>{tr(g.stage.note)}</small>}
                </span>
              </button>
              {tvHelp && (
                <div className="mode-help">
                  <p>
                    {g.stage.mirror
                      ? zh
                        ? "把这台手机或电脑投屏到电视（iPhone、iPad、Mac 用 AirPlay），手机横过来，再点下面的按钮。电视上会出二维码，大家用自己的手机扫码加入。"
                        : "Mirror this phone or computer to the TV (AirPlay from an iPhone, iPad or Mac), turn a phone sideways, then tap the button below. A QR code comes up on the TV; everyone scans it with their own phone."
                      : zh
                        ? `在电视或电脑的浏览器里打开 ${where}，点「开始」。屏幕上有二维码，大家扫码进来。`
                        : `On the TV or computer, open ${where} in the browser and press Start. A QR code comes up; everyone scans it to join.`}
                  </p>
                  <button type="button" className="btn btn-ghost btn-block" onClick={() => window.location.assign(g.stage!.screen)}>
                    {g.stage.mirror ? (zh ? "开始当舞台" : "Start the stage") : zh ? "就用这台设备当舞台" : "Use this device as the stage"}
                  </button>
                </div>
              )}
              <button type="button" className="mode-btn" onClick={() => window.location.assign(g.stage!.join)}>
                <Smartphone size={22} />
                <span>
                  <strong>{zh ? "用手机加入" : "Join from your phone"}</strong>
                  <small>{zh ? "舞台已经开了：扫码，或者输大屏上的 4 位房间码" : "The stage is up: scan in, or type the 4-character code on it"}</small>
                </span>
              </button>
            </div>
          ) : g.ready && g.speaker ? (
            // played from a big screen (the DJ booth): this device as the speaker, the music on at
            // once (a phone everyone shares, its screen on the TV; or a computer); or everyone's phone
            <div className="game-card-modes">
              <button type="button" className="mode-btn mode-primary" onClick={speakHere}>
                {phoneHere ? <Smartphone size={22} /> : <Tv size={22} />}
                <span>
                  <strong>{phoneHere ? (zh ? "公用手机（投屏电视）" : "A shared phone (on the TV)") : zh ? "这台电脑当音箱" : "This computer is the speaker"}</strong>
                  <small>
                    {phoneHere
                      ? zh
                        ? "横过来投到电视上，音乐马上开始，在上面点歌"
                        : "Sideways, mirrored to the TV: the music starts, and songs are picked on it"
                      : zh
                        ? "接上电视或音响，音乐马上开始"
                        : "Hook it up to the TV: the music starts at once"}
                  </small>
                </span>
              </button>
              <button type="button" className="mode-btn" onClick={() => onOnline(g.id)}>
                <RadioTower size={22} />
                <span>
                  <strong>{ui("everyonePhone")}</strong>
                  <small>{ui("everyonePhoneHint")}</small>
                </span>
              </button>
            </div>
          ) : g.ready ? (
            <div className="game-card-modes">
              {need > 0 ? (
                // two taps from the board to a running game: no names, numbered seats (names already
                // typed stay, the numbers carry on after them); naming people is the second button
                <>
                  <button type="button" className="mode-btn mode-primary" onClick={() => onQuickStart(g.id)}>
                    <Play size={22} />
                    <span>
                      <strong>{ui("quickStart")}</strong>
                      <small>
                        {need === (g.solo?.min ?? g.minPlayers)
                          ? ui("quickStartHint", { n: quickSeats(g) })
                          : ui("quickStartFill", { k: quickSeats(g) - ((g.solo?.min ?? g.minPlayers) - need) })}
                      </small>
                    </span>
                  </button>
                  <button type="button" className="mode-btn" onClick={onAddPeople}>
                    <UserPlus size={22} />
                    <span>
                      <strong>{ui("addNames")}</strong>
                      <small>{ui("addNamesHint")}</small>
                    </span>
                  </button>
                </>
              ) : (
                <button type="button" className="mode-btn mode-primary" onClick={() => onPlay(g.id)}>
                  <Smartphone size={22} />
                  <span>
                    <strong>{ui("onePhone")}</strong>
                    <small>{g.solo ? tr(g.solo.hint) : ui("onePhoneHint")}</small>
                  </span>
                </button>
              )}
              {/* a game the rooms server can't run yet (一本正经) is one phone only */}
              {(ONLINE_GAMES as readonly string[]).includes(g.id) && (
                <button type="button" className="mode-btn" onClick={() => onOnline(g.id)}>
                  <RadioTower size={22} />
                  <span>
                    <strong>{ui("everyonePhone")}</strong>
                    <small>{ui("everyonePhoneHint")}</small>
                  </span>
                </button>
              )}
              {g.id === "punchline" && (
                <button type="button" className="mode-btn" onClick={bigScreen} aria-expanded={tvHelp}>
                  <Tv size={22} />
                  <span>
                    <strong>{zh ? "电视当大屏幕" : "On a big screen"}</strong>
                    <small>{zh ? "电视或电脑放整场演出，大家用手机写和投票" : "A TV or computer runs the show. Phones write and vote."}</small>
                  </span>
                </button>
              )}
              {/* 戏精大赏: this phone, cast to the TV, is the theatre (the whole show and its music), and doesn't play */}
              {g.id === "drama" && (
                <button type="button" className="mode-btn" onClick={() => go({ kind: "tv", game: g.id }, true)}>
                  <Tv size={22} />
                  <span>
                    <strong>{zh ? "这台手机投屏到电视" : "Cast this phone to the TV"}</strong>
                    <small>{zh ? "横过来投屏，电视放整场戏和配乐，这台手机不参加" : "Turn it sideways and cast it: the TV shows the whole show with its music. This phone doesn't play."}</small>
                  </span>
                </button>
              )}
              {tvHelp && (
                <p className="mode-help">
                  {zh ? `在电视或电脑的浏览器里打开 ${where}，屏幕上会出现二维码，大家扫码入座。` : `On the TV or computer, open ${where} in the browser. A QR code comes up; everyone scans it to sit down.`}
                </p>
              )}
            </div>
          ) : (
            <div className="game-card-soon">
              <p>{ui("soonBody")}</p>
              <button type="button" className="btn btn-primary btn-block" onClick={onWishlist}>
                <Sparkles size={18} />
                {ui("toWishlist")}
              </button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
