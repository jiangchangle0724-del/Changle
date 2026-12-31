// How the page looks. It has two moods, the day's and the night's, and takes them from the hour the
// city on the stage is at: paper in the daylight, the site's night once the windows are lit
// (docs/DESIGN.md). The values are changle.ca's own (site/src/styles/tokens.css), copied here because
// this page comes from its own Worker; tests/page.test.ts checks each one still matches the site's.
import { ART } from "./sky";

export const TOKENS: Record<string, string> = {
  "--night": "#0e0c22",
  "--night-2": "#131030",
  "--dusk": "#181633",
  "--dusk-2": "#221f44",
  "--dusk-3": "#2c2955",
  "--line": "#35325a",
  "--line-soft": "rgba(181, 178, 220, 0.14)",
  "--moon": "#f5f4fd",
  "--haze": "#b6b4d0",
  "--fog": "#7f7c9d",
  "--gel-pink": "#ff5fa2",
  "--gel-coral": "#ff6b5e",
  "--gel-tangerine": "#ff8c42",
  "--gel-amber": "#ffb82e",
  "--gel-lemon": "#f5df3b",
  "--gel-lime": "#b6e83a",
  "--gel-mint": "#4be38f",
  "--gel-jade": "#22d3a6",
  "--gel-cyan": "#31b9ff",
  "--gel-violet": "#b072ff",
  "--gel-rose": "#ff9cc5",
  "--gel-honey": "#ffcf6b",
  "--stop": "#ff4d6d",
  "--color-success": "var(--gel-mint)",
  "--color-paper": "#ffffff",
  "--color-scrim": "rgba(6, 5, 18, 0.62)",
  "--font-zh": '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
  "--leading-zh": "1.65",
  "--leading-en": "1.5",
  "--leading-tight": "1.1",
  "--text-xs": "0.75rem",
  "--text-sm": "0.875rem",
  "--text-md": "1rem",
  "--text-lg": "1.125rem",
  "--text-xl": "clamp(1.375rem, 1.2886rem + 0.3738vw, 1.625rem)",
  "--text-2xl": "clamp(1.75rem, 1.6203rem + 0.5607vw, 2.125rem)",
  "--text-3xl": "clamp(2.5rem, 2.3271rem + 0.7477vw, 3rem)",
  "--space-1": "4px",
  "--space-2": "8px",
  "--space-3": "12px",
  "--space-4": "16px",
  "--space-6": "24px",
  "--space-8": "32px",
  "--space-12": "48px",
  "--r-small": "10px",
  "--r-field": "14px",
  "--r-panel": "20px",
  "--r-tile": "24px",
  "--r-sheet": "28px",
  "--r-pill": "999px",
  "--blur-scrim": "blur(6px)",
  "--blur-glass": "blur(16px) saturate(1.2)",
  "--shadow-sheet": "0 -20px 60px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06)",
  "--dur-enter": "200ms",
  "--dur-exit": "150ms",
  "--dur-emphasis": "400ms",
  "--ease-out": "cubic-bezier(0.16, 1, 0.3, 1)",
  "--ease-pop": "cubic-bezier(0.34, 1.56, 0.64, 1)",
  "--motion-shift": "12px",
  "--icon-sm": "24px",
  "--tap": "44px",
  "--tap-crowded": "48px",
  "--page-max": "560px",
};

const mix = (a: string, k: number, b: string) => `color-mix(in oklab,${a} ${k}%,${b})`;
/** What a toy stands on: a soft shadow drawn as a gradient. (Not filter:drop-shadow: iPhones draw one in software, every time what it's on is drawn; thirteen tickets with two each took 250 MB and most of the first second.) */
const GROUND = "radial-gradient(closest-side,rgba(14,12,34,.34),rgba(14,12,34,.13) 62%,transparent)";

/** The day's colours and the night's, by role: everything below reads these. */
const DAY = `
--bg:${mix("var(--gel-honey)", 7, "var(--color-paper)")};
--surface:var(--color-paper);
--raised:${mix("var(--night)", 6, "var(--color-paper)")};
--ink:var(--night);
--ink-2:${mix("var(--night)", 66, "var(--color-paper)")};
--ink-3:${mix("var(--night)", 57, "var(--color-paper)")};
--hair:${mix("var(--night)", 12, "transparent")};
--gel-ink:${mix("var(--gel-amber)", 50, "var(--night)")};
--ok-ink:${mix("var(--gel-mint)", 46, "var(--night)")};
--ok-bg:${mix("var(--gel-mint)", 34, "var(--color-paper)")};
--bad-ink:${mix("var(--stop)", 70, "var(--night)")};
--heart:${mix("var(--stop)", 88, "var(--night)")};
--glass:${mix("var(--color-paper)", 80, "transparent")};
--glass-2:${mix("var(--color-paper)", 91, "transparent")};
--on-sky:var(--night);
--scrim:${mix("var(--night)", 46, "transparent")};
--lift:0 0 0 .5px ${mix("var(--night)", 9, "transparent")},0 1px 2px ${mix("var(--night)", 6, "transparent")},0 14px 30px -14px ${mix("var(--night)", 30, "transparent")};
--lift-2:0 0 0 .5px ${mix("var(--night)", 9, "transparent")},0 2px 4px ${mix("var(--night)", 8, "transparent")},0 22px 44px -16px ${mix("var(--night)", 40, "transparent")};
color-scheme:light;`;
const NIGHT = `
--bg:var(--night);
--surface:var(--dusk-2);
--raised:var(--dusk-3);
--ink:var(--moon);
--ink-2:var(--haze);
--ink-3:var(--fog);
--hair:var(--line-soft);
--gel-ink:var(--gel-amber);
--ok-ink:var(--gel-mint);
--ok-bg:${mix("var(--gel-mint)", 22, "var(--dusk-2)")};
--bad-ink:var(--gel-rose);
--heart:var(--stop);
--glass:${mix("var(--dusk-2)", 84, "transparent")};
--glass-2:${mix("var(--dusk-2)", 93, "transparent")};
--on-sky:var(--moon);
--scrim:var(--color-scrim);
--lift:0 14px 34px -14px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.07),inset 0 0 0 1px var(--line-soft);
--lift-2:0 24px 50px -16px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.09),inset 0 0 0 1px var(--line-soft);
color-scheme:dark;`;

/** Each kind's own light: behind its toy where there's no picture. */
const KIND: Record<string, string> = { all: "amber", concerts: "pink", shows: "coral", nightlife: "violet", food: "tangerine", outdoors: "jade", arts: "honey", festivals: "rose", family: "cyan", social: "lime", career: "lemon", free: "mint" };

