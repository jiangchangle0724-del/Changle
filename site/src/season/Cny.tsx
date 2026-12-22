import { Tv, Users } from "lucide-react";
import { useEffect } from "react";
import type { GameMeta } from "../games/registry";
import type { Lang } from "../i18n";
import { setLight } from "../lib/motion";
import { back, go } from "../router";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { GameHeader } from "../ui/GameHeader";
import CnyTv, { Cloud, Countdown, dinner, Lantern, lanternCuts } from "./CnyTv";
import { cny, cnyLink } from "./cnyText";
import { nye } from "./nyeText";
import { posterCanvas, posterFile, Share } from "./shared";
import "./cny.css";

function Pick({ game }: { game: GameMeta }) {
  const { lang, tr, ui, setFamily } = useStore();
  const other = lang === "zh" ? "en" : "zh";
  function openGame() {
    setFamily(true);
    go({ kind: "home", tab: "party", game: game.id });
  }
  return (
    <article className={`cny-pick ui-category-${game.category}`}>
      <Art name={game.id} className="cny-icon" />
      <h3>
        {tr(game.name)}
        <small lang={other === "zh" ? "zh-CN" : "en"}>{game.name[other]}</small>
      </h3>
      <span className="cny-min">
        <Users aria-hidden="true" />
        <span aria-hidden="true">{game.minPlayers}+</span>
        <span className="ui-visually-hidden">{ui("playersCount", { n: `${game.minPlayers}+` })}</span>
      </span>
      <Button tone="quiet" onClick={openGame}>
        {tr(nye.play)}<span className="ui-visually-hidden"> {tr(game.name)}</span>
      </Button>
    </article>
  );
}

// Scallops cut from one strip, stretched to the width of the header.
const edge = "M0 1H360V4" + "q-10 18-20 0".repeat(18) + "Z";

async function makePoster(lang: Lang) {
  const { canvas, ctx, qr, token, night } = await posterCanvas(cnyLink, "cny-ink");
  const red = token("cny-red");
  const gold = token("cny-gold");
  const paper = token("cny-paper");
  const serif = token("cny-serif");
  const other = lang === "zh" ? "en" : "zh";
  const text = (value: string, x: number, y: number, size: number, color: string, width: number, face = serif) => {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px ${face}`;
    ctx.fillText(value, x, y, width);
  };

  ctx.fillStyle = night;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // The frame has twenty cuts along the short edge, twenty-five along the long edge.
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  for (let side = 0; side < 4; side++) {
    const length = side % 2 ? canvas.height : canvas.width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 28);
    for (let x = 0; x < length; x += 54) ctx.quadraticCurveTo(x + 27, 70, x + 54, 28);
    ctx.lineTo(length, 0);
    ctx.fillStyle = red;
    ctx.fill();
    ctx.stroke();
    ctx.translate(length, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.strokeRect(60, 60, 960, 1230);
  for (const x of [278, 540, 802]) {
    ctx.save();
    const scale = x === 540 ? 1.48 : 1.12;
    ctx.translate(x - 52 * scale, 60);
    ctx.scale(scale, scale);
    for (const [color, d] of lanternCuts) {
      ctx.fillStyle = token("cny-" + color);
      ctx.fill(new Path2D(d), "evenodd");
    }
    ctx.restore();
  }
  ctx.textAlign = "center";
  text("2027 羊年", 540, 351, 44, gold, 420);
  text(cny.title[lang], 540, 449, lang === "zh" ? 92 : 80, paper, 868);
  text(cny.title[other], 540, 510, 44, gold, 848);

  // Bilingual menu, one line per game. Keep the QR's white margin clear of the frame.
  const step = 425 / Math.max(1, dinner.length);
  dinner.forEach((game, i) => {
    const y = 548 + step * i;
    ctx.fillStyle = red;
    ctx.fillRect(125, y, 830, 2);
    ctx.textAlign = "left";
    text(game.name.zh, 130, y + 49, 36, paper, 345);
    ctx.textAlign = "right";
    text(game.name.en, 950, y + 49, 35, gold, 465, token("font-text"));
  });
  ctx.fillStyle = red;
  ctx.fillRect(125, 973, 830, 2);
  ctx.drawImage(qr, 125, 1002);
  ctx.textAlign = "left";
  text(cny.scan[lang], 445, 1080, 52, paper, 505);
  text(cny.scan[other], 445, 1140, 36, gold, 505);
  text("changle.ca", 445, 1230, 56, paper, 500, token("font-display"));
  return posterFile(canvas, "changle-cny-2027.png");
}

// Both views use the same clock, artwork and menu. One route chunk for the two screens.
export default function Cny({ tv }: { tv?: boolean }) {
  return tv ? <CnyTv /> : <CnyPhone />;
}

function CnyPhone() {
  const { lang, tr, setLang } = useStore();
  useEffect(() => {
    setLight(getComputedStyle(document.documentElement).getPropertyValue("--cny-red").trim());
  }, []);
  return (
    <div className="cny">
      <div className="cny-hero">
        <div className="cny-canopy"><Cloud /><Lantern /><Lantern /><Lantern /><Cloud /></div>
        <GameHeader title={cny.title} lang={lang} onBack={back} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
        <Countdown />
        <svg className="cny-edge" viewBox="0 0 360 15" preserveAspectRatio="none" aria-hidden="true">
          <path d={edge} fill="var(--cny-red)" stroke="var(--cny-gold)" />
        </svg>
      </div>
      <section>
        <h2>{tr(cny.games)}</h2>
        <p>{tr(cny.family)}</p>
        {dinner.map((game) => <Pick key={game.id} game={game} />)}
      </section>
      <div className="cny-tv-link">
        <Button block tone="quiet" icon={Tv} onClick={() => go({ kind: "cny", tv: true })}>{tr(nye.tv)}</Button>
        <p>{tr(cny.tvHint)}</p>
      </div>
      <Share season="cny" link={cnyLink} label={cny.poster} makePoster={makePoster} />
    </div>
  );
}
