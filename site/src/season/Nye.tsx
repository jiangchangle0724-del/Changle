import { Tv, Users } from "lucide-react";
import { useEffect } from "react";
import { HOW } from "../games/how";
import { GAME_BY_ID, type GameMeta } from "../games/registry";
import { t, type Lang } from "../i18n";
import { setLight } from "../lib/motion";
import { back, go, nyeNow } from "../router";
import { usePenaltyText, useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { GameHeader } from "../ui/GameHeader";
import { Countdown } from "./NyeTv";
import { nye, tonight } from "./nyeText";
import { posterCanvas, posterFile, Share } from "./shared";
import "./nye.css";

const kids = [GAME_BY_ID.draw, GAME_BY_ID.postit, GAME_BY_ID.straightface];
const link = "https://changle.ca/nye?from=";

function Pick({ game, small }: { game: GameMeta; small?: boolean }) {
  const { lang, tr, ui } = useStore();
  const { isCustom } = usePenaltyText();
  const how = tr((isCustom && HOW[game.id].custom) || HOW[game.id].how);
  const other = lang === "zh" ? "en" : "zh";
  return (
    <article className={`nye-pick ui-category-${game.category}`}>
      <Art name={game.id} className="nye-icon" />
      <h3>
        {tr(game.name)}
        {!small && <small lang={other === "zh" ? "zh-CN" : "en"}>{game.name[other]}</small>}
      </h3>
      <span className="nye-min">
        <Users aria-hidden="true" />
        <span aria-hidden="true">{game.minPlayers}+</span>
        <span className="ui-visually-hidden">{ui("playersCount", { n: `${game.minPlayers}+` })}</span>
      </span>
      <Button tone="quiet" onClick={() => go({ kind: "home", tab: "party", game: game.id })}>
        {tr(nye.play)}<span className="ui-visually-hidden"> {tr(game.name)}</span>
      </Button>
      {!small && <p title={how}>{how}</p>}
    </article>
  );
}

// The artwork has its own 1080 × 1350 coordinate system. Use the room's ink, light,
// kind colours and typefaces, with enough quiet space around the QR for a phone camera.
async function makePoster(lang: Lang) {
  const now = nyeNow();
  const year = now.getFullYear() + (now.getMonth() === 0 && now.getDate() === 1 ? 0 : 1);
  const { canvas, ctx, qr, token, night } = await posterCanvas(link);
  const gold = token("gel-honey");
  const text = (value: string, x: number, y: number, size: number, color: string, width: number) => {
    ctx.fillStyle = color;
    ctx.font = `800 ${size}px ${token("font-display")}`;
    ctx.fillText(value, x, y, width);
  };
  const light = ctx.createRadialGradient(540, 0, 0, 540, 0, 900);
  light.addColorStop(0, gold);
  light.addColorStop(1, night);
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  // Clock ticks framing the year, with longer marks on each hour.
  ctx.save();
  ctx.translate(540, 595);
  ctx.fillStyle = gold;
  for (let i = -12; i <= 12; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 30);
    ctx.fillRect(-3, -524, 6, i % 5 === 0 ? 50 : 20);
    ctx.restore();
  }
  ctx.restore();
  text(String(year), 540, 370, 204, gold, 710);
  text(t(lang, nye.together), 540, 484, lang === "zh" ? 80 : 42, token("color-text"), 940);
  tonight.forEach((game, i) => {
    const y = 550 + 92 * i;
    ctx.fillStyle = token(`type-${game.category}`);
    ctx.beginPath();
    ctx.roundRect(96, y, 888, 80, 40);
    ctx.fill();
    text(t(lang, game.name), 540, y + 56, 44, night, 800);
  });
  ctx.drawImage(qr, 96, 1052);
  ctx.textAlign = "left";
  text("changle.ca/nye", 400, 1158, 52, gold, 590);
  text(t(lang, nye.scan), 400, 1236, 32, token("color-text"), 590);
  return posterFile(canvas, `changle-${year}.png`);
}

export default function Nye() {
  const { lang, tr, setLang } = useStore();
  useEffect(() => {
    setLight(getComputedStyle(document.documentElement).getPropertyValue("--gel-honey").trim());
  }, []);
  return (
    <div className="nye">
      <GameHeader title={nye.title} lang={lang} onBack={back} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
      <Countdown />
      <section className="nye-five">
        <h2>{tr(nye.five)}</h2>
        {tonight.map((game) => <Pick key={game.id} game={game} />)}
      </section>
      <section className="nye-kids">
        <h2>{tr(nye.kids)}</h2>
        {kids.map((game) => <Pick key={game.id} game={game} small />)}
      </section>
      <div className="nye-tv-link">
        <Button block icon={Tv} onClick={() => go({ kind: "nye", tv: true })}>{tr(nye.tv)}</Button>
        <p>{tr(nye.tvHint)}</p>
      </div>
      <Share link={link} label={nye.poster} makePoster={makePoster} />
    </div>
  );
}