const RAW = `
@font-face{font-family:"Unbounded N";src:url(${ART}/font/unbounded-n.woff2) format("woff2");font-weight:600 800;font-display:swap;unicode-range:U+0020-0040,U+00B0,U+00D7,U+2013,U+0041,U+004D,U+0050,U+0061,U+006D,U+0070}
:root{${Object.entries(TOKENS)
  .map(([k, v]) => `${k}:${v}`)
  .join(";")};--leading:var(--leading-zh);--safe-t:env(safe-area-inset-top,0px);--safe-b:env(safe-area-inset-bottom,0px);
--num:"Unbounded N",ui-rounded,"SF Pro Rounded",system-ui,sans-serif;--round:ui-rounded,"SF Pro Rounded",-apple-system,system-ui,var(--font-zh);
--stage:clamp(262px,100svh - 346px,480px);--gutter:var(--space-4);${DAY}}
:root:lang(en){--leading:var(--leading-en)}
:root[data-sky=night]{${NIGHT}}
*{box-sizing:border-box;touch-action:manipulation}
html{background:var(--sky-top,var(--bg));-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent;scroll-padding-top:calc(var(--safe-t) + 72px)}
html,body{overflow-x:clip}
body{margin:0;min-height:100dvh;background:var(--bg);color:var(--ink);font:400 var(--text-md)/var(--leading) -apple-system,BlinkMacSystemFont,system-ui,"Segoe UI",Roboto,var(--font-zh);text-autospace:normal;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
input{-webkit-user-select:text;user-select:text;font:inherit;font-size:max(16px,1em);color:inherit}
h1,h2,h3,p,ul,ol,figure{margin:0;padding:0}ul,ol{list-style:none}
a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer}
img{display:block;-webkit-user-drag:none}
svg{width:1em;height:1em;flex:none}
summary{list-style:none;cursor:pointer}summary::-webkit-details-marker{display:none}
[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--gel-ink);outline-offset:2px;border-radius:var(--r-small)}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.wx{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}.wx svg{font-size:1.15em}
/* the day's colours into the night's: the grounds go over a third of a second, the words at once, halfway: never dark on dark */
body.theming{transition:background-color .32s linear,color 0s .16s}
.theming :is(.deck .tk-body,.dock,.top .round,.top .hall,.when,.when-pill,.pill){transition:background-color .32s linear}
.theming :is(.tk-when,.tk-when small,.tk-when i,.tk-where,.deck .save,.dk,.dk[aria-current] svg,.want-a small,.pill svg,.list-h p,.clear,.ev-when,.ev-where){transition:color 0s .16s}
.theming :is(.free,.price,.flag,.when a[aria-current],.want-a[aria-current] span){transition:background-color .32s linear,color 0s .16s}

/* ---- the top: back, when, the other language. Over the sky; glass once the list slides under it */
.top{position:fixed;inset:0 0 auto;z-index:30;display:flex;align-items:center;gap:var(--space-2);padding:calc(var(--safe-t) + 8px) max(var(--space-3),50vw - 296px) 8px;color:var(--ink)}
.top::before{content:"";position:absolute;inset:0;background:var(--glass);-webkit-backdrop-filter:${TOKENS["--blur-glass"]};backdrop-filter:var(--blur-glass);box-shadow:0 .5px 0 var(--hair);opacity:0;transition:opacity var(--dur-enter);z-index:-1;pointer-events:none}
.top.solid::before{opacity:1}
.round{flex:none;display:grid;place-items:center;width:var(--tap);height:var(--tap);border-radius:var(--r-pill);background:var(--glass);box-shadow:var(--lift);font-size:20px;font-weight:700}
.round.lang{font-size:var(--text-sm)}
.hall{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-1);height:var(--tap);padding:0 var(--space-3) 0 10px;border-radius:var(--r-pill);background:var(--glass);box-shadow:var(--lift);font-weight:800;font-size:var(--text-sm);white-space:nowrap}.hall svg{width:20px;height:20px}
@media (max-width:374px){.hall{width:var(--tap);padding:0}.hall span{display:none}}@media (max-width:429px){:lang(en) .hall{width:var(--tap);padding:0}:lang(en) .hall span{display:none}.top:has(.when-cal[aria-current]) .hall{width:var(--tap);padding:0}.top:has(.when-cal[aria-current]) .hall span{display:none}}
.when{position:relative;flex:1;min-width:0;display:flex;height:var(--tap);padding:4px;border-radius:var(--r-pill);background:var(--glass);box-shadow:var(--lift);isolation:isolate}
.when a{flex:1 1 auto;display:grid;place-items:center;min-width:52px;height:100%;padding:0 8px;border-radius:var(--r-pill);font-weight:650;font-size:var(--text-sm);line-height:1.2;white-space:nowrap;position:relative}
.when a::after{content:"";position:absolute;inset:-4px 0}
:lang(en) .when a{min-width:0;padding:0 5px;font-size:.8125rem;letter-spacing:-.01em}
.when a[aria-current]{background:var(--ink);color:var(--bg)}
.when.on a[aria-current]{background:none}
.when a.when-cal{min-width:var(--tap);font-size:18px;flex:0 0 auto}.when-cal[aria-current]{font-size:var(--text-sm)!important}
@media (max-width:379px){:lang(en) .when a{padding:0 3px;font-size:var(--text-xs)}:lang(en) .when-cal[aria-current]{font-size:var(--text-xs)!important}}
@media (max-width:359px){.top{gap:6px;padding-left:8px;padding-right:8px}:lang(en) .when a.when-cal{min-width:36px}}
.when-pill{position:absolute;top:4px;bottom:4px;left:0;width:0;border-radius:var(--r-pill);background:var(--ink);z-index:-1;transform-origin:0 50%}
.top.solid .round,.top.solid .hall,.top.solid .when{box-shadow:none;background:var(--raised)}

/* ---- the stage: the sky, the city on its lazy Susan, the hour */
main{position:relative}
.stage{position:relative;height:var(--stage);max-width:100%;overflow:visible;isolation:isolate;touch-action:pan-y;cursor:grab}
.stage.held{cursor:grabbing}
.sky,.sky2{position:absolute;inset:0 0 -120px;z-index:-3;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}
.sky-in{position:absolute;inset:0;overflow:hidden}
.stars{position:absolute;inset:0 0 40%;opacity:0;background-image:radial-gradient(1.2px 1.2px at 12% 22%,#fff,transparent),radial-gradient(1px 1px at 22% 58%,#fff,transparent),radial-gradient(1.6px 1.6px at 31% 14%,#ffe9b8,transparent),radial-gradient(1px 1px at 42% 38%,#fff,transparent),radial-gradient(1.3px 1.3px at 52% 10%,#fff,transparent),radial-gradient(1px 1px at 63% 30%,#cfd4ff,transparent),radial-gradient(1.7px 1.7px at 71% 12%,#fff,transparent),radial-gradient(1px 1px at 79% 46%,#fff,transparent),radial-gradient(1.4px 1.4px at 88% 24%,#ffd9ec,transparent),radial-gradient(1px 1px at 95% 52%,#fff,transparent),radial-gradient(1px 1px at 5% 48%,#fff,transparent),radial-gradient(1px 1px at 17% 8%,#fff,transparent)}
.orb{position:absolute;left:0;top:0;width:92px;height:92px;margin:-46px 0 0 -46px;will-change:transform;opacity:0}
.cloud{position:absolute;left:0;top:0;will-change:transform;opacity:0}
.cloud img{animation:drift 26s steps(72) infinite alternate}
.cloud:nth-child(2n) img{animation-duration:34s;animation-direction:alternate-reverse}
@keyframes drift{from{transform:translateX(-10px)}to{transform:translateX(14px)}}
.table{position:absolute;left:50%;bottom:0;width:calc(var(--stage)*1.33);aspect-ratio:10/7;transform:translateX(-50%);pointer-events:none}
.table img.still,.table canvas{position:absolute;inset:0;width:100%;height:100%}
.table canvas{opacity:0}.table.live canvas{opacity:1}.table.live:not(.rested) img.still{opacity:0}
.fall{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.walker{position:absolute;left:50%;top:74.6%;width:22%;aspect-ratio:1;pointer-events:none;transform:translate(-50%,-83.5%)}
.walker i{display:block;width:100%;height:100%;background:0 0/1000% 100% no-repeat;transform-origin:50% 84%}
.pinned{position:absolute;left:0;top:0;width:52px;height:60px;margin:-58px 0 0 -26px;pointer-events:none;will-change:transform}
.pinned img{width:52px;height:52px;filter:drop-shadow(0 3px 3px rgba(14,12,34,.35))}
.pinned::after{content:"";position:absolute;left:50%;bottom:0;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:var(--gel-amber);box-shadow:0 0 0 2px var(--color-paper),0 0 14px 3px var(--gel-amber)}
.hour{position:absolute;left:18px;top:calc(var(--safe-t) + 66px);color:var(--on-sky);pointer-events:none;z-index:2;max-width:60%;text-shadow:0 0 14px var(--sky-top),0 0 4px var(--sky-top)}
.hour::before{content:"";position:absolute;inset:-28px -8px -22px -48px;z-index:-1;background:radial-gradient(closest-side,${mix("var(--sky-top)", 66, "transparent")} 36%,transparent)}
.hour p{font-size:var(--text-sm);font-weight:650;line-height:1.35;white-space:nowrap}.hour .where{display:flex;align-items:center;gap:5px}
.hour .t{display:flex;align-items:baseline;gap:6px;font-size:var(--text-md);font-weight:750}
.hour .t b{font:700 clamp(2.125rem,10vw,2.75rem)/1.1 var(--num);letter-spacing:-.045em;font-variant-numeric:tabular-nums}
.hint{position:absolute;left:50%;bottom:46%;z-index:3;transform:translateX(-50%);transform-origin:50% 118%;padding:9px 16px;border-radius:18px;background:var(--color-paper);color:var(--night);font-size:var(--text-md);font-weight:700;line-height:1.35;white-space:nowrap;pointer-events:none;opacity:0;box-shadow:0 8px 22px rgba(14,12,34,.3)}
.hint::after{content:"";position:absolute;left:50%;top:calc(100% - 7px);width:16px;height:16px;margin-left:-8px;background:inherit;border-radius:0 0 5px 0;rotate:45deg;scale:.8 1}
@media (max-height:655px) and (max-width:759px){.hint{left:auto;right:14px;transform:none;transform-origin:20px 118%}.hint span{display:block}.hint::after{left:24px}}
.edge{position:absolute;top:44%;z-index:3;padding:8px 14px;border-radius:var(--r-pill);background:var(--gel-amber);color:var(--night);font-weight:700;font-size:var(--text-sm);opacity:0;pointer-events:none;white-space:nowrap}
.edge.next{right:12px}.edge.prev{left:12px}

/* ---- the deck: tickets, each at its hour: the poster, a tear line, the stub */
.deck{position:relative;z-index:2;margin:-10px 0 -11px}
.deck ol{--w:min(100vw - 68px,344px);display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;padding:6px calc(50% - var(--w)/2) 44px;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none;touch-action:pan-x pan-y}
.deck ol::-webkit-scrollbar{display:none}
.deck.loose ol{scroll-snap-type:none}
.tk{--p:clamp(108px,100svh - 448px,152px);position:relative;flex:none;width:var(--w,344px);min-width:0;height:calc(var(--p) + 106px);scroll-snap-align:center;scroll-snap-stop:always;transform-origin:50% 40%}
.tk-a{display:flex;flex-direction:column;height:100%;border-radius:var(--r-tile);box-shadow:0 1px 1px rgba(14,12,34,.14),0 12px 20px rgba(14,12,34,.2);transition:scale var(--dur-exit) var(--ease-out)}
.tk-a:active{scale:.975}
.tk-pic,.tk-body{background-color:var(--surface)}
.tk-pic{position:relative;flex:0 0 var(--p);border-radius:var(--r-tile) var(--r-tile) 0 0;overflow:hidden;-webkit-mask:radial-gradient(circle 9px at 0 100%,transparent 8.5px,#000 9px) 0 0/51% 100% no-repeat,radial-gradient(circle 9px at 100% 100%,transparent 8.5px,#000 9px) 100% 0/50% 100% no-repeat;mask:radial-gradient(circle 9px at 0 100%,transparent 8.5px,#000 9px) 0 0/51% 100% no-repeat,radial-gradient(circle 9px at 100% 100%,transparent 8.5px,#000 9px) 100% 0/50% 100% no-repeat}
.tk-pic img{width:100%;height:100%;object-fit:cover;object-position:50% 35%}
.tk-body{flex:1;min-width:0;display:flex;flex-direction:column;padding:11px 58px 10px 18px;border-radius:0 0 var(--r-tile) var(--r-tile);-webkit-mask:radial-gradient(circle 9px at 0 0,transparent 8.5px,#000 9px) 0 0/51% 100% no-repeat,radial-gradient(circle 9px at 100% 0,transparent 8.5px,#000 9px) 100% 0/50% 100% no-repeat;mask:radial-gradient(circle 9px at 0 0,transparent 8.5px,#000 9px) 0 0/51% 100% no-repeat,radial-gradient(circle 9px at 100% 0,transparent 8.5px,#000 9px) 100% 0/50% 100% no-repeat;background-image:linear-gradient(90deg,var(--hair) 55%,transparent 0);background-size:9px 1.5px;background-repeat:repeat-x;background-position:14px 0;background-clip:padding-box}
.tk>.toy{position:absolute;right:12px;top:calc(var(--p) - 34px);width:54px;height:54px;filter:drop-shadow(0 3px 4px rgba(14,12,34,.32));pointer-events:none}
.tk-when{display:flex;align-items:baseline;gap:7px;font-size:var(--text-sm);line-height:1.35;white-space:nowrap;color:var(--gel-ink)}
.tk-when b{font-weight:750}.tk-when small,.ev-when small{color:var(--ink-2);font-size:var(--text-xs);font-weight:500;overflow:hidden;text-overflow:ellipsis}
i{font-style:normal}
.tk-when i,.ev-when i,.fact i{color:var(--bad-ink);font-weight:700}
.tk-name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:1.0625rem;font-weight:750;line-height:1.3;margin-top:1px;overflow-wrap:anywhere}
.tk-where{color:var(--ink-2);font-size:var(--text-sm);line-height:1.4;margin-top:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.free,.price,.flag,.picked{display:inline-flex;align-items:center;padding:1px 8px;border-radius:var(--r-pill);font-size:var(--text-xs);font-weight:700;line-height:1.5}
.free{background:var(--ok-bg);color:var(--ok-ink)}.price{background:var(--raised);color:var(--ink-2)}
.flag{background:var(--stop);color:var(--night)}.picked{background:var(--gel-amber);color:var(--night)}
.save{position:absolute;right:8px;bottom:8px;display:grid;place-items:center;width:var(--tap);height:var(--tap);border-radius:var(--r-pill);font-size:22px;color:var(--ink-3)}
html:not(.js) .save,html:not(.js) .save-big,html:not(.js) [data-do],html:not(.js) .dk-roll,html:not(.js) [data-go=mine]{display:none}
html:not(.js) .dock{grid-template-columns:repeat(3,1fr)}
.save svg{transition:scale var(--dur-enter) var(--ease-pop)}.save:active svg{scale:.8}
.tk .save{width:var(--tap-crowded);height:var(--tap-crowded);right:6px;bottom:6px}
.none{display:grid;justify-items:center;gap:6px;padding:26px 0 10px;text-align:center;color:var(--ink-2)}.none p{text-wrap:balance}.none .btn{background:var(--gel-amber);color:var(--night)}
.blank{display:grid;justify-items:center;align-content:center;gap:2px;height:100%;padding:10px 16px;border-radius:var(--r-tile);border:2px dashed ${mix("var(--ink)", 26, "transparent")};background:${mix("var(--bg)", 72, "transparent")};text-align:center}
.blank img{width:auto;height:calc(var(--p) - 22px);aspect-ratio:1;margin:-6px 0 -4px}.blank p{font-weight:750;line-height:1.4}.blank .btn{margin-top:8px;background:var(--gel-amber);color:var(--night)}
.save[aria-pressed=true]{color:var(--heart)}.save[aria-pressed=true] svg{fill:currentColor}
.no-pic{display:grid;place-items:center}
${Object.entries(KIND)
  .map(([k, g]) => `.k-${k}{--k:var(--gel-${g})}`)
  .join("")}
.no-pic,.hero{--lit:radial-gradient(120% 90% at 30% 15%,${mix("var(--k)", 34, "var(--color-paper)")},${mix("var(--k)", 78, "var(--color-paper)")});background:var(--lit)}
.no-pic{background:${GROUND} 50% 92%/62% 15% no-repeat,var(--lit)}.tk-pic.no-pic{background:${GROUND} 50% 98%/min(38%,128px) 15px no-repeat,var(--lit)}
.no-pic .toy{width:74%;height:auto;aspect-ratio:1;object-fit:contain}.tk-pic.no-pic .toy{width:auto;height:calc(var(--p)*.9)}

/* ---- what kind: toys to pick from */
.wrap{max-width:var(--page-max);margin:0 auto;padding:0 var(--gutter)}
/* (over the sky's last fade, when there are no tickets between them) */
.want{position:relative;z-index:1;padding-top:2px}
.want h2{font-size:var(--text-xl);font-weight:800;line-height:1.25;letter-spacing:-.01em}
.want ul{display:flex;gap:2px;overflow-x:auto;margin:4px calc(var(--gutter)*-1) 0;padding:6px calc(var(--gutter) - 6px) 4px;scrollbar-width:none;scroll-snap-type:x proximity;overscroll-behavior-x:contain;scroll-padding:0 var(--gutter);touch-action:pan-x pan-y}
.want ul::-webkit-scrollbar{display:none}
.want-a{position:relative;display:flex;flex-direction:column;align-items:center;width:78px;padding:4px 0 6px;border-radius:var(--r-panel);font-size:var(--text-sm);font-weight:650;line-height:1.35;text-align:center;scroll-snap-align:start}
.want-a::before{content:"";position:absolute;left:50%;top:61px;width:52px;height:12px;margin-left:-26px;background:${GROUND};transition:opacity var(--dur-enter)}
.want-a .toy{position:relative;width:64px;height:64px;transition:translate var(--dur-emphasis) var(--ease-pop),scale var(--dur-emphasis) var(--ease-pop),opacity var(--dur-enter)}
.want-a:active .toy{scale:.88}
.want-a small{color:var(--ink-3);font:600 var(--text-xs)/1.3 var(--round)}
.want.on .want-a:not([aria-current]) .toy{opacity:.5;scale:.9}.want.on .want-a:not([aria-current])::before{opacity:.4}
.want-a[aria-current] .toy{translate:0 -4px;scale:1.1}
.want-a[aria-current] span{background:var(--ink);color:var(--bg);border-radius:var(--r-pill);padding:0 9px;white-space:nowrap}
.pills{display:flex;gap:8px;overflow-x:auto;margin:6px calc(var(--gutter)*-1) 0;padding:4px var(--gutter);scrollbar-width:none;touch-action:pan-x pan-y}
.pills::-webkit-scrollbar{display:none}
.pill{flex:none;display:inline-flex;align-items:center;gap:6px;height:var(--tap);padding:0 15px;border-radius:var(--r-pill);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair);font-size:var(--text-sm);font-weight:650;white-space:nowrap}
.pill svg{font-size:17px;color:var(--gel-ink)}
.pill[aria-current],.pill[aria-pressed=true]{background:var(--ink);color:var(--bg);box-shadow:none}.pill[aria-current] svg,.pill[aria-pressed=true] svg{color:var(--gel-amber)}
.pill:active,.btn:active,.act:active,.round:active,.hall:active,.area:active,.dg:active{scale:.96}
.pill,.btn,.act,.round,.hall,.area,.dg{transition:scale var(--dur-exit) var(--ease-out)}

/* ---- the list */
.list{padding-top:18px}
.list-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px}
.list-h h2{font-size:var(--text-xl);font-weight:800;line-height:1.3;letter-spacing:-.01em}
.list-h p{display:flex;flex-wrap:wrap;align-items:center;gap:0 10px;color:var(--ink-2);font-size:var(--text-sm)}
.clear{color:var(--gel-ink);font-weight:700;padding:12px 6px;margin:-12px 0}
.day-h{display:flex;align-items:baseline;gap:10px;font-size:var(--text-lg);font-weight:800;margin-top:22px}.day-h .wx{color:var(--ink-2);font-size:var(--text-sm);font-weight:500}
.part{margin-top:16px}
.part h3{display:flex;align-items:baseline;gap:6px;color:var(--ink-2);font-size:var(--text-sm);font-weight:700}
.part h3 small{font:600 var(--text-xs)/1 var(--round);color:var(--ink-3)}
.ev{position:relative;content-visibility:auto;contain-intrinsic-size:auto 92px}
.ev+.ev::before{content:"";position:absolute;left:88px;right:0;top:0;height:.5px;background:var(--hair)}
.ev-a{display:flex;align-items:center;gap:14px;min-height:92px;padding:10px 46px 10px 0;transition:opacity var(--dur-exit)}
.ev-a:active{opacity:.62}
.ev-pic{flex:none;width:74px;height:74px;border-radius:var(--r-field);overflow:hidden;background-color:var(--raised)}
.ev-pic img:not(.toy){width:100%;height:100%;object-fit:cover}
.ev-body{display:flex;flex-direction:column;min-width:0;gap:1px}
.ev-when{display:flex;align-items:baseline;gap:7px;font-size:var(--text-sm);line-height:1.35;color:var(--gel-ink);white-space:nowrap}.ev-when b{font-weight:750}.ev-when i{font-size:var(--text-xs)}
.ev-name{font-weight:700;line-height:1.35;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.ev-where{display:block;color:var(--ink-2);font-size:var(--text-sm);line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:is(.ev-where,.tk-where) :is(.free,.price,.flag){margin-right:7px;vertical-align:1px}
.ev .save{right:-8px;top:50%;bottom:auto;margin-top:-22px}
.many .ev-pic{box-shadow:4px 4px 0 -1px var(--bg),4px 4px 0 0 var(--hair)}
.rest>summary,.btn{display:flex;align-items:center;justify-content:center;gap:6px;min-height:var(--tap-crowded);margin-top:8px;padding:0 20px;border-radius:var(--r-pill);background:var(--raised);font-weight:700;font-size:var(--text-sm)}
.rest[open]>summary{display:none}
.fold{margin-top:14px;border-radius:var(--r-panel);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair)}
.fold>summary{display:flex;align-items:center;gap:12px;min-height:76px;padding:10px 16px 10px 10px}
.fold>summary .toy{width:52px;height:52px}.fold>summary span{flex:1;min-width:0;display:grid;line-height:1.4}.fold>summary b{font-weight:750}.fold>summary small{color:var(--ink-2);font-size:var(--text-sm)}
.fold>summary>svg{font-size:20px;color:var(--ink-3);transition:rotate var(--dur-enter) var(--ease-out)}.fold[open]>summary>svg{rotate:180deg}
.fold>ol{padding:0 12px 6px}
.lasting{margin-top:14px}.lasting h2{font-size:var(--text-lg);font-weight:800}
.shelf{display:flex;gap:12px;overflow-x:auto;margin:8px calc(var(--gutter)*-1) 0;padding:0 var(--gutter) 6px;scrollbar-width:none;scroll-snap-type:x proximity;scroll-padding:0 var(--gutter);touch-action:pan-x pan-y}
.shelf::-webkit-scrollbar{display:none}
.shelf li{position:relative;flex:none;width:164px;scroll-snap-align:start}
.shelf-pic{display:block;height:124px;border-radius:var(--r-panel);overflow:hidden;background-color:var(--raised);margin-bottom:8px;transition:scale var(--dur-exit) var(--ease-out)}
.shelf-pic img:not(.toy){width:100%;height:100%;object-fit:cover}.shelf-a{display:block}.shelf-a:active .shelf-pic{scale:.97}
.shelf-a b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:var(--text-sm);font-weight:700;line-height:1.35}
.shelf-a small{display:block;color:var(--ink-2);font-size:var(--text-xs);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shelf .save{top:4px;right:4px;bottom:auto;color:var(--color-paper);background:radial-gradient(closest-side,rgba(14,12,34,.42),rgba(14,12,34,.26) 45%,transparent)}.shelf .save[aria-pressed=true]{color:var(--stop)}
.note{display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px 14px;border-radius:var(--r-field);background:var(--raised);font-size:var(--text-sm);line-height:1.5}
.fine{color:var(--ink-2);font-size:var(--text-sm);line-height:1.6}.fine a,footer a{text-decoration:underline;text-decoration-color:var(--ink-3);text-underline-offset:3px;padding:8px 2px;margin:-8px 0}
footer{display:grid;gap:12px;margin-top:36px;padding:22px 0 calc(var(--safe-b) + 128px);border-top:.5px solid var(--hair);color:var(--ink-2);font-size:var(--text-sm);line-height:1.7}
footer .from summary{display:flex;align-items:center;gap:6px;min-height:var(--tap);cursor:pointer}footer .from summary svg{font-size:18px;color:var(--ink-3);transition:rotate var(--dur-enter) var(--ease-out)}footer .from[open] summary svg{rotate:90deg}
footer .do{display:grid;gap:8px}
footer .do a,footer .do button{display:flex;align-items:center;gap:10px;min-height:var(--tap-crowded);padding:0 16px;margin:0;border-radius:var(--r-field);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair);color:var(--ink);font-weight:650;text-decoration:none;text-align:left;width:100%}
footer .do svg:first-child{font-size:20px;color:var(--gel-ink)}footer .do svg:last-child:not(:first-child){margin-left:auto;color:var(--ink-3)}

/* ---- the dock */
.dock{position:fixed;z-index:40;left:50%;bottom:calc(var(--safe-b) + 10px);width:min(100% - 24px,408px);height:64px;translate:-50% 0;display:grid;grid-template-columns:1fr 1fr 84px 1fr 1fr;align-items:center;border-radius:var(--r-pill);background:var(--glass-2);-webkit-backdrop-filter:${TOKENS["--blur-glass"]};backdrop-filter:var(--blur-glass);box-shadow:var(--lift-2);padding:0 8px}
.dk{position:relative;display:grid;justify-items:center;align-content:center;gap:1px;height:56px;border-radius:var(--r-tile);color:var(--ink-2);font-size:var(--text-xs);font-weight:650;line-height:1.3}
.dk svg{font-size:24px;transition:scale var(--dur-enter) var(--ease-pop)}.dk:active svg{scale:.84}
.dk[aria-current]{color:var(--ink)}.dk[aria-current] svg{color:var(--gel-ink)}
.dk .n{position:absolute;top:2px;left:calc(50% + 6px);min-width:18px;height:18px;padding:0 5px;border-radius:var(--r-pill);background:var(--stop);color:var(--night);font:750 11px/18px var(--round);text-align:center}
.dk-roll{position:relative;display:grid;justify-items:center;align-content:end;height:64px;padding-bottom:5px;font-size:var(--text-xs);font-weight:750;line-height:1.3}
.dk-roll img{position:absolute;left:50%;bottom:20px;width:68px;height:68px;margin-left:-34px;filter:drop-shadow(0 6px 8px rgba(14,12,34,.34));transition:scale var(--dur-enter) var(--ease-pop),translate var(--dur-enter) var(--ease-pop)}
.dk-roll:active img{scale:.92;translate:0 4px}

/* ---- sheets (the z-index: one that comes open with the page is in the top layer only once the script has put it there) */
dialog.sheet{position:fixed;inset:0;z-index:60;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;color:var(--ink);overflow:hidden;overflow:clip}
dialog.sheet::backdrop{background:none}
.scrim{position:absolute;inset:0;background:var(--scrim);opacity:0}
.panel{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:var(--page-max);max-height:calc(100dvh - var(--safe-t) - 14px);display:flex;flex-direction:column;border-radius:var(--r-sheet) var(--r-sheet) 0 0;background:var(--bg);box-shadow:var(--shadow-sheet);will-change:transform;transform:translateY(100%)}
.panel.full{height:calc(100dvh - var(--safe-t) - 14px)}
.panel::after{content:"";position:absolute;left:0;right:0;top:calc(100% - 1px);height:50vh;background:var(--bg)}
.panel-in{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-bottom:calc(var(--safe-b) + 20px);border-radius:inherit}
.grab{position:absolute;left:50%;top:7px;z-index:3;width:38px;height:5px;margin-left:-19px;border-radius:3px;background:var(--ink-3);opacity:.55;pointer-events:none}
.x{position:absolute;right:12px;top:12px;z-index:4;display:grid;place-items:center;width:var(--tap);height:var(--tap);border-radius:50%;background:var(--glass);font-size:20px;box-shadow:0 1px 6px rgba(14,12,34,.18)}
.x:active{scale:.92}
.panel-h{padding:24px 64px 10px 20px;font-size:var(--text-xl);font-weight:800;line-height:1.3}
.pad{padding:0 20px}

/* one event */
.hero{position:relative;display:grid;place-items:center;min-height:min(46vw,250px);overflow:hidden;border-radius:var(--r-sheet) var(--r-sheet) 0 0}
/* (blurred small and drawn six times as large: a phone blurs a thirty-sixth of it, and nobody can tell) */
.hero-b{position:absolute;left:-48px;top:-48px;width:calc((100% + 96px)/6);height:calc((100% + 96px)/6);scale:6;transform-origin:0 0;object-fit:cover;filter:blur(3.7px) saturate(1.25);opacity:.85}
.hero-i{position:relative;width:100%;height:auto;max-height:min(82vw,360px);object-fit:contain}
.hero .toy{width:auto;height:min(44vw,230px);margin:10px 0;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 14px 18px rgba(14,12,34,.26))}
.one-in{padding:16px 20px 0}
.one-flags{display:flex;gap:6px}.one-flags:empty{display:none}
.one-name{text-spacing-trim:trim-start;font-size:var(--text-2xl);font-weight:800;line-height:1.24;letter-spacing:-.015em;overflow-wrap:anywhere;text-wrap:balance;margin-top:2px}
.one-orig{color:var(--ink-2);font-size:var(--text-sm);line-height:1.45;margin-top:4px}
.one-sum{margin-top:8px;line-height:1.6;color:var(--ink-2)}
.facts{display:grid;margin-top:14px;border-radius:var(--r-panel);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair)}
.fact,.fact>a{display:flex;align-items:center;gap:13px;min-height:64px}
.fact{padding:0 16px}.fact>a{flex:1;min-width:0;margin:0 -16px;padding:0 16px}.fact+.fact{box-shadow:0 -.5px 0 var(--hair)}
.fact svg{font-size:22px;color:var(--gel-ink)}
.fact div{flex:1;min-width:0;padding:9px 0;line-height:1.4}.fact b{display:block;font-weight:700}.fact b span{color:var(--ink-2);font-weight:500;font-size:var(--text-sm)}.fact small{display:block;color:var(--ink-2);font-size:var(--text-sm)}
.free-ink{color:var(--ok-ink)}
.fact em{font-style:normal;flex:none;padding:7px 13px;border-radius:var(--r-pill);background:var(--raised);font-size:var(--text-sm);font-weight:700}
.acts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
.act{display:grid;justify-items:center;align-content:center;gap:4px;min-height:72px;border-radius:var(--r-panel);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair);font-size:var(--text-sm);font-weight:700;line-height:1.3}
.act svg{font-size:23px;color:var(--gel-ink)}
.save-big[aria-pressed=true]{background:var(--gel-amber);color:var(--night);box-shadow:none}.save-big[aria-pressed=true] svg{color:var(--night);fill:currentColor}
.btn.wide{min-height:54px;margin-top:12px;background:var(--gel-amber);color:var(--night);font-size:var(--text-md);width:100%}
.btn svg{font-size:19px}
.meal{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:2px 12px;margin-top:14px;padding:12px 14px 14px;border-radius:var(--r-panel);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair)}
.meal .toy{width:52px;height:52px}.meal h3{font-size:var(--text-md);font-weight:750}.meal p{color:var(--ink-2);font-size:var(--text-sm);line-height:1.45}
.meal-acts{grid-column:1/-1;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px;margin-top:8px}.meal-acts .btn{flex-wrap:wrap;gap:0 7px;margin:0;padding:6px 10px;line-height:1.35}.meal-acts small{color:var(--ink-2);font-size:var(--text-sm);font-weight:500}
.others{margin-top:20px}.others h3{font-size:var(--text-md);font-weight:800}
.others ul{margin-top:6px;border-radius:var(--r-panel);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair)}
.others a{position:relative;display:grid;gap:0 8px;min-height:56px;align-content:center;padding:8px 40px 8px 16px;line-height:1.4}.others li+li a{box-shadow:0 -.5px 0 var(--hair)}
.others b{font-size:var(--text-sm)}.others small{color:var(--ink-2);font-size:var(--text-sm)}.others svg{position:absolute;right:14px;top:50%;margin-top:-10px;font-size:20px;color:var(--ink-3)}
.one .fine{margin-top:16px}
.after{margin-top:26px}

/* the two weeks */
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:0 12px 8px}
.dg-h{text-align:center;color:var(--ink-3);font-size:var(--text-xs);font-weight:700;padding-bottom:2px}
.dg{position:relative;display:grid;justify-items:center;align-content:start;gap:0;height:82px;padding-top:5px;border-radius:var(--r-field);line-height:1.25}
.dg small{height:15px;font-size:10px;font-weight:700;color:var(--gel-ink);white-space:nowrap}
.dg b{font:700 var(--text-lg)/1.25 var(--round)}
.dg-wx{display:inline-flex;align-items:center;gap:1px;color:var(--ink-2);font:600 11px/1.3 var(--round)}.dg-wx svg{font-size:13px}
.dg i{position:absolute;bottom:7px;width:calc(6px + 22px*var(--n));height:4px;border-radius:2px;background:var(--gel-amber);opacity:.9}
.dg.we b{color:var(--gel-ink)}
.dg.named{background:var(--raised)}
.dg[aria-current]{background:var(--ink);color:var(--bg)}.dg[aria-current] :is(b,small,.dg-wx){color:inherit}
.areas{display:grid;gap:8px;padding:0 20px}
.area{display:flex;align-items:center;justify-content:space-between;min-height:54px;padding:0 18px;border-radius:var(--r-field);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair);font-weight:700}
.area small{color:var(--ink-3);font:650 var(--text-sm)/1 var(--round)}.area[aria-current]{background:var(--ink);color:var(--bg);box-shadow:none}

/* search */
.find{position:sticky;top:0;z-index:2;padding:22px 64px 10px 16px;background:var(--bg);border-radius:var(--r-sheet) var(--r-sheet) 0 0}
.find label{position:relative;display:block}
.find svg{position:absolute;left:15px;top:50%;margin-top:-10px;font-size:20px;color:var(--ink-3)}
.find input{width:100%;height:50px;padding:0 16px 0 44px;border:0;border-radius:var(--r-pill);background:var(--surface);box-shadow:inset 0 0 0 1px var(--hair);outline-offset:0;-webkit-appearance:none;appearance:none}
.find input::placeholder{color:var(--ink-3);opacity:1}.find input::-webkit-search-cancel-button{display:none}
.said{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:4px 16px;font-size:var(--text-sm);color:var(--ink-2)}.said:empty{display:none}
.said button,.tries a{display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:0 13px;border-radius:var(--r-pill);background:var(--gel-amber);color:var(--night);font-weight:700;position:relative}
.said button::after{content:"";position:absolute;inset:-4px 0}
.said svg{font-size:14px}
.tries{padding:6px 16px}.tries h3{margin:12px 0 8px;font-size:var(--text-md);font-weight:800}
.tries div{display:flex;flex-wrap:wrap;gap:8px}.tries a{background:var(--surface);color:var(--ink);box-shadow:inset 0 0 0 1px var(--hair);min-height:var(--tap)}
.found{padding:0 16px}

/* saved: the wallet of tickets */
.stub{position:relative;margin:0 16px 12px;border-radius:var(--r-field);box-shadow:0 1px 1px rgba(14,12,34,.12),0 8px 14px rgba(14,12,34,.12)}
.stub a{display:flex;min-height:92px;background:var(--surface);border-radius:var(--r-field);-webkit-mask:radial-gradient(circle 7px at 84px 0,transparent 6.5px,#000 7px) 0 0/100% 51% no-repeat,radial-gradient(circle 7px at 84px 100%,transparent 6.5px,#000 7px) 0 100%/100% 50% no-repeat;mask:radial-gradient(circle 7px at 84px 0,transparent 6.5px,#000 7px) 0 0/100% 51% no-repeat,radial-gradient(circle 7px at 84px 100%,transparent 6.5px,#000 7px) 0 100%/100% 50% no-repeat}
.stub-d{flex:0 0 84px;display:grid;place-content:center;justify-items:center;text-align:center;line-height:1.15;background:linear-gradient(var(--hair) 55%,transparent 0) 100% 3px/1.5px 9px repeat-y}
.stub-d b{font:700 1.75rem/1.1 var(--num);letter-spacing:-.05em}.stub-d small{font-size:var(--text-xs);font-weight:700;color:var(--gel-ink)}
.stub-b{flex:1;min-width:0;display:grid;align-content:center;padding:12px 48px 12px 18px;line-height:1.4}
.stub-b b{font-weight:750;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.stub-b small{color:var(--ink-2);font-size:var(--text-sm);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stub-b i{color:var(--bad-ink);font-weight:700;font-size:var(--text-sm)}
.stub .rm{position:absolute;right:4px;top:50%;margin-top:-22px;display:grid;place-items:center;width:var(--tap);height:var(--tap);color:var(--ink-3);font-size:18px}
.mine-acts{position:sticky;bottom:0;z-index:2;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:14px 16px 4px;background:linear-gradient(transparent,var(--bg) 14px)}.mine-acts .btn{margin:0;padding:0 10px}.mine-acts .btn.main{grid-column:1/-1;background:var(--gel-amber);color:var(--night);min-height:54px;font-size:var(--text-md)}
.empty-mine{display:grid;justify-items:center;gap:4px;padding:8px 24px 18px;text-align:center;color:var(--ink-2)}.empty-mine :is(b,h2){color:var(--ink);font-size:var(--text-lg);font-weight:800}

/* the die */
.roll{display:grid;justify-items:center;text-align:center;padding:26px 16px 8px}
.roll h2{font-size:var(--text-xl);font-weight:800}
.moods{display:flex;gap:4px;justify-content:center;margin-top:8px;width:100%}
.mood{flex:1 1 0;max-width:78px;display:grid;justify-items:center;padding:6px 0;border-radius:var(--r-panel);font-size:var(--text-sm);font-weight:650;line-height:1.3;white-space:nowrap}
.mood .toy{width:52px;height:52px;transition:scale var(--dur-emphasis) var(--ease-pop),opacity var(--dur-enter)}
.mood[aria-pressed=false] .toy{opacity:.55;scale:.86}.mood[aria-pressed=true]{background:var(--raised)}
.ring{position:relative;width:min(78vw,300px);height:min(56vw,216px);margin:2px 0 0}
.die{position:absolute;left:50%;bottom:4px;width:180px;height:180px;margin-left:-90px;background:0 0/1200% 100% no-repeat}
.die-shade{position:absolute;left:50%;bottom:6px;width:110px;height:16px;margin-left:-55px;border-radius:50%;background:radial-gradient(closest-side,rgba(14,12,34,.34),transparent)}
.ring{transition:height .28s var(--ease-out)}.die{transform-origin:50% 100%;transition:scale .28s var(--ease-out)}.roll.done .ring{height:118px}.roll.done .die{scale:.64}.roll.done .die-shade{scale:.7}
.roll .btn{min-width:210px}.roll .btn.main{background:var(--gel-amber);color:var(--night);min-height:56px;font-size:var(--text-lg)}
.won{width:100%;display:grid;justify-items:center;gap:10px}.won .tk{width:min(84vw,340px);flex:none;text-align:left}
.won p{font-weight:750;font-size:var(--text-lg)}
.won-acts{display:flex;gap:10px}.won-acts .btn{min-width:0;margin:0}

/* the map */
.mapsheet .panel{max-width:none;height:100dvh;max-height:none;border-radius:0}
.map{position:absolute;inset:0;background:var(--raised);z-index:0}
.map .leaflet-tile-pane{filter:saturate(.72) brightness(1.03)}
:root[data-sky=night] .map .leaflet-tile-pane{filter:invert(.91) hue-rotate(188deg) saturate(.55) brightness(.92)}
.map-top{position:absolute;z-index:3;left:12px;right:12px;top:calc(var(--safe-t) + 10px);display:flex;justify-content:space-between;pointer-events:none}.map-top>*{pointer-events:auto}
.map-n{align-self:center;padding:9px 16px;border-radius:var(--r-pill);background:var(--glass);-webkit-backdrop-filter:${TOKENS["--blur-glass"]};backdrop-filter:var(--blur-glass);box-shadow:var(--lift);font-size:var(--text-sm);font-weight:700}
.mp{display:grid;place-items:center;width:46px;height:46px;border-radius:50% 50% 50% 6px;rotate:-45deg;background:var(--surface);box-shadow:0 3px 9px rgba(14,12,34,.34);transition:scale var(--dur-enter) var(--ease-pop)}
.mp img{width:38px;height:38px;rotate:45deg}.mp i{position:absolute;right:-5px;top:-5px;rotate:45deg;min-width:20px;height:20px;padding:0 5px;border-radius:var(--r-pill);background:var(--ink);color:var(--bg);font:750 11px/20px var(--round);text-align:center}
.mp-on .mp{scale:1.28;background:var(--gel-amber)}
.me-dot{width:20px;height:20px;border-radius:50%;background:var(--gel-cyan);border:3px solid var(--color-paper);box-shadow:0 0 0 8px ${mix("var(--gel-cyan)", 26, "transparent")}}
.mapdeck{position:absolute;z-index:3;left:0;right:0;bottom:calc(var(--safe-b) - 14px);margin:0}.mapdeck ol{padding-top:34px;padding-bottom:34px}
.mapdeck .tk{height:118px}.mapdeck .tk-a{flex-direction:row;box-shadow:0 2px 3px rgba(14,12,34,.24),0 12px 22px rgba(14,12,34,.3)}.mapdeck .tk>.toy{display:none}
.mapdeck .tk-pic{flex:0 0 106px;border-radius:var(--r-tile) 0 0 var(--r-tile);-webkit-mask:none;mask:none}.mapdeck .tk-pic.no-pic .toy{width:84%;height:auto}
.mapdeck .tk-body{padding:10px 48px 10px 14px;border-radius:0 var(--r-tile) var(--r-tile) 0;-webkit-mask:none;mask:none;background-image:none}.mapdeck .tk-name{font-size:var(--text-md)}.mapdeck .save{right:2px;bottom:2px}
.leaflet-control-attribution{font-size:10px!important}

/* ---- odds and ends */
.toast{position:fixed;z-index:90;left:50%;bottom:calc(var(--safe-b) + 92px);translate:-50% 12px;max-width:calc(100% - 32px);padding:11px 18px;border-radius:var(--r-pill);background:var(--ink);color:var(--bg);font-size:var(--text-sm);font-weight:650;opacity:0;pointer-events:none;transition:opacity var(--dur-enter),translate var(--dur-enter) var(--ease-out)}
.toast.on{opacity:1;translate:-50% 0}
.lead{margin-top:6px;color:var(--ink-2)}
.page{position:relative;z-index:1;margin-top:-26px;background:var(--bg);border-radius:var(--r-sheet) var(--r-sheet) 0 0}
.page .wrap{padding-top:0}

/* ---- a wide screen: the city stays on the left, the list goes by on the right */
@media (min-width:920px){
:root{--stage:min(64svh,600px);--gutter:var(--space-6)}
.top{padding-inline:var(--space-6)}.when{flex:0 1 420px;margin-inline:auto}
main.two{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);align-items:start}
main.two .left{position:sticky;top:0;height:100dvh;overflow:clip}
main.two .right{padding-top:92px}
main.two .right .wrap{max-width:640px;margin:0}
.want ul{flex-wrap:wrap;overflow:visible}
.sky,.sky2{inset:0 0 -200px}
.dock{left:auto;right:max(24px,calc(23% - 204px));translate:none}
.panel{border-radius:var(--r-sheet);bottom:auto;top:max(4vh,14px);max-height:92dvh}.panel.full{height:92dvh}.panel::after{display:none}
}
@media (hover:hover) and (pointer:fine){
.pill:hover,.act:hover,.area:hover{background:var(--raised)}.pill[aria-current]:hover{background:var(--ink)}
.want-a:hover .toy{translate:0 -3px}.ev-a:hover .ev-name{text-decoration:underline;text-decoration-color:var(--ink-3);text-underline-offset:3px}
.tk-a:hover{translate:0 -2px}
.shelf,.deck ol{scrollbar-width:thin;scrollbar-color:var(--hair) transparent}.shelf::-webkit-scrollbar{display:block;height:8px}
}
@media (prefers-reduced-motion:reduce){
*,*::before,*::after{animation:none!important;transition-duration:0s!important}
}
@media (prefers-reduced-transparency:reduce){:root{--glass:var(--surface)}}
@media print{.dock,.top,.stage{display:none}}
`;

/** Comments and the spaces nobody needs taken out: it goes with every page. */
export const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}");
