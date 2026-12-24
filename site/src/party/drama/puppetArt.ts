/*
 * 戏精大赏's paper puppets (Dec 21): the cast on stage, drawn the way a toy theatre's are, each piece
 * (body, arms, head) cut out of card with a cream edge and pinned together, dressed for the part. A
 * role's name picks the costume (`lookFor`); the actor's own colour is in the cloth, so a player is
 * the same colour here as everywhere else; the face changes with the scene (`Mood`).
 *
 * Markup strings and no React, so the poster can draw them too. Every puppet stands on a 200 x 260
 * board: feet at 250, shoulders at 140, the head from 34 to 130.
 */

/* ------------------------------------------------------------------ paper and scissors */

/** A cut-out piece: the shapes its cream edge follows, and what's painted on it. */
type Piece = { s: string; a: string };
const CREAM = "#fff4dc";
/** how wide the cream edge is, on the 200-wide board */
const EDGE = 8;

const join = (...xs: (Piece | null | false | undefined)[]): Piece => {
  let s = "";
  let a = "";
  for (const x of xs) {
    if (!x) continue;
    s += x.s;
    a += x.a;
  }
  return { s, a };
};
/** A filled shape. `cut`: it's part of the outline (a hat, a sleeve); without, it's paint (a button). */
const path = (d: string, fill: string, cut = true): Piece => ({ s: cut ? `<path d="${d}"/>` : "", a: `<path d="${d}" fill="${fill}"/>` });
const circ = (cx: number, cy: number, r: number, fill: string, cut = true): Piece => ({ s: cut ? `<circle cx="${cx}" cy="${cy}" r="${r}"/>` : "", a: `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>` });
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, cut = true, turn = 0): Piece => {
  const at = `cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${cx} ${cy})"` : ""}`;
  return { s: cut ? `<ellipse ${at}/>` : "", a: `<ellipse ${at} fill="${fill}"/>` };
};
/** Paint in one line: a seam, a stripe, a string. */
const line = (d: string, stroke: string, w = 3): Piece => ({ s: "", a: `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` });
/** A limb or a strap: a thick line that is part of the outline. */
const limb = (d: string, stroke: string, w: number): Piece => ({ s: `<path d="${d}" fill="none" stroke-width="${w + EDGE}"/>`, a: `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` });
/** The same shape again on the other side of the puppet. */
const flip = (p: Piece): Piece => ({ s: p.s && `<g transform="matrix(-1 0 0 1 200 0)">${p.s}</g>`, a: `<g transform="matrix(-1 0 0 1 200 0)">${p.a}</g>` });
const both = (p: Piece): Piece => join(p, flip(p));

const hex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
/** Two paints mixed: `t` of the second. */
function mix(a: string, b: string, t: number): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => hex(v + (y[i] - v) * t)).join("")}`;
}

/* ------------------------------------------------------------------ paints */

const INK = "#2b1a2a";
const WHITE = "#fffaf0";
const GOLD = "#f2c14e";
const GOLD_D = "#b9801f";
const RED = "#d8323f";
const RED_D = "#96182a";
const NAVY = "#2b3a67";
const STEEL = "#aeb8c9";
const STEEL_D = "#6d7890";

const SKINS = ["#ffe0c4", "#f8cda6", "#e3ab7c", "#b97b52"];
const HAIRS = ["#2a2030", "#3b2526", "#5a3524", "#241c3a", "#7a4326"];
const GREY = "#d9d6de";

/* ------------------------------------------------------------------ what a puppet looks like */

export type Outfit =
  | "tee"
  | "hoodie"
  | "suit"
  | "office"
  | "dress"
  | "cardigan"
  | "vest"
  | "apron"
  | "robe"
  | "gown"
  | "official"
  | "servant"
  | "armor"
  | "coat"
  | "tux"
  | "bride"
  | "glitter"
  | "chef"
  | "uniform"
  | "courier"
  | "trench"
  | "sport"
  | "captain"
  | "vampire"
  | "mummy"
  | "witch"
  | "santa"
  | "kid"
  // (the famous scenes', Dec 24: a kind of clothes each, nobody's in particular)
  | "army"
  | "qipao"
  | "gownman"
  | "hanfu"
  | "jacket"
  | "monk"
  | "space"
  | "robot"
  | "onesie";

export type Top =
  | "short"
  | "messy"
  | "slick"
  | "long"
  | "pony"
  | "bob"
  | "perm"
  | "granny"
  | "grandpa"
  | "buns"
  | "headdress"
  | "emperor"
  | "eunuch"
  | "wusha"
  | "helmet"
  | "toque"
  | "nurse"
  | "cap"
  | "captain"
  | "beret"
  | "band"
  | "moto"
  | "veil"
  | "tophat"
  | "witch"
  | "santa"
  | "vampire"
  | "mummy"
  | "headset"
  | "ballcap"
  | "party"
  | "star"
  | "fieldcap"
  | "peaked"
  | "updo"
  | "scholar"
  | "melon"
  | "straw"
  | "fedora"
  | "flatcap"
  | "monk"
  | "crown"
  | "ears"
  | "robot"
  | "antennae";

export type Extra = "glasses" | "mustache" | "mic" | "camera" | "badge" | "flower" | "pearls" | "scarf" | "tray" | "clipboard" | "lolly" | "fan" | "phone" | "box" | "sword" | "umbrella" | "crutch" | "bags" | "card";

export type Look = {
  outfit: Outfit;
  top: Top;
  extras: Extra[];
  /** the actor's own colour, in the cloth */
  color: string;
  skin: string;
  hair: string;
};

export type Mood = "calm" | "cry" | "laugh" | "angry" | "shy" | "scared" | "love" | "drunk" | "sleepy" | "sly" | "proud" | "sad";

/* ------------------------------------------------------------------ clothes */

type Cloth = { body: Piece; arm: Piece; /** a bigger or smaller stand for the shadow */ wide?: boolean };

const HAND = (skin: string) => circ(52, 193, 10, skin);
/** The left arm: a sleeve hanging from the shoulder, the hand under its cuff. */
const sleeve = (cloth: string, skin: string, cuff?: string, w = 20): Piece => join(HAND(skin), limb("M71 146 L55 184", cloth, w), cuff ? line("M46 180 L64 187", cuff, 5) : null);
/** A robe's wide sleeve. */
const bigSleeve = (cloth: string, trim: string, skin: string): Piece =>
  join(circ(48, 205, 9, skin), path("M66 134 L84 152 L70 204 C66 214 34 210 31 199 Z", cloth), path("M31 199 C34 210 66 214 70 204 L68 196 C62 203 40 200 36 191 Z", trim, false));

const legs = (pants: string, shoe: string): Piece => join(path("M73 188 L99 188 L98 241 L76 241 Z", pants), path("M101 188 L127 188 L124 241 L102 241 Z", pants), path("M69 250 C67 239 78 235 88 236 C96 237 99 243 99 250 Z", shoe), path("M131 250 C133 239 122 235 112 236 C104 237 101 243 101 250 Z", shoe));
const bareLegs = (skin: string, shoe: string): Piece => join(limb("M86 218 L86 238", skin, 12), limb("M114 218 L114 238", skin, 12), path("M71 250 C70 240 79 236 88 237 C96 238 98 244 98 250 Z", shoe), path("M129 250 C130 240 121 236 112 237 C104 238 102 244 102 250 Z", shoe));

const TORSO = "M69 140 C76 127 124 127 131 140 L137 194 C137 203 63 203 63 194 Z";
const ROBE = "M70 138 C78 126 122 126 130 138 L152 238 C153 252 47 252 48 238 Z";
/** the side of a torso away from the light */
const SHADE_T = "M118 130 C126 131 129 135 131 140 L137 194 C137 199 124 201 112 201 C122 180 124 154 118 130 Z";
const SHADE_R = "M118 128 C126 130 129 134 130 138 L152 238 C153 247 128 249 108 249 C124 214 126 166 118 128 Z";
const shade = (d: string): Piece => ({ s: "", a: `<path d="${d}" fill="#2b1030" opacity=".16"/>` });

function cloth(l: Look): Cloth {
  const c = l.color;
  const d = mix(c, "#2b1030", 0.32);
  const lt = mix(c, "#ffffff", 0.45);
  const skin = l.skin;
  switch (l.outfit) {
    case "tee":
      return { body: join(legs("#3f4c7a", WHITE), path(TORSO, c), path("M84 130 C88 142 112 142 116 130 C110 127 90 127 84 130 Z", skin, false), line("M84 130 C88 143 112 143 116 130", d, 3.5), path("M100 156 L104 165 L114 166 L107 173 L109 183 L100 178 L91 183 L93 173 L86 166 L96 165 Z", lt, false), shade(SHADE_T)), arm: join(HAND(skin), limb("M70 146 L55 184", skin, 15), limb("M71 145 L64 163", c, 22)) };
    case "hoodie":
      return { body: join(legs("#3a3550", c), path(TORSO, c), path("M70 138 C74 122 126 122 130 138 C124 148 112 150 100 150 C88 150 76 148 70 138 Z", d), path("M86 134 C90 143 110 143 114 134 C108 130 92 130 86 134 Z", mix(d, "#000000", 0.25), false), line("M92 148 L91 164 M108 148 L109 164", WHITE, 3), path("M78 176 L122 176 L127 196 C127 199 73 199 73 196 Z", d, false), shade(SHADE_T)), arm: sleeve(c, skin, d, 22) };
    case "suit":
      return { body: join(legs("#252a48", "#17131f"), path(TORSO, "#323a63"), path("M88 130 L100 166 L112 130 C106 127 94 127 88 130 Z", WHITE, false), path("M96 136 L104 136 L106 142 L104 168 L100 174 L96 168 L94 142 Z", c, false), path("M88 129 L100 172 L84 158 L76 146 Z", "#262c4e", false), path("M112 129 L100 172 L116 158 L124 146 Z", "#262c4e", false), line("M100 172 L100 200", "#20264a", 2.5), circ(100, 184, 2.6, GOLD, false), path("M112 160 L124 157 L125 163 L114 166 Z", c, false), shade(SHADE_T)), arm: sleeve("#323a63", skin, WHITE) };
    case "office":
      return { body: join(legs("#40406a", "#2a2230"), path(TORSO, mix(c, "#ffffff", 0.55)), path("M86 129 L100 146 L114 129 L120 136 L108 150 L100 146 L92 150 L80 136 Z", WHITE, false), line("M100 148 L100 200", mix(c, "#2b1030", 0.2), 2.5), line("M88 132 C90 156 96 164 100 168 C104 164 110 156 112 132", c, 3.5), path("M90 168 L110 168 L110 190 L90 190 Z", WHITE, false), path("M94 172 L106 172 L106 180 L94 180 Z", c, false), line("M94 185 L106 185", STEEL_D, 2.4), shade(SHADE_T)), arm: sleeve(mix(c, "#ffffff", 0.55), skin, WHITE) };
    case "dress":
      return { body: join(bareLegs(skin, RED), path("M72 138 C80 127 120 127 128 138 L130 172 L150 216 C150 228 50 228 50 216 L70 172 Z", c), path("M84 129 C88 142 112 142 116 129 C110 126 90 126 84 129 Z", skin, false), line("M70 173 C84 178 116 178 130 173", WHITE, 5), line("M58 214 C76 221 124 221 142 214", lt, 4), circ(82, 196, 4, lt, false), circ(104, 202, 4, lt, false), circ(122, 192, 4, lt, false), circ(94, 158, 3, lt, false), circ(110, 156, 3, lt, false), shade("M118 129 C126 131 128 135 128 138 L130 172 L150 216 C150 224 126 226 106 226 C122 200 126 160 118 129 Z")), arm: join(HAND(skin), limb("M70 147 L55 184", skin, 14), limb("M71 145 L66 157", c, 21)) };
    case "cardigan":
      return { body: join(path("M72 188 L128 188 L134 232 C134 238 66 238 66 232 Z", "#6a4a63"), bareLegs("#e9d8c8", "#5b3a4e"), path("M72 186 L128 186 L136 226 C136 233 64 233 64 226 Z", "#7c5674"), path(TORSO, c), path("M90 128 L100 198 L110 128 C104 126 96 126 90 128 Z", "#fff0d8", false), line("M89 129 L98 199 M111 129 L102 199", d, 3), circ(94, 158, 3, GOLD, false), circ(96, 174, 3, GOLD, false), circ(97, 189, 3, GOLD, false), path("M68 186 L132 186 L134 197 L66 197 Z", d, false), shade(SHADE_T)), arm: sleeve(c, skin, d, 22) };
    case "vest":
      return { body: join(legs("#4a4358", "#2a2230"), path(TORSO, WHITE), path("M76 132 L90 130 L100 160 L110 130 L124 132 L134 196 C134 201 66 201 66 196 Z", c, false), line("M100 162 L100 200", d, 2.5), circ(100, 172, 3, GOLD, false), circ(100, 186, 3, GOLD, false), line("M72 180 L86 180 M114 180 L128 180", d, 3), shade(SHADE_T)), arm: sleeve(WHITE, skin, mix(c, "#ffffff", 0.2)) };
    case "apron":
      return { body: join(legs("#56486a", "#7a3b4a"), path(TORSO, c), path("M84 129 C88 141 112 141 116 129 C110 126 90 126 84 129 Z", skin, false), path("M84 150 L116 150 L120 176 L134 214 C134 222 66 222 66 214 L80 176 Z", "#fff1d6"), line("M84 150 L80 134 M116 150 L120 134", "#fff1d6", 5), line("M66 176 L134 176", RED, 5), path("M88 188 L112 188 L112 204 C108 209 92 209 88 204 Z", "#ffd9a8", false), path("M100 156 C104 151 111 155 108 161 L100 169 L92 161 C89 155 96 151 100 156 Z", RED, false), shade(SHADE_T)), arm: sleeve(c, skin, lt, 21) };
    case "robe":
      return { wide: true, body: join(path(ROBE, "#f4b62c"), path("M50 230 C70 240 130 240 150 230 L152 238 C153 252 47 252 48 238 Z", c, false), line("M54 224 C74 233 126 233 146 224", RED, 4), path("M84 128 L100 152 L116 128 L124 131 L104 166 L104 249 L96 249 L96 166 L76 131 Z", RED, false), path("M58 178 L142 178 L144 190 L56 190 Z", c, false), circ(100, 184, 9, GOLD_D, false), circ(100, 184, 5.5, "#58d6a8", false), circ(76, 214, 10, "#ffe08a", false), line("M70 214 C74 206 82 208 81 214 C80 220 74 219 75 214", RED, 2.6), circ(124, 214, 10, "#ffe08a", false), line("M118 214 C122 206 130 208 129 214 C128 220 122 219 123 214", RED, 2.6), shade(SHADE_R)), arm: bigSleeve("#f4b62c", RED, skin) };
    case "gown":
      return { wide: true, body: join(path(ROBE, c), path("M50 230 C70 240 130 240 150 230 L152 238 C153 252 47 252 48 238 Z", GOLD, false), path("M82 128 L100 158 L118 128 L128 133 L106 172 L106 249 L94 249 L94 172 L72 133 Z", lt, false), path("M60 174 L140 174 L142 190 L58 190 Z", RED, false), line("M58 190 L142 190 M60 174 L140 174", GOLD, 3), path("M100 178 L106 184 L100 214 L94 184 Z", GOLD, false), circ(72, 212, 6, lt, false), circ(72, 212, 2.4, GOLD, false), circ(128, 206, 6, lt, false), circ(128, 206, 2.4, GOLD, false), circ(122, 232, 4, lt, false), shade(SHADE_R)), arm: bigSleeve(c, GOLD, skin) };
    case "official":
      return { wide: true, body: join(path(ROBE, mix(c, "#4a1030", 0.38)), path("M50 232 C70 242 130 242 150 232 L152 238 C153 252 47 252 48 238 Z", WHITE, false), path("M84 128 C90 142 110 142 116 128 L122 131 C114 150 86 150 78 131 Z", WHITE, false), path("M80 152 L120 152 L120 180 L80 180 Z", "#ffe08a", false), line("M80 152 L120 152 L120 180 L80 180 Z", GOLD_D, 3), path("M100 157 C108 160 113 167 111 175 C105 173 95 173 89 175 C87 167 92 160 100 157 Z", "#5b9bff", false), circ(100, 163, 2.5, RED, false), path("M58 188 L142 188 L144 199 L56 199 Z", "#2a2230", false), path("M92 185 L108 185 L108 202 L92 202 Z", GOLD, false), shade(SHADE_R)), arm: bigSleeve(mix(c, "#4a1030", 0.38), WHITE, skin) };
    case "servant":
      return { wide: true, body: join(path(ROBE, mix(c, "#3a4a7a", 0.3)), path("M50 233 C70 243 130 243 150 233 L152 238 C153 252 47 252 48 238 Z", d, false), path("M84 128 L104 152 L104 249 L98 249 L98 156 L76 131 Z", WHITE, false), path("M116 128 L98 150 L104 156 L124 131 Z", mix(c, "#ffffff", 0.6), false), path("M58 180 L142 180 L144 193 L56 193 Z", mix(c, "#2b1030", 0.5), false), path("M112 193 L122 193 L126 222 L116 222 Z", mix(c, "#2b1030", 0.5), false), shade(SHADE_R)), arm: bigSleeve(mix(c, "#3a4a7a", 0.3), WHITE, skin) };
    case "armor":
      return { body: join(legs("#5a2430", "#2a2230"), path(TORSO, "#8a93a8"), path("M72 134 C82 128 118 128 128 134 L130 160 C120 170 80 170 70 160 Z", STEEL, false), circ(100, 150, 11, GOLD, false), circ(100, 150, 6, c, false), path("M64 176 L136 176 L144 214 L128 220 L118 206 L108 222 L92 222 L82 206 L72 220 L56 214 Z", RED_D), line("M66 184 L134 184 M64 196 L136 196", GOLD, 3), path("M62 170 L138 170 L139 181 L61 181 Z", "#2a2230", false), circ(100, 175, 6, GOLD, false), shade(SHADE_T)), arm: join(HAND(skin), limb("M70 146 L55 184", RED_D, 17), path("M52 140 C54 126 80 126 86 140 L78 160 C68 164 56 158 52 150 Z", STEEL), line("M54 150 C62 158 72 158 80 152", STEEL_D, 3)) };
    case "coat":
      return { body: join(legs("#5b7fa8", WHITE), path("M69 140 C76 127 124 127 131 140 L142 220 C142 228 58 228 58 220 Z", "#fbfdff"), path("M88 130 L100 160 L112 130 C106 127 94 127 88 130 Z", c, false), line("M88 130 L100 162 L100 226 M112 130 L100 162", "#b9c6d8", 3), path("M112 178 L130 176 L132 194 L114 196 Z", "#e4ecf5", false), line("M118 176 L120 168 M124 175 L126 168", RED, 3), line("M80 134 C74 156 86 170 92 160 M120 134 C126 150 120 160 116 166", "#4a5670", 3.5), circ(116, 170, 5, STEEL, false), shade("M118 130 C126 131 129 135 131 140 L142 220 C142 226 126 227 112 227 C124 196 126 160 118 130 Z")), arm: sleeve("#fbfdff", skin, "#d5e0ec", 21) };
    case "tux":
      return { body: join(legs("#1f1b2c", "#120e18"), path(TORSO, "#282338"), path("M86 129 L100 184 L114 129 C106 126 94 126 86 129 Z", WHITE, false), path("M86 129 L98 178 L82 156 L74 144 Z", "#3a3350", false), path("M114 129 L102 178 L118 156 L126 144 Z", "#3a3350", false), path("M100 140 L86 132 L86 148 Z", c, false), path("M100 140 L114 132 L114 148 Z", c, false), circ(100, 140, 4, d, false), circ(100, 156, 2.2, INK, false), circ(100, 167, 2.2, INK, false), path("M74 186 L126 186 L136 200 L64 200 Z", c, false), shade(SHADE_T)), arm: sleeve("#282338", skin, WHITE) };
    case "bride":
      return { wide: true, body: join(path("M76 136 C84 127 116 127 124 136 L126 170 C146 188 164 220 164 240 C164 252 36 252 36 240 C36 220 54 188 74 170 Z", "#fffdf8"), path("M84 130 C88 143 112 143 116 130 C110 127 90 127 84 130 Z", skin, false), line("M74 171 C84 177 116 177 126 171", c, 6), line("M44 226 C60 236 72 224 84 234 C96 242 108 226 120 234 C134 242 146 228 156 226", "#e9ddf0", 3.5), line("M54 206 C68 214 78 204 90 212 C104 220 118 206 146 206", "#f0e6f4", 3), circ(100, 174, 4.5, c, false), shade("M118 128 C122 130 124 134 124 136 L126 170 C146 188 164 220 164 240 C164 248 136 250 116 250 C138 214 134 170 118 128 Z")), arm: join(HAND(skin), limb("M72 146 L56 184", skin, 14), oval(70, 146, 12, 11, "#fffdf8")) };
    case "glitter":
      return { body: join(legs("#2a2140", GOLD), path(TORSO, c), path("M84 129 L100 160 L116 129 C110 126 90 126 84 129 Z", INK, false), path("M69 140 C74 131 82 129 88 128 L78 160 Z", GOLD, false), path("M131 140 C126 131 118 129 112 128 L122 160 Z", GOLD, false), path("M80 170 L83 177 L90 178 L85 183 L86 190 L80 186 L74 190 L75 183 L70 178 L77 177 Z", WHITE, false), path("M120 166 L123 173 L130 174 L125 179 L126 186 L120 182 L114 186 L115 179 L110 174 L117 173 Z", WHITE, false), circ(98, 186, 2.6, WHITE, false), circ(104, 172, 2.2, WHITE, false), shade(SHADE_T)), arm: join(sleeve(c, skin, GOLD), line("M56 152 L50 160 M52 164 L46 172", GOLD, 3)) };
    case "chef":
      return { body: join(legs("#4a4a5e", "#2a2230"), path(TORSO, WHITE), path("M82 129 C90 138 110 138 118 129 L122 134 C112 146 88 146 78 134 Z", c, false), line("M92 146 L92 196 M108 146 L108 196", "#e3dccb", 2.5), ...[154, 168, 182].flatMap((y) => [circ(88, y, 3, INK, false), circ(112, y, 3, INK, false)]), path("M66 184 L134 184 L142 222 C142 228 58 228 58 222 Z", "#f3ead8"), line("M64 185 L136 185", c, 5), shade(SHADE_T)), arm: sleeve(WHITE, skin, c, 21) };
    case "uniform":
      return { body: join(legs(NAVY, "#17131f"), path(TORSO, "#3f5fa8"), path("M86 129 L100 146 L114 129 L120 135 L106 150 L100 146 L94 150 L80 135 Z", "#2f4a88", false), path("M97 148 L103 148 L105 176 L100 182 L95 176 Z", "#1c2440", false), path("M112 152 L122 149 L126 154 C126 162 121 166 117 167 C113 165 110 160 110 156 Z", GOLD, false), line("M78 158 L90 158", WHITE, 4), path("M62 184 L138 184 L138 194 L62 194 Z", "#17131f", false), path("M93 182 L107 182 L107 196 L93 196 Z", GOLD, false), shade(SHADE_T)), arm: join(sleeve("#3f5fa8", skin, "#2f4a88"), line("M58 152 L70 157", GOLD, 4)) };
    case "courier":
      return { body: join(path("M58 146 L142 146 L144 190 L56 190 Z", mix(c, "#000000", 0.25)), legs("#33304a", "#17131f"), path(TORSO, c), path("M84 129 C88 141 112 141 116 129 C110 126 90 126 84 129 Z", INK, false), line("M80 134 L78 200 M120 134 L122 200", WHITE, 6), line("M66 172 L134 172", "#fff27a", 7), line("M100 138 L100 200", d, 3), shade(SHADE_T)), arm: join(sleeve(c, "#33304a"), line("M54 166 L68 172", "#fff27a", 5)) };
    case "trench":
      return { body: join(legs("#3a3550", "#2a2230"), path("M69 140 C76 127 124 127 131 140 L140 218 C140 226 60 226 60 218 Z", "#c79a5b"), path("M88 130 L100 158 L112 130 C106 127 94 127 88 130 Z", c, false), path("M86 128 L100 164 L78 154 L72 138 Z", "#a97c40", false), path("M114 128 L100 164 L122 154 L128 138 Z", "#a97c40", false), line("M100 164 L100 224", "#8d6430", 3), path("M62 182 L138 182 L139 193 L61 193 Z", "#8d6430", false), path("M92 180 L108 180 L108 195 L92 195 Z", GOLD, false), circ(90, 206, 3, "#6d4a20", false), circ(110, 206, 3, "#6d4a20", false), shade("M118 130 C126 131 129 135 131 140 L140 218 C140 224 126 225 112 225 C124 194 126 160 118 130 Z")), arm: sleeve("#c79a5b", skin, "#8d6430", 21) };
    case "sport":
      return { body: join(path("M71 186 L129 186 L131 214 L103 214 L100 204 L97 214 L69 214 Z", INK), limb("M85 212 L86 236", skin, 14), limb("M115 212 L114 236", skin, 14), path("M69 250 C67 239 78 235 88 236 C96 237 99 243 99 250 Z", WHITE), path("M131 250 C133 239 122 235 112 236 C104 237 101 243 101 250 Z", WHITE), path("M78 130 C82 140 88 146 100 146 C112 146 118 140 122 130 L128 144 L136 194 C136 201 64 201 64 194 L72 144 Z", c), path("M82 128 C86 142 114 142 118 128 C110 125 90 125 82 128 Z", skin, false), line("M70 172 L130 172", WHITE, 6), shade(SHADE_T)), arm: join(HAND(skin), limb("M69 146 L55 184", skin, 18), line("M50 178 L64 183", c, 6)) };
    case "captain":
      return { body: join(legs(WHITE, "#17131f"), path(TORSO, NAVY), path("M90 129 L100 156 L110 129 C104 126 96 126 90 129 Z", WHITE, false), path("M97 134 L103 134 L104 152 L100 158 L96 152 Z", c, false), path("M88 129 L100 164 L82 154 L75 142 Z", "#22305a", false), path("M112 129 L100 164 L118 154 L125 142 Z", "#22305a", false), ...[168, 180, 192].flatMap((y) => [circ(88, y, 3.2, GOLD, false), circ(112, y, 3.2, GOLD, false)]), shade(SHADE_T)), arm: join(sleeve(NAVY, skin), line("M49 172 L66 179 M47 179 L64 186", GOLD, 3.5), path("M54 138 L82 134 L84 143 L58 149 Z", GOLD, false)) };
    case "vampire":
      return { wide: true, body: join(path("M66 122 L46 96 C40 118 44 136 52 150 L38 236 C52 246 148 246 162 236 L148 150 C156 136 160 118 154 96 L134 122 Z", RED_D), path("M66 128 L52 150 L38 236 C44 242 56 246 68 248 Z", "#241a30", false), path("M134 128 L148 150 L162 236 C156 242 144 246 132 248 Z", "#241a30", false), legs("#1f1b2c", "#120e18"), path(TORSO, "#282338"), path("M86 129 L100 176 L114 129 C106 126 94 126 86 129 Z", WHITE, false), path("M100 142 L88 135 L88 149 Z", c, false), path("M100 142 L112 135 L112 149 Z", c, false), circ(100, 142, 3.5, d, false), shade(SHADE_T)), arm: sleeve("#282338", skin, WHITE) };
    case "mummy":
      return { body: join(legs("#efe6cf", "#e3d8bc"), path(TORSO, "#efe6cf"), line("M70 146 L132 158 M66 164 L134 152 M65 178 L136 188 M64 192 L134 174 M78 208 L98 214 M102 222 L124 214", "#c9b98f", 3), path("M118 188 L132 182 L138 214 L130 208 Z", c), shade(SHADE_T)), arm: join(circ(52, 193, 10, "#efe6cf"), limb("M71 146 L55 184", "#efe6cf", 19), line("M60 154 L74 160 M55 166 L68 172 M51 178 L64 184", "#c9b98f", 3)) };
    case "witch":
      return { wide: true, body: join(path(ROBE, "#4a2f78"), path("M50 232 C60 240 70 230 80 240 C90 248 104 232 116 242 C128 248 138 232 150 232 L152 238 C153 252 47 252 48 238 Z", "#2f1d52", false), path("M84 128 L100 148 L116 128 L122 131 L100 160 L78 131 Z", c, false), path("M60 176 L140 176 L142 189 L58 189 Z", "#1f1538", false), path("M90 172 L110 172 L110 193 L90 193 Z", GOLD, false), path("M95 177 L105 177 L105 188 L95 188 Z", "#1f1538", false), shade(SHADE_R)), arm: bigSleeve("#4a2f78", c, skin) };
    case "santa":
      return { body: join(legs(RED, "#17131f"), path("M66 142 C74 127 126 127 134 142 L144 196 C144 206 56 206 56 196 Z", RED), path("M92 128 L108 128 L108 204 L92 204 Z", WHITE, false), path("M56 176 L144 176 L145 188 L55 188 Z", "#17131f", false), path("M90 173 L110 173 L110 191 L90 191 Z", GOLD, false), path("M56 194 C74 204 126 204 144 194 L144 200 C144 210 56 210 56 200 Z", WHITE), shade(SHADE_T)), arm: sleeve(RED, WHITE, WHITE, 22) };
    case "kid":
      return { body: join(legs("#4f7fd0", RED), path(TORSO, "#ffe08a"), line("M68 150 L132 150 M66 162 L134 162", c, 5), path("M78 166 L122 166 L130 200 C130 204 70 204 70 200 Z", "#4f7fd0"), line("M82 168 L78 134 M118 168 L122 134", "#4f7fd0", 7), circ(82, 170, 3, GOLD, false), circ(118, 170, 3, GOLD, false), path("M90 178 L110 178 L110 192 L90 192 Z", "#3f68b0", false), shade(SHADE_T)), arm: join(HAND(skin), limb("M70 146 L55 184", skin, 14), limb("M71 145 L64 162", "#ffe08a", 21)) };
    // a soldier's, of no army in particular: buttoned up, belted, strapped across, the legs wound to the knee
    case "army":
      return { body: join(legs("#66735a", "#4a3324"), line("M77 214 L97 219 M77 224 L97 229 M103 219 L123 214 M103 229 L123 224", "#8b987a", 4), path(TORSO, "#7f8d68"), path("M86 128 L114 128 L112 142 L100 148 L88 142 Z", c, false), path("M82 129 L100 150 L92 154 L74 138 Z", "#6a7757", false), path("M118 129 L100 150 L108 154 L126 138 Z", "#6a7757", false), line("M100 152 L100 184", "#5c684a", 2.5), circ(100, 160, 2.8, GOLD, false), circ(100, 173, 2.8, GOLD, false), path("M75 157 L92 157 L92 172 L75 172 Z", "#6f7c5a", false), line("M75 161 L92 161", "#5c684a", 2.4), path("M108 157 L125 157 L125 172 L108 172 Z", "#6f7c5a", false), line("M108 161 L125 161", "#5c684a", 2.4), line("M122 134 L70 184", "#5b3b22", 5.5), path("M62 181 L138 181 L139 193 L61 193 Z", "#5b3b22", false), path("M92 179 L108 179 L108 195 L92 195 Z", GOLD, false), shade(SHADE_T)), arm: join(sleeve("#7f8d68", skin, "#6a7757", 21), line("M57 156 L72 163", c, 6)) };
    // a fitted dress with a high collar, fastened slantwise, a sprig on it
    case "qipao":
      return { body: join(bareLegs(skin, d), path("M71 139 C78 127 122 127 129 139 L125 166 C126 182 136 204 135 224 C135 231 65 231 65 224 C64 204 74 182 75 166 Z", c), path("M84 127 L116 127 L114 143 C106 148 94 148 86 143 Z", c, false), line("M85 129 L87 143 C95 148 105 148 113 143 L115 129", GOLD, 3), line("M100 147 C108 152 120 152 127 160", GOLD, 3), circ(106, 150.5, 3.2, GOLD, false), circ(118, 154, 3.2, GOLD, false), path("M124 196 L135 224 C135 229 126 230 119 230 Z", skin, false), line("M124 196 L119 230", GOLD, 2.6), line("M66 224 C76 229 108 231 118 230", GOLD, 3), line("M80 214 C82 198 92 192 92 176 M86 200 C92 200 96 196 98 190", mix(c, "#2b1030", 0.35), 2.8), ...[[92, 174], [99, 188], [81, 212], [88, 199]].map(([x, y]) => join(circ(x, y, 4.6, lt, false), circ(x, y, 1.8, GOLD, false))), shade("M118 128 C125 130 128 134 129 139 L125 166 C126 182 136 204 135 224 C135 228 122 230 110 230 C120 196 122 156 118 128 Z")), arm: join(HAND(skin), limb("M71 147 L55 184", skin, 13.5), limb("M73 143 L67 153", c, 19)) };
    // a man's long gown under a short dark jacket, knots down the front
    case "gownman":
      return { wide: true, body: join(oval(84, 249, 14, 6, "#17131f"), oval(116, 249, 14, 6, "#17131f"), path("M70 138 C78 126 122 126 130 138 L146 238 C147 248 53 248 54 238 Z", mix(c, "#2a3355", 0.42)), line("M100 190 L104 246", mix(c, "#141a33", 0.62), 3), path("M68 141 C76 127 124 127 132 141 L141 190 C141 198 59 198 59 190 Z", "#2f2a45"), path("M86 128 L114 128 L112 141 C106 145 94 145 88 141 Z", c, false), ...[153, 167, 181].flatMap((y) => [line(`M89 ${y} L111 ${y}`, GOLD, 2.8), circ(100, y, 3.4, GOLD, false)]), circ(76, 172, 7.5, "#3d3757", false), circ(124, 172, 7.5, "#3d3757", false), shade("M118 128 C126 130 130 135 132 141 L141 190 L146 238 C147 245 126 246 108 246 C124 214 126 166 118 128 Z")), arm: join(HAND(skin), limb("M71 146 L56 183", "#2f2a45", 24), line("M44 178 L66 187", WHITE, 5)) };
    // silks of long ago: a crossed collar, a high sash with its ribbons, a shawl off one arm
    case "hanfu":
      return { wide: true, body: join(limb("M136 164 C160 184 162 212 150 238", lt, 8), path("M74 162 C88 158 112 158 126 162 L154 238 C154 251 46 251 46 238 Z", mix(c, "#ffffff", 0.3)), line("M82 184 L70 242 M94 184 L90 246 M108 184 L114 246 M119 182 L134 241", mix(c, "#ffffff", 0.62), 3), path("M70 139 C78 126 122 126 130 139 L131 172 C120 178 80 178 69 172 Z", mix(c, "#ffffff", 0.78)), path("M116 128 L78 172 L88 175 L125 132 Z", mix(c, "#2b1030", 0.12), false), path("M84 128 L114 168 L122 162 L75 132 Z", c, false), path("M67 164 L133 164 L135 181 L65 181 Z", d, false), line("M67 167 L133 167", GOLD, 2.4), path("M96 178 L105 178 L112 224 L101 227 Z", d, false), path("M94 178 L103 178 L96 216 L86 213 Z", c, false), circ(99, 173, 6, GOLD, false), circ(99, 173, 3, "#58d6a8", false), line("M50 232 C70 241 130 241 150 232", GOLD, 3), shade("M118 128 C126 130 129 134 130 139 L131 172 L154 238 C154 247 128 249 108 249 C124 214 126 166 118 128 Z")), arm: bigSleeve(mix(c, "#ffffff", 0.78), c, skin) };
    // a short jacket, open over a tee
    case "jacket":
      return { body: join(legs("#3f4c7a", "#2a2230"), path(TORSO, c), path("M84 130 C88 142 112 142 116 130 C110 127 90 127 84 130 Z", skin, false), path("M69 140 C73 130 82 128 88 128 L93 198 C84 201 63 200 63 194 Z", "#5a3a34"), path("M131 140 C127 130 118 128 112 128 L107 198 C116 201 137 200 137 194 Z", "#5a3a34"), path("M88 128 L92 158 L78 152 L74 134 Z", "#6e4a42", false), path("M112 128 L108 158 L122 152 L126 134 Z", "#6e4a42", false), line("M92 160 L93 196 M108 160 L107 196", STEEL, 2.6), line("M70 176 L82 172 M130 176 L118 172", "#3d2622", 3.4), path("M63 190 L93 192 L93 200 C82 202 63 200 63 194 Z", "#452c27", false), path("M137 190 L107 192 L107 200 C118 202 137 200 137 194 Z", "#452c27", false), shade(SHADE_T)), arm: sleeve("#5a3a34", skin, "#452c27", 22) };
    // a monk's robe, the patched mantle over one shoulder, beads
    case "monk":
      return { wide: true, body: join(path(ROBE, "#f3c069"), path("M50 232 C70 242 130 242 150 232 L152 238 C153 252 47 252 48 238 Z", "#d99a3e", false), path("M112 127 C124 128 129 134 130 138 L150 230 C132 240 96 240 78 232 C104 206 110 166 112 127 Z", c, false), line("M118 150 L134 146 M114 176 L140 170 M106 202 L146 194 M94 224 L150 216 M126 130 L142 234", GOLD, 2.8), path("M84 128 L100 150 L116 128 L122 130 L100 160 L78 131 Z", "#fff1d6", false), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => circ(76 + i * 6, 146 + 24 * Math.sin((i / 8) * Math.PI), 4, "#7a3b22", false)), shade(SHADE_R)), arm: bigSleeve("#f3c069", "#fff1d6", skin) };
    // for the cold out there: a padded white suit, a ring for the helmet, lights on the chest
    case "space":
      return { body: join(path("M70 186 L99 186 L99 238 L73 238 Z", "#e9edf6"), path("M130 186 L101 186 L101 238 L127 238 Z", "#e9edf6"), line("M72 212 L98 212 M102 212 L128 212", c, 6), path("M66 250 C64 236 78 233 89 234 C98 235 99 242 99 250 Z", STEEL_D), path("M134 250 C136 236 122 233 111 234 C102 235 101 242 101 250 Z", STEEL_D), path("M64 143 C72 125 128 125 136 143 L142 192 C142 204 58 204 58 192 Z", "#f6f8fd"), oval(100, 134, 29, 10, STEEL, false), oval(100, 132, 23, 7, "#3a4460", false), path("M80 154 L120 154 C122 154 123 156 123 158 L123 176 C123 178 122 180 120 180 L80 180 C78 180 77 178 77 176 L77 158 C77 156 78 154 80 154 Z", "#33406b", false), circ(87, 162, 4, RED, false), circ(100, 162, 4, GOLD, false), circ(113, 162, 4, "#58d6a8", false), line("M84 172 L116 172", "#8fe3ff", 4), path("M59 186 L141 186 L142 196 L58 196 Z", c, false), shade("M118 129 C128 131 134 137 136 143 L142 192 C142 200 126 201 112 201 C122 180 124 154 118 129 Z")), arm: join(circ(52, 193, 11, c), limb("M70 147 L55 183", "#f6f8fd", 24), line("M53 158 L74 167", c, 6), line("M44 180 L65 189", STEEL, 4)) };
    // a robot made out of boxes
    case "robot":
      return { body: join(path("M76 200 L95 200 L95 236 L76 236 Z", STEEL_D), path("M105 200 L124 200 L124 236 L105 236 Z", STEEL_D), line("M76 210 L95 210 M76 220 L95 220 M105 210 L124 210 M105 220 L124 220", "#8e99ad", 3), path("M66 234 L98 234 L98 250 L66 250 Z", STEEL), path("M102 234 L134 234 L134 250 L102 250 Z", STEEL), path("M60 136 L140 136 C143 136 145 138 145 141 L145 199 C145 202 143 204 140 204 L60 204 C57 204 55 202 55 199 L55 141 C55 138 57 136 60 136 Z", STEEL), path("M66 144 L134 144 L134 176 L66 176 Z", c, false), path("M72 150 L100 150 L100 170 L72 170 Z", "#1d2744", false), line("M76 164 L82 164 L86 154 L90 167 L93 160 L97 160", "#58d6a8", 2.8), circ(114, 160, 9, WHITE, false), line("M114 160 L119 154", RED, 3), circ(70, 190, 4.4, RED, false), circ(84, 190, 4.4, GOLD, false), circ(98, 190, 4.4, "#58d6a8", false), line("M112 186 L134 186 M112 194 L134 194", STEEL_D, 3.4), shade("M122 136 L140 136 C143 136 145 138 145 141 L145 199 C145 202 143 204 140 204 L118 204 Z")), arm: join(path("M42 188 L64 194 L62 206 L55 203 L53 197 L48 196 L44 200 L37 197 Z", STEEL_D), limb("M71 148 L55 185", "#8e99ad", 17), line("M58 154 L74 161 M54 163 L70 170 M50 172 L66 179", STEEL_D, 3)) };
    // animal pyjamas: all in one, a pale tummy, a tail
    case "onesie":
      return { body: join(limb("M132 190 C154 196 166 182 160 164", c, 9), circ(160, 160, 8, d), legs(c, d), path("M67 142 C75 126 125 126 133 142 L141 196 C141 210 59 210 59 196 Z", c), oval(100, 180, 25, 26, lt, false), line("M100 132 L100 202", d, 2.8), circ(100, 146, 3, WHITE, false), circ(100, 160, 3, WHITE, false), shade("M118 130 C127 131 131 136 133 142 L141 196 C141 205 126 207 112 207 C124 182 126 156 118 130 Z")), arm: join(circ(52, 193, 11.5, c), line("M46 198 L47 203 M52 200 L52 205 M58 198 L57 203", d, 2.6), limb("M71 146 L56 184", c, 23)) };
  }
}

/* ------------------------------------------------------------------ hair and hats */

const FACE = "M100 34 C133 34 151 57 151 85 C151 113 130 131 100 131 C70 131 49 113 49 85 C49 57 67 34 100 34 Z";
const FACE_SHADE = "M128 42 C143 51 151 67 151 85 C151 113 130 131 100 131 C92 131 84 130 77 127 C112 128 136 104 128 42 Z";

const BANGS = "M48 84 C45 48 69 28 101 28 C133 28 155 50 152 84 C147 70 139 61 127 55 C114 66 92 66 78 56 C64 61 53 71 48 84 Z";
const lighter = (c: string) => mix(c, "#ffffff", 0.45);
/** hair laid over the cream edge between the fringe and the hair behind it (it would read as a headband) */
const crown = (h: string) => line("M52 66 C57 38 76 22 100 22 C124 22 143 38 148 66", h, 11);
const PARTED = "M48 86 C44 46 70 27 100 27 C130 27 156 46 152 86 C148 66 130 54 100 42 C70 54 52 66 48 86 Z";

type Hat = { back?: Piece; front: Piece };

function top(l: Look): Hat {
  const h = l.hair;
  const hl = mix(h, "#ffffff", 0.22);
  const c = l.color;
  const d = mix(c, "#2b1030", 0.32);
  const cropped = path("M46 90 C40 48 66 25 102 25 C140 25 161 48 154 90 C151 80 148 73 143 67 C126 70 104 66 91 55 C84 65 69 70 57 69 C52 74 48 81 46 90 Z", h);
  switch (l.top) {
    case "short":
      return { front: join(cropped, line("M70 44 C82 35 100 33 114 36", hl, 4)) };
    case "messy":
      return { front: join(path("M46 88 C38 58 48 42 58 38 C55 28 66 22 74 28 C80 14 96 14 102 24 C112 12 130 18 130 30 C146 30 162 50 154 88 C151 78 147 71 142 67 C137 75 129 74 125 66 C119 75 110 75 105 66 C99 76 88 75 84 65 C78 75 67 74 62 68 C54 72 49 79 46 88 Z", h), line("M80 38 C84 32 90 31 94 33 M112 34 C118 31 124 34 126 38", hl, 4)) };
    case "slick":
      return { front: join(path("M47 84 C42 46 68 24 104 23 C142 22 160 48 153 84 C150 70 142 58 126 52 C104 46 84 50 69 62 C58 66 51 74 47 84 Z", h), line("M74 52 C90 40 112 38 130 44 M84 40 C96 33 112 32 124 36", hl, 3.5)) };
    case "long":
      return { back: path("M42 88 C34 38 66 16 100 16 C134 16 166 38 158 88 C160 116 166 148 158 170 C146 180 132 176 126 166 L74 166 C68 176 54 180 42 170 C34 148 40 116 42 88 Z", h), front: join(path(BANGS, h), crown(h), line("M72 42 C84 33 104 31 118 35", hl, 4)) };
    case "pony":
      return { back: path("M134 34 C170 22 190 62 180 106 C176 122 162 128 158 116 C164 92 158 66 138 56 Z", h), front: join(path(BANGS, h), circ(146, 42, 8, c), line("M72 42 C84 33 104 31 118 35", hl, 4)) };
    case "bob":
      return { back: path("M41 90 C36 40 66 18 100 18 C134 18 164 40 159 90 C160 112 156 128 147 135 C136 139 130 130 131 120 L69 120 C70 130 64 139 53 135 C44 128 40 112 41 90 Z", h), front: join(path("M47 88 C44 48 70 28 100 28 C130 28 156 48 153 88 L144 72 C122 78 78 78 56 72 Z", h), crown(h), line("M70 44 C84 35 106 33 120 38", hl, 4)) };
    case "perm": {
      const curls: [number, number, number][] = [[56, 52, 19], [77, 34, 19], [102, 28, 20], [127, 36, 19], [146, 54, 18], [45, 76, 16], [156, 78, 16], [43, 100, 13], [157, 102, 13]];
      const fore: [number, number, number][] = [[64, 58, 13], [84, 49, 14], [106, 48, 14], [127, 53, 13], [141, 66, 10], [56, 72, 9]];
      return { back: join(...curls.map(([x, y, r]) => circ(x, y, r, h))), front: join(...fore.map(([x, y, r]) => circ(x, y, r, h)), ...curls.slice(0, 5).map(([x, y, r]) => line(`M${x - r * 0.5} ${y - r * 0.1} C${x - r * 0.3} ${y - r * 0.6} ${x + r * 0.2} ${y - r * 0.6} ${x + r * 0.4} ${y - r * 0.2}`, hl, 3))) };
    }
    case "granny":
      return { back: circ(100, 19, 19, h), front: join(path(PARTED, h), line("M92 14 C96 9 104 9 108 14 M88 24 C96 18 104 18 112 24", mix(h, "#6b5f7a", 0.35), 3), line("M72 48 C80 41 90 37 98 35 M128 48 C120 41 110 37 102 35", mix(h, "#6b5f7a", 0.35), 3), line("M112 8 L126 2", RED, 4), circ(127, 2, 5, RED)) };
    case "grandpa":
      return { front: join(both(path("M50 104 C38 98 36 76 48 62 C58 66 60 80 55 98 Z", h)), line("M84 46 C94 41 106 41 116 46", mix(l.skin, "#7a4326", 0.25), 2.5)) };
    case "buns":
      return { back: both(join(circ(52, 30, 17, h), line("M42 26 C46 20 54 19 60 23", hl, 3))), front: join(path(PARTED, h), both(line("M58 46 C64 48 68 46 70 42", c, 6)), both(circ(62, 45, 5.5, RED))) };
    case "headdress":
      return { back: join(both(line("M40 30 L38 96", GOLD, 3)), both(path("M32 96 L44 96 L42 122 L34 122 Z", RED))), front: join(path(PARTED, h), path("M28 26 C52 8 148 8 172 26 L166 46 C140 32 60 32 34 46 Z", "#2a2030"), line("M34 28 C58 14 142 14 166 28", GOLD, 3), ...[0, 60, 120, 180, 240, 300].map((a) => circ(100 + 12 * Math.cos((a * Math.PI) / 180), 26 + 11 * Math.sin((a * Math.PI) / 180), 8, c)), circ(100, 26, 6, GOLD, false), both(join(circ(62, 28, 7, RED), circ(62, 28, 2.6, GOLD, false))), both(circ(44, 34, 4.5, "#58d6a8", false))) };
    case "emperor":
      return { front: join(path("M50 84 C46 58 60 50 66 48 L134 48 C140 50 154 58 150 84 C142 68 58 68 50 84 Z", h), path("M60 60 C58 40 74 30 100 30 C126 30 142 40 140 60 C124 52 76 52 60 60 Z", "#2a2030"), path("M54 60 C72 48 128 48 146 60 L148 70 C130 58 70 58 52 70 Z", GOLD), path("M94 50 L106 50 L108 60 L100 66 L92 60 Z", "#58d6a8", false), path("M20 16 C50 8 150 8 180 16 L176 32 C150 25 50 25 24 32 Z", "#2a2030"), line("M22 28 C50 21 150 21 178 28", GOLD, 3.5), ...[32, 49, 66, 134, 151, 168].flatMap((x, i) => [line(`M${x} 30 L${x} 62`, GOLD, 1.8), circ(x, 39, 3.6, RED, false), circ(x, 48, 3.6, i % 2 ? "#ffe08a" : "#58d6a8", false), circ(x, 57, 3.6, RED, false)])) };
    case "eunuch":
      return { front: join(path("M50 86 C46 60 58 50 64 48 L136 48 C142 50 154 60 150 86 C146 70 54 70 50 86 Z", h), path("M58 54 C56 24 74 8 100 8 C126 8 144 24 142 54 Z", "#2d2a52"), path("M48 60 C70 46 130 46 152 60 L150 70 C130 56 70 56 50 70 Z", c), circ(100, 60, 6, GOLD, false), circ(100, 60, 3, RED, false), circ(100, 6, 6, RED), line("M100 8 C116 12 124 22 128 34", RED, 4)) };
    case "wusha":
      return { back: both(join(path("M52 46 C32 30 4 34 0 46 C4 60 34 60 54 54 Z", "#2a2030"), oval(24, 47, 12, 5, "#4a3f58", false))), front: join(path("M50 84 C46 60 56 52 62 50 L138 50 C144 52 154 60 150 84 C146 68 54 68 50 84 Z", h), path("M56 56 C54 30 74 14 100 14 C126 14 146 30 144 56 C128 46 72 46 56 56 Z", "#2a2030"), path("M50 62 C70 48 130 48 150 62 L148 70 C130 58 70 58 52 70 Z", "#443a55"), path("M94 42 L106 42 L108 54 L100 60 L92 54 Z", "#58d6a8", false)) };
    case "helmet":
      return { back: path("M100 18 C82 6 86 -18 108 -20 C124 -18 130 -4 122 8 C116 14 108 18 100 18 Z", RED), front: join(both(path("M44 78 L58 74 L60 112 C52 114 44 104 42 92 Z", STEEL_D)), path("M46 78 C42 38 68 16 100 16 C132 16 158 38 154 78 C130 62 70 62 46 78 Z", STEEL), path("M42 82 C66 62 134 62 158 82 L156 91 C130 72 70 72 44 91 Z", GOLD), line("M100 18 L100 60", STEEL_D, 4), line("M70 30 C62 40 60 50 60 60", "#d5dbe6", 4), circ(100, 60, 6, c, false)) };
    case "toque":
      return { front: join(path("M50 84 C46 66 58 56 64 55 L136 55 C142 56 154 66 150 84 C142 72 58 72 50 84 Z", h), path("M60 48 C34 46 34 12 62 12 C68 -10 98 -14 108 -2 C126 -14 154 0 148 18 C170 26 162 50 140 48 Z", WHITE), path("M60 44 L140 44 L142 66 C120 58 80 58 58 66 Z", "#f3ead8"), line("M78 20 L82 42 M100 14 L100 42 M122 20 L118 42", "#ded3bd", 3)) };
    case "nurse":
      return { back: path("M41 90 C36 40 66 18 100 18 C134 18 164 40 159 90 C160 112 156 128 147 135 C136 139 130 130 131 120 L69 120 C70 130 64 139 53 135 C44 128 40 112 41 90 Z", h), front: join(path(BANGS, h), crown(h), path("M62 42 L138 42 L130 12 C112 6 88 6 70 12 Z", WHITE), line("M63 38 L137 38", c, 4), path("M96 16 L104 16 L104 21 L109 21 L109 28 L104 28 L104 33 L96 33 L96 28 L91 28 L91 21 L96 21 Z", RED, false)) };
    case "cap":
      return { front: join(path("M48 86 C44 66 56 58 62 56 L138 56 C144 58 156 66 152 86 C146 72 54 72 48 86 Z", h), path("M46 50 C40 26 66 8 100 8 C134 8 160 26 154 50 C140 44 60 44 46 50 Z", "#35508f"), path("M50 48 L150 48 L148 60 L52 60 Z", "#22325f"), path("M50 58 C72 50 128 50 150 58 C146 76 54 76 50 58 Z", "#17131f"), path("M100 18 L112 23 C112 34 107 40 100 43 C93 40 88 34 88 23 Z", GOLD, false), circ(100, 30, 4, "#35508f", false)) };
    case "captain":
      return { front: join(path("M48 86 C44 66 56 58 62 56 L138 56 C144 58 156 66 152 86 C146 72 54 72 48 86 Z", h), path("M42 44 C34 20 66 4 100 4 C134 4 166 20 158 44 C142 38 58 38 42 44 Z", WHITE), path("M50 42 L150 42 L148 58 L52 58 Z", NAVY), line("M52 55 L148 55", GOLD, 3), path("M50 57 C72 49 128 49 150 57 C146 76 54 76 50 57 Z", "#17131f"), circ(100, 40, 9, GOLD, false), line("M100 34 L100 46 M95 42 C96 47 104 47 105 42 M96 37 L104 37", NAVY, 2.4)) };
    case "beret":
      return { front: join(cropped, path("M42 54 C30 26 66 4 112 8 C152 12 172 36 156 54 C132 42 78 40 42 54 Z", c), path("M46 52 C78 38 130 40 154 53 L152 61 C128 48 78 46 48 60 Z", d), limb("M108 9 L112 0", c, 6)) };
    case "band":
      return { front: join(path("M46 88 C38 58 48 42 58 38 C55 28 66 22 74 28 C80 14 96 14 102 24 C112 12 130 18 130 30 C146 30 162 50 154 88 C150 74 50 74 46 88 Z", h), path("M46 74 C66 56 134 56 154 74 L153 86 C132 68 68 68 47 86 Z", c), line("M50 77 C68 61 132 61 150 77", WHITE, 3)) };
    case "moto":
      return { front: join(path("M44 98 C34 46 62 12 100 12 C138 12 166 46 156 98 L140 94 C144 68 130 58 100 58 C70 58 56 68 60 94 Z", c), path("M88 13 C96 11 104 11 112 13 L108 57 C104 56 96 56 92 57 Z", WHITE, false), line("M58 60 C64 40 74 30 84 26", mix(c, "#ffffff", 0.5), 5), both(circ(50, 84, 6, STEEL)), limb("M58 100 C66 124 134 124 142 100", "#2a2230", 4)) };
    case "veil":
      return { back: join({ s: "", a: `<path d="M100 8 C158 8 184 84 186 204 C160 218 40 218 14 204 C16 84 42 8 100 8 Z" fill="#ffffff" opacity=".5"/>` }, path("M42 88 C34 38 66 16 100 16 C134 16 166 38 158 88 C158 112 156 126 148 134 L52 134 C44 126 42 112 42 88 Z", h)), front: join(path(BANGS, h), crown(h), ...[[56, 44], [74, 31], [100, 25], [126, 31], [144, 44]].map(([x, y], i) => join(circ(x, y, 10, i % 2 ? c : "#ffd6e6"), circ(x, y, 3.6, GOLD, false)))) };
    case "tophat":
      return { front: join(cropped, path("M62 40 L64 -10 C82 -17 118 -17 136 -10 L138 40 Z", "#282338"), path("M62 28 L138 28 L138 42 L62 42 Z", c, false), oval(100, 43, 60, 12, "#282338"), line("M50 43 C70 51 130 51 150 43", "#3f3856", 3)) };
    case "witch":
      return { back: path("M42 88 C34 38 66 16 100 16 C134 16 166 38 158 88 C160 116 168 140 160 158 C146 164 136 156 130 146 L70 146 C64 156 54 164 40 158 C32 140 40 116 42 88 Z", h), front: join(path(BANGS, h), crown(h), path("M66 42 L112 -26 C120 -32 128 -22 122 -14 L136 42 Z", "#4a2f78"), path("M66 34 L134 34 L137 46 L63 46 Z", c, false), path("M92 31 L110 31 L110 49 L92 49 Z", GOLD, false), oval(100, 47, 68, 13, "#4a2f78"), line("M42 46 C66 58 134 58 158 46", "#6a4aa0", 3)) };
    case "santa":
      return { front: join(path("M50 60 C48 26 82 4 116 8 C148 12 166 38 170 66 C160 58 152 54 148 54 Z", RED), path("M44 58 C66 42 134 42 156 58 C160 68 158 76 152 78 C130 62 70 62 48 78 C42 76 40 68 44 58 Z", WHITE), circ(170, 70, 12, WHITE), path("M54 96 C58 138 82 152 100 152 C118 152 142 138 146 96 C138 110 124 114 100 108 C76 114 62 110 54 96 Z", WHITE), path("M80 106 C88 98 97 101 100 106 C103 101 112 98 120 106 C113 114 104 112 100 108 C96 112 87 114 80 106 Z", "#f0e9da", false)) };
    case "vampire":
      return { front: join(path("M47 90 C42 44 70 22 100 22 C130 22 158 44 153 90 C149 68 139 57 126 54 C115 53 106 60 100 74 C94 60 85 53 74 54 C61 57 51 68 47 90 Z", "#1f1828"), line("M74 40 C82 33 92 30 100 30 M108 30 C118 31 126 36 130 42", "#4a3f63", 3.5)) };
    case "mummy":
      return { front: join(path("M46 80 C44 44 70 26 100 26 C130 26 156 44 154 80 C130 66 70 66 46 80 Z", "#efe6cf"), path("M52 112 C66 124 134 124 148 112 C142 130 124 140 100 140 C76 140 58 130 52 112 Z", "#efe6cf"), line("M54 56 C80 46 120 46 146 56 M66 38 C86 46 112 36 134 38 M50 70 C78 58 122 60 150 70 M62 124 C84 132 116 130 138 122", "#c9b98f", 3), limb("M150 74 C162 84 164 98 158 110", "#efe6cf", 7)) };
    case "headset":
      return { front: join(cropped, line("M70 44 C82 35 100 33 114 36", hl, 4), limb("M46 84 C40 10 160 10 154 84", "#3a3550", 6), both(join(circ(47, 90, 12, c), circ(47, 90, 6, d, false))), line("M50 102 C56 122 70 124 80 120", "#3a3550", 4), circ(82, 119, 5, "#3a3550", false)) };
    case "ballcap":
      return { front: join(path("M46 92 C42 70 54 58 62 56 L138 56 C146 58 158 70 154 92 C146 74 54 74 46 92 Z", h), path("M50 58 C46 28 70 14 100 14 C130 14 154 28 150 58 C130 48 70 48 50 58 Z", c), path("M84 54 C110 46 156 48 176 62 C172 72 130 70 92 66 Z", d), circ(100, 14, 5, d), line("M82 18 C76 28 74 40 74 50 M118 18 C124 28 126 40 126 48", d, 2.5)) };
    case "party":
      return { front: join(cropped, path("M66 46 L98 -30 C101 -35 106 -34 108 -29 L134 44 C114 52 86 53 66 46 Z", c), line("M76 28 L128 24 M85 8 L120 4", WHITE, 6), circ(103, -30, 9, GOLD), line("M66 46 C86 53 114 52 134 44", GOLD, 5)) };
    case "star":
      return { front: join(path("M46 86 C36 50 56 20 92 20 C104 8 146 10 154 40 C160 56 158 72 153 86 C150 72 142 62 128 58 C108 54 86 58 72 66 C60 68 51 76 46 86 Z", h), line("M80 34 C98 22 124 24 138 40 M92 44 C106 36 122 38 132 48", mix(h, c, 0.6), 5)) };
    case "fieldcap":
      return { front: join(path("M48 88 C44 68 56 58 62 56 L138 56 C144 58 156 68 152 88 C146 73 54 73 48 88 Z", h), path("M52 52 C46 26 66 10 100 10 C134 10 154 26 148 52 C128 45 72 45 52 52 Z", "#7f8d68"), path("M50 50 C70 42 130 42 150 50 L149 63 C128 54 72 54 51 63 Z", "#6a7757"), path("M56 60 C76 52 124 52 144 60 C150 66 146 75 138 76 C116 68 84 68 62 76 C54 75 50 66 56 60 Z", "#5c684a"), circ(100, 34, 6.5, c, false), circ(100, 34, 2.8, GOLD, false)) };
    case "peaked":
      return { front: join(path("M48 88 C44 68 56 58 62 56 L138 56 C144 58 156 68 152 88 C146 73 54 73 48 88 Z", h), path("M36 38 C44 10 74 2 100 2 C126 2 156 10 164 38 C140 32 60 32 36 38 Z", "#7f8d68"), path("M48 36 L152 36 L150 56 L50 56 Z", c), line("M50 53 L150 53", GOLD, 3), path("M50 56 C72 48 128 48 150 56 C147 76 53 76 50 56 Z", "#2a2230"), circ(100, 30, 8, GOLD, false), circ(100, 30, 4, "#7f8d68", false)) };
    case "updo":
      return { back: join(circ(100, 14, 22, h), circ(128, 26, 13, h), circ(72, 26, 13, h)), front: join(path("M47 90 C42 48 66 26 100 26 C134 26 158 48 153 90 C149 70 138 58 118 46 C100 60 68 60 58 66 C52 74 49 80 47 90 Z", h), crown(h), line("M90 6 C96 0 106 0 112 6 M84 18 C94 10 108 10 118 18", hl, 3), line("M128 12 L164 0", GOLD, 4), circ(164, 0, 5.5, c), line("M158 4 L158 22", GOLD, 2), circ(158, 25, 3.6, "#58d6a8"), ...[0, 72, 144, 216, 288].map((a) => circ(66 + 7 * Math.cos((a * Math.PI) / 180), 34 + 7 * Math.sin((a * Math.PI) / 180), 6, lighter(c))), circ(66, 34, 4, GOLD, false)) };
    case "scholar":
      return { back: both(join(path("M58 40 L46 118 L36 114 L46 36 Z", mix(c, "#2b1030", 0.2)))), front: join(path("M50 86 C46 62 56 54 62 52 L138 52 C144 54 154 62 150 86 C146 70 54 70 50 86 Z", h), path("M58 56 L64 6 C80 0 120 0 136 6 L142 56 C124 48 76 48 58 56 Z", "#2f3a63"), path("M64 6 L100 18 L136 6 L132 0 C116 -5 84 -5 68 0 Z", "#46548a"), path("M52 62 C70 49 130 49 148 62 L146 71 C130 59 70 59 54 71 Z", c), circ(100, 57, 5.5, "#58d6a8", false)) };
    case "melon":
      return { front: join(path("M48 88 C44 66 56 56 62 54 L138 54 C144 56 156 66 152 88 C146 72 54 72 48 88 Z", h), path("M52 56 C46 22 72 6 100 6 C128 6 154 22 148 56 C126 47 74 47 52 56 Z", "#2f2a45"), line("M100 7 L100 46 M78 12 C68 24 66 38 67 50 M122 12 C132 24 134 38 133 50", "#4a4468", 3), path("M50 52 C70 43 130 43 150 52 L149 63 C128 53 72 53 51 63 Z", "#1d1930"), circ(100, 3, 7, RED), circ(100, 53, 5, "#58d6a8", false)) };
    case "straw":
      return { front: join(path("M48 88 C44 66 56 54 62 52 L138 52 C144 54 156 66 152 88 C146 72 54 72 48 88 Z", h), path("M100 -22 C116 -14 158 28 190 56 C160 70 40 70 10 56 C42 28 84 -14 100 -22 Z", "#e2b566"), line("M100 -18 L100 62 M92 -10 C76 18 56 42 40 60 M108 -10 C124 18 144 42 160 60", "#b98739", 2.8), line("M62 18 C84 28 116 28 138 18 M36 42 C70 56 130 56 164 42", "#c99a49", 2.8), line("M58 66 C56 90 66 118 84 132 M142 66 C144 90 134 118 116 132", c, 4)) };
    case "fedora":
      return { front: join(cropped, path("M58 46 C56 14 68 0 84 0 C92 0 96 6 100 6 C104 6 108 0 116 0 C132 0 144 14 142 46 Z", "#6b5747"), path("M58 34 C80 28 120 28 142 34 L142 48 L58 48 Z", c, false), path("M24 54 C44 40 156 40 176 54 C166 66 130 58 100 58 C70 58 34 66 24 54 Z", "#5b483a")) };
    case "flatcap":
      return { front: join(cropped, path("M44 58 C36 28 66 10 104 12 C144 14 168 34 158 58 C132 46 76 46 44 58 Z", "#8a7355"), path("M52 58 C76 46 126 46 150 58 C156 66 150 72 142 72 C118 62 84 62 60 72 C50 72 46 66 52 58 Z", "#6d5940"), line("M70 26 L86 46 M104 13 L104 45 M138 24 L124 46", "#77624a", 2.6), circ(104, 12, 4.5, c)) };
    case "monk":
      return { front: join(line("M80 44 C92 36 110 36 122 42", mix(l.skin, "#ffffff", 0.55), 5), ...[88, 100, 112].map((x) => circ(x, 54, 2.2, mix(l.skin, "#7a4326", 0.45), false))) };
    case "crown":
      return { front: join(cropped, path("M54 52 L46 4 L72 24 L100 -8 L128 24 L154 4 L146 52 C128 44 72 44 54 52 Z", GOLD), path("M53 44 C74 36 126 36 147 44 L146 54 C126 46 74 46 54 54 Z", GOLD_D, false), circ(46, 3, 5.5, c), circ(100, -9, 6.5, c), circ(154, 3, 5.5, c), circ(100, 28, 6, RED, false), circ(74, 34, 4, "#58d6a8", false), circ(126, 34, 4, "#58d6a8", false)) };
    case "ears":
      return { back: both(join(circ(56, 26, 21, c), circ(56, 26, 11, lighter(c), false))), front: join(path("M42 100 C32 44 62 14 100 14 C138 14 168 44 158 100 L142 96 C148 68 130 55 100 55 C70 55 52 68 58 96 Z", c), line("M62 44 C72 32 86 26 98 26", lighter(c), 5), circ(88, 36, 3.6, INK, false), circ(112, 36, 3.6, INK, false), oval(100, 45, 6, 4.4, INK, false)) };
    case "robot":
      return { back: both(path("M34 72 L44 72 L44 104 L34 104 Z", STEEL_D)), front: join(limb("M100 16 L100 -8", STEEL_D, 5), circ(100, -14, 8, RED), path("M46 16 L154 16 C158 16 160 18 160 22 L160 112 L143 112 L143 60 L57 60 L57 112 L40 112 L40 22 C40 18 42 16 46 16 Z", STEEL), path("M40 46 L160 46 L160 60 L40 60 Z", "#8e99ad", false), circ(72, 32, 6, "#58d6a8", false), circ(88, 32, 6, GOLD, false), path("M102 26 L146 26 L146 38 L102 38 Z", "#1d2744", false), line("M107 32 L122 32 M128 32 L140 32", "#8fe3ff", 3.4), circ(49, 98, 4, STEEL_D, false), circ(151, 98, 4, STEEL_D, false)) };
    case "antennae":
      return { back: join(limb("M76 28 C70 8 62 -2 50 -8", "#3f8f7a", 5), limb("M124 28 C130 8 138 -2 150 -8", "#3f8f7a", 5), circ(48, -10, 9, c), circ(152, -10, 9, c)), front: join(path("M46 92 C36 46 66 20 100 20 C134 20 164 46 154 92 C148 66 130 54 100 54 C70 54 52 66 46 92 Z", "#58d6a8"), line("M66 44 C76 34 90 30 102 30", "#b8f3dd", 5), circ(120, 40, 5, "#3fae8b", false), circ(134, 54, 3.6, "#3fae8b", false)) };
  }
}

/* ------------------------------------------------------------------ the face */

const eyeOpen = (x: number, look = 0) => oval(x + look, 88, 5.6, 7.2, INK, false).a + circ(x + look - 1.8, 85, 2.1, "#ffffff", false).a;
const arc = (d: string, w = 4.2, stroke = INK) => line(d, stroke, w).a;
const blush = (o = 0.34) => `<g opacity="${o}">${oval(69, 103, 9, 5.5, "#ff5a6e", false).a}${oval(131, 103, 9, 5.5, "#ff5a6e", false).a}</g>`;
const brows = (l: string, r: string, w = 4) => arc(l, w) + arc(r, w);
const heart = (x: number, y: number) => path(`M${x} ${y + 8} C${x - 12} ${y - 1} ${x - 8} ${y - 10} ${x} ${y - 4} C${x + 8} ${y - 10} ${x + 12} ${y - 1} ${x} ${y + 8} Z`, RED, false).a;
const tear = (x: number) => path(`M${x - 5} 94 C${x - 6} 108 ${x - 6} 116 ${x - 5} 124 L${x + 5} 123 C${x + 6} 114 ${x + 5} 104 ${x + 4} 94 Z`, "#7fd0ff", false).a;

/** Two mouths each: shut, and open to talk (the puppet flips between them while it speaks). */
type FaceArt = { eyes: string; shut: string; open: string };

const OPEN = path("M88 106 C92 102 108 102 112 106 C114 118 106 124 100 124 C94 124 86 118 88 106 Z", "#7b1f3a", false).a + path("M93 117 C97 113 103 113 107 117 C105 122 95 122 93 117 Z", "#ff7d8c", false).a;

function faceArt(m: Mood): FaceArt {
  switch (m) {
    case "cry":
      return { eyes: brows("M68 76 C74 70 82 68 88 70", "M132 76 C126 70 118 68 112 70") + tear(79) + tear(121) + arc("M72 90 C76 95 84 95 88 90") + arc("M112 90 C116 95 124 95 128 90") + blush(0.5), shut: arc("M86 119 C92 109 108 109 114 119"), open: path("M84 120 C84 104 116 104 116 120 C110 126 90 126 84 120 Z", "#7b1f3a", false).a + path("M92 121 C96 116 104 116 108 121 C104 124 96 124 92 121 Z", "#ff7d8c", false).a };
    case "laugh":
      return { eyes: brows("M70 72 C75 67 83 67 88 71", "M130 72 C125 67 117 67 112 71") + arc("M71 91 C75 82 84 82 88 91", 4.8) + arc("M112 91 C116 82 125 82 129 91", 4.8) + blush(0.6), shut: path("M82 104 C92 108 108 108 118 104 C118 122 108 128 100 128 C92 128 82 122 82 104 Z", "#7b1f3a", false).a + path("M84 105 C94 109 106 109 116 105 L115 111 C106 114 94 114 85 111 Z", "#ffffff", false).a, open: path("M80 102 C92 106 108 106 120 102 C121 124 110 131 100 131 C90 131 79 124 80 102 Z", "#7b1f3a", false).a + path("M82 103 C94 108 106 108 118 103 L117 110 C106 114 94 114 83 110 Z", "#ffffff", false).a + path("M90 123 C96 117 104 117 110 123 C106 129 94 129 90 123 Z", "#ff7d8c", false).a };
    case "angry":
      return { eyes: brows("M66 69 L90 79", "M134 69 L110 79", 6) + eyeOpen(79) + eyeOpen(121) + `<g opacity=".4">${oval(69, 103, 10, 6, RED, false).a}${oval(131, 103, 10, 6, RED, false).a}</g>` + arc("M138 50 L144 44 M146 54 L153 51 M134 46 L136 38", 3.4, RED), shut: arc("M87 119 C93 110 107 110 113 119", 5), open: path("M84 122 L88 107 C96 103 104 103 112 107 L116 122 C106 126 94 126 84 122 Z", "#7b1f3a", false).a + path("M89 108 C96 105 104 105 111 108 L112 113 L88 113 Z", "#ffffff", false).a };
    case "shy":
      return { eyes: brows("M70 73 C75 69 83 69 88 73", "M130 73 C125 69 117 69 112 73") + eyeOpen(79, 4) + eyeOpen(121, 4) + blush(0.85) + `<g opacity=".7">${arc("M63 100 L60 106 M70 101 L67 108 M77 102 L74 108", 2.2, "#e0405a")}${arc("M126 102 L123 108 M133 101 L130 108 M140 100 L137 106", 2.2, "#e0405a")}</g>`, shut: arc("M92 113 C96 117 98 109 102 113 C105 117 107 113 108 112", 3.8), open: oval(100, 114, 6, 5, "#7b1f3a", false).a };
    case "scared":
      return { eyes: brows("M68 68 C74 62 82 62 88 67", "M132 68 C126 62 118 62 112 67") + circ(79, 88, 12, "#ffffff", false).a + circ(121, 88, 12, "#ffffff", false).a + arc("M79 76 A12 12 0 1 0 79.1 76 M121 76 A12 12 0 1 0 121.1 76", 2.4) + circ(80, 89, 3.6, INK, false).a + circ(120, 89, 3.6, INK, false).a + path("M150 56 C158 66 158 74 151 76 C144 74 144 66 150 56 Z", "#8fd6ff", false).a, shut: arc("M88 116 C91 111 94 119 97 115 C100 111 103 119 106 115 C109 111 111 116 112 115", 4), open: oval(100, 116, 8, 11, "#7b1f3a", false).a };
    case "love":
      return { eyes: brows("M70 71 C75 67 83 67 88 71", "M130 71 C125 67 117 67 112 71") + heart(79, 88) + heart(121, 88) + blush(0.7), shut: arc("M86 108 C92 119 108 119 114 108", 4.6), open: OPEN };
    case "drunk":
      return { eyes: brows("M68 74 C74 70 82 71 88 75", "M112 70 C118 66 126 67 132 72") + arc("M71 88 L88 88") + arc("M112 88 L129 88") + oval(80, 91, 5, 4, INK, false).a + oval(120, 91, 5, 4, INK, false).a + `<g opacity=".75">${oval(69, 103, 12, 7, "#ff4d5e", false).a}${oval(131, 103, 12, 7, "#ff4d5e", false).a}${oval(100, 101, 7, 5, "#ff4d5e", false).a}</g>`, shut: arc("M84 115 C88 108 92 108 96 114 C100 120 104 120 108 113 C111 108 114 109 116 112", 4.4), open: path("M86 110 C94 106 108 108 114 112 C112 122 104 125 97 123 C90 121 86 116 86 110 Z", "#7b1f3a", false).a + path("M94 118 C98 114 104 115 107 118 C104 123 97 123 94 118 Z", "#ff7d8c", false).a };
    case "sleepy":
      return { eyes: brows("M70 76 C76 73 82 73 88 76", "M130 76 C124 73 118 73 112 76") + arc("M71 89 C76 94 84 94 88 89") + arc("M112 89 C116 94 124 94 129 89") + blush(), shut: arc("M92 114 C97 117 103 117 108 114"), open: oval(100, 115, 7, 6, "#7b1f3a", false).a };
    case "sly":
      return { eyes: brows("M68 78 L90 74", "M132 66 C126 63 118 65 111 70", 5) + arc("M70 85 L89 85", 4) + arc("M111 85 L130 85", 4) + path("M72 85 L88 85 C88 95 72 95 72 85 Z", INK, false).a + path("M112 85 L128 85 C128 95 112 95 112 85 Z", INK, false).a + circ(77, 88, 1.8, "#ffffff", false).a + circ(117, 88, 1.8, "#ffffff", false).a, shut: arc("M88 113 C98 119 110 116 116 106", 5), open: path("M88 111 C98 116 110 113 117 105 C117 118 108 124 99 122 C92 120 88 116 88 111 Z", "#7b1f3a", false).a + path("M91 112 C99 116 109 114 115 108 L114 113 C108 117 99 118 92 115 Z", "#ffffff", false).a };
    case "proud":
      return { eyes: brows("M69 70 C75 65 83 65 89 69", "M131 70 C125 65 117 65 111 69") + arc("M71 91 C75 83 84 83 88 91", 4.8) + arc("M112 91 C116 83 125 83 129 91", 4.8) + blush(0.55), shut: arc("M84 107 C91 121 109 121 116 107", 5), open: OPEN };
    case "sad":
      return { eyes: brows("M68 77 C75 70 82 68 89 69", "M132 77 C125 70 118 68 111 69") + eyeOpen(79) + eyeOpen(121) + blush(0.3), shut: arc("M88 118 C94 111 106 111 112 118"), open: oval(100, 116, 7, 6, "#7b1f3a", false).a };
    default:
      return { eyes: brows("M70 73 C75 69 83 69 88 72", "M130 73 C125 69 117 69 112 72") + eyeOpen(79) + eyeOpen(121) + blush(), shut: arc("M88 110 C94 118 106 118 112 110"), open: OPEN };
  }
}

/* ------------------------------------------------------------------ what they carry */

function extrasOn(l: Look, on: "head" | "hand" | "body"): Piece {
  const c = l.color;
  const out: Piece[] = [];
  for (const x of l.extras) {
    if (on === "head") {
      if (x === "glasses") out.push({ s: "", a: `<g fill="#ffffff" fill-opacity=".28" stroke="#3a2f45" stroke-width="3.6"><circle cx="79" cy="89" r="14"/><circle cx="121" cy="89" r="14"/></g>` }, line("M93 88 C97 85 103 85 107 88 M65 86 L52 82 M135 86 L148 82", "#3a2f45", 3.6));
      if (x === "mustache") out.push(path("M100 105 C94 98 82 100 76 108 C84 108 92 112 100 108 C108 112 116 108 124 108 C118 100 106 98 100 105 Z", l.top === "grandpa" ? "#fffaf0" : l.hair, false));
      if (x === "flower") out.push(join(...[0, 72, 144, 216, 288].map((a) => circ(146 + 8 * Math.cos((a * Math.PI) / 180), 50 + 8 * Math.sin((a * Math.PI) / 180), 6.5, "#ff8fb8")), circ(146, 50, 5, GOLD, false)));
    } else if (on === "body") {
      if (x === "pearls") out.push(...[0, 1, 2, 3, 4, 5, 6].map((i) => circ(82 + i * 6, 135 + 7 * Math.sin((i / 6) * Math.PI), 3.2, "#fffdf6", false)));
      if (x === "scarf") out.push(path("M74 128 C84 140 116 140 126 128 L130 140 C116 152 84 152 70 140 Z", RED), path("M112 142 L126 142 L128 176 L114 178 Z", RED), line("M115 166 L127 164 M115 172 L127 170", WHITE, 3));
      if (x === "badge") out.push(path("M112 156 L126 156 L126 172 L112 172 Z", WHITE, false), path("M115 159 L123 159 L123 165 L115 165 Z", c, false));
    } else {
      // held in the hand at (52, 193)
      if (x === "mic") out.push(limb("M50 192 L38 166", "#3a3550", 8), circ(35, 158, 11, STEEL), line("M28 154 L42 162 M31 150 L44 158", STEEL_D, 2.2));
      if (x === "camera") out.push(path("M22 178 L62 178 L62 206 L22 206 Z", "#2f2a40"), path("M34 171 L50 171 L52 179 L32 179 Z", "#2f2a40"), circ(42, 192, 10, STEEL, false), circ(42, 192, 6, NAVY, false), circ(57, 183, 2.4, RED, false));
      if (x === "tray") out.push(oval(44, 184, 28, 6, STEEL), path("M34 182 C34 164 58 164 58 182 Z", "#d5dbe6"), circ(46, 167, 3.4, GOLD, false));
      if (x === "clipboard") out.push(path("M28 172 L58 168 L63 206 L33 210 Z", "#a9713c"), path("M32 177 L56 174 L60 202 L36 205 Z", WHITE, false), line("M37 184 L54 182 M38 191 L55 189 M39 198 L50 196", STEEL_D, 2.4));
      if (x === "lolly") out.push(limb("M50 192 L40 164", WHITE, 4), circ(38, 156, 13, c), line("M38 156 C42 150 48 156 42 161 C34 167 27 158 31 150", WHITE, 3));
      if (x === "fan") out.push(path("M52 196 L16 172 C22 148 52 140 72 152 Z", "#ffe9c2"), line("M52 196 L24 164 M52 196 L38 154 M52 196 L55 150", RED, 2.4), line("M17 172 C24 149 52 141 71 152", c, 4));
      if (x === "phone") out.push(path("M36 170 C36 166 60 163 61 167 L65 200 C65 204 42 207 41 203 Z", "#2a2440"), path("M40 172 L57 170 L61 197 L45 199 Z", "#8fe3ff", false));
// (these two point down, so that an arm thrown up holds them up)
      if (x === "sword") out.push(limb("M49 199 L25 249", STEEL, 6.5), line("M47 206 L27 246", "#eef2f8", 2), limb("M36 193 L61 204", GOLD, 5.5), limb("M51 195 L58 180", "#5b3b22", 7));
      if (x === "umbrella") out.push(limb("M51 200 L59 175", "#8d6430", 5.5), path("M39 199 C44 193 60 199 62 207 L43 252 C41 256 36 254 36 250 Z", c), line("M47 200 L39 249 M55 203 L41 249", mix(c, "#2b1030", 0.34), 2.4), path("M40 212 L58 219 L56 224 L39 217 Z", GOLD, false));
      if (x === "crutch") out.push(limb("M50 232 L46 140", "#c98f4a", 7), limb("M30 138 L62 136", "#a9713c", 9), limb("M38 188 L58 187", "#a9713c", 6));
      if (x === "bags") out.push(path("M22 206 L48 206 L51 240 L19 240 Z", c), line("M28 206 C28 192 42 192 42 206", WHITE, 3), path("M46 210 L72 210 L74 238 L44 238 Z", WHITE), line("M52 210 C52 198 66 198 66 210", RED, 3), path("M59 220 C62 216 67 219 65 223 L59 229 L53 223 C51 219 56 216 59 220 Z", RED, false));
      if (x === "card") out.push(path("M14 156 L64 148 L70 190 L20 198 Z", WHITE), path("M43 166 C47 159 56 163 53 171 L44 183 L33 174 C28 167 37 160 43 166 Z", RED, false));
      if (x === "box") out.push(path("M18 178 L62 178 L62 212 L18 212 Z", "#d29a55"), path("M34 178 L46 178 L46 212 L34 212 Z", "#b07a38", false), line("M18 178 L62 178", "#8d6430", 3));
    }
  }
  return join(...out);
}

/* ------------------------------------------------------------------ pinned together */

/** One piece with its cream edge under it. */
const cut = (p: Piece) => `<g fill="${CREAM}" stroke="${CREAM}" stroke-width="${EDGE}" stroke-linejoin="round" stroke-linecap="round">${p.s}</g>${p.a}`;

export type PuppetLayers = { back: string; body: string; armL: string; armR: string; head: string };

/** Everything but the face, which changes with the mood (`puppetFace`). */
export function puppetLayers(l: Look): PuppetLayers {
  const cl = cloth(l);
  const t = top(l);
  const ears = l.top === "mummy" || l.top === "santa" || l.top === "moto" ? null : both(join(circ(49, 90, 9.5, l.skin), circ(49, 90, 4.5, mix(l.skin, "#c0503a", 0.28), false)));
  const hand = extrasOn(l, "hand");
  return {
    back: t.back ? cut(t.back) : "",
    body: cut(join(cl.body, extrasOn(l, "body"))),
    // what's held goes over the hand, so it is drawn with the left arm
    armL: cut(join(cl.arm, hand)),
    armR: cut(flip(cl.arm)),
    head: cut(join(ears, path(FACE, l.skin), { s: "", a: `<path d="${FACE_SHADE}" fill="#8a2f3a" opacity=".12"/>` })),
  };
}

/** The hat or hair over the face, and glasses over that. */
export function puppetHat(l: Look): string {
  return cut(top(l).front) + extrasOn(l, "head").a;
}

export function puppetFace(m: Mood): FaceArt {
  return faceArt(m);
}

/** the board every layer is drawn on: 208 wide, 294 tall, room above the head for a tall hat */
export const PUPPET_BOX = "-4 -36 208 294";

/**
 * A player's own photo for a face: cut across at the mouth, so the top of the head flips open as it
 * talks. (`FACE` is the drawn head's own outline.)
 */
export const HEAD_PATH = FACE;
export const MOUTH_Y = 107;

/** What a mood adds to a photo, which can't change its own face: tears, a cross mark, hearts, a sweat drop. */
export function moodMarks(m: Mood): string {
  if (m === "cry") return tear(79) + tear(121);
  if (m === "angry") return arc("M138 50 L144 44 M146 54 L153 51 M134 46 L136 38", 4, RED);
  if (m === "love") return heart(58, 44) + heart(146, 40);
  if (m === "scared") return path("M150 56 C158 66 158 74 151 76 C144 74 144 66 150 56 Z", "#8fd6ff", false).a;
  if (m === "shy" || m === "drunk" || m === "laugh" || m === "proud") return blush(0.7);
  return "";
}

/**
 * The whole puppet, still, as one picture with a size of its own (the poster; the credits). `arms`: how
 * far each is lifted out from its pin, in degrees, the one on the left of the picture first.
 */
export function puppetSvg(l: Look, m: Mood = "calm", open = false, arms: [number, number] = [0, 0]): string {
  const p = puppetLayers(l);
  const f = faceArt(m);
  // (the pins are where drama.css has them)
  const left = arms[0] ? `<g transform="rotate(${arms[0]} 71.9 144.8)">${p.armL}</g>` : p.armL;
  const right = arms[1] ? `<g transform="rotate(${-arms[1]} 128.1 144.8)">${p.armR}</g>` : p.armR;
  const mouth = open ? f.open : f.shut;
  // (Santa's beard would hide his mouth)
  const top = l.top === "santa" ? puppetHat(l) + mouth : mouth + puppetHat(l);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="624" height="882" viewBox="${PUPPET_BOX}">${p.back}${right}${p.body}${left}${p.head}${f.eyes}${top}</svg>`;
}

/** A drawing as a picture's address. */
export const svgUrl = (markup: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;

/* ------------------------------------------------------------------ who wears what */

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

type Rule = [RegExp, Outfit, Top, Extra[]?, ("grey" | "own")?];

/**
 * A role's costume, by its name: the first rule that fits. Written against every role in the scene
 * library (tests/engine.test.ts lists the ones left to the everyday wardrobe), in Chinese first and
 * English for scenes players write.
 */
const RULES: Rule[] = [
  // the palace
  [/皇上|皇帝|国王|王爷(?!的|身)|太子|皇族代表|\b(king|emperor|prince)\b(?!'s)/i, "robe", "emperor"],
  [/皇后|贵妃(?!的)|才人|秀女|嫔|公主|太后(?!身)|妃子|甄嬛|白素贞|紫霞|\b(queen|consort|concubine|princess|empress)\b(?!'s)/i, "gown", "headdress", ["fan"]],
  [/太监|内务总管|灯会总管|王府管事|eunuch|chamberlain/i, "servant", "eunuch"],
  [/宫女|掌事姑姑|女官|掌衣官|侍女|小青|palace maid/i, "servant", "buns"],
  [/御厨|御膳|royal cook/i, "chef", "toque"],
  [/太医|imperial physician/i, "official", "wusha", ["box"]],
  [/侍卫|将军|统领|宫廷信使|\b(imperial guard|general)\b/i, "armor", "helmet"],
  [/外国使臣|envoy/i, "captain", "slick", ["mustache"]],
  [/侍郎|学士|主考|誊卷|户部|礼仪官|宴礼官|钦天监|宫廷画师|库房总管|小王爷的老师|师爷|minister|scribe/i, "official", "wusha"],
  [/至尊宝|孙悟空|猪八戒|唐僧|许仙|对穿肠|白展堂|吕秀才|唐伯虎|宁王|温实初|张麻子/, "servant", "messy"],
  // dressed up on purpose
  [/吸血鬼|vampire/i, "vampire", "vampire"],
  [/木乃伊|mummy/i, "mummy", "mummy"],
  [/女巫|witch/i, "witch", "witch"],
  [/圣诞老人|santa/i, "santa", "santa"],
  [/魔术师|magician/i, "tux", "tophat"],
  // the wedding
  [/^新娘$|^女方$|^the bride|^bride$|bride-to-be/i, "bride", "veil"],
  [/^新郎$|^男方$|^the groom$|^groom$|groom-to-be/i, "tux", "slick", ["badge"]],
  [/伴娘|maid of hono|bridesmaid/i, "dress", "long", ["flower"]],
  [/伴郎|best man/i, "tux", "short"],
  // the elders
  [/奶奶|外婆|姥姥|婆婆|老太太|老伴|\b(grandma|granny|grandmother)\b/i, "cardigan", "granny", ["glasses"], "grey"],
  [/爷爷|外公|姥爷|老头|退休|\b(grandpa|grandfather|retired)\b/i, "vest", "grandpa", ["mustache"], "grey"],
  // the kids
  [/小孩|小外孙|宝宝(?!的)|小朋友|\b(kid|child|little (boy|girl))\b/i, "kid", "ballcap", ["lolly"]],
  // on the job
  [/主厨|厨师|掌勺|做饭|烤肉店|\b(chef|cook)\b/i, "chef", "toque"],
  [/护士|护工|nurse|carer/i, "coat", "nurse"],
  [/医生|船医|doctor/i, "coat", "slick", ["glasses"]],
  [/船长|captain$|^captain/i, "captain", "captain"],
  [/保安|安保|夜班|巡查|营地管理员|警|\b(guard|security|police|officer|ranger)\b/i, "uniform", "cap"],
  [/外卖|快递|送便当|铲雪车|司机|delivery|courier|driver/i, "courier", "moto", ["box"]],
  [/健身|教练|体育|队长|\b(trainer|coach|fitness|sports)\b/i, "sport", "band"],
  [/前台|receptionist|front desk/i, "office", "long", ["scarf"]],
  [/管家|服务员|butler|waiter|server/i, "tux", "slick", ["tray"]],
  [/清洁|保洁|帮工|cleaner|custodian/i, "apron", "bob"],
  [/摄影|摄像|拍视频|剪辑|photograph|videograph|filming/i, "trench", "beret", ["camera"]],
  [/导演|编剧|编导|制片|监督|侦探|悬疑|解谜|director|screenwriter|producer|detective|mystery/i, "trench", "beret", ["clipboard"]],
  [/女主播|女主持/, "dress", "long", ["mic"]],
  [/主持|主播(?!的)|副播|助播|司仪|带货|拍卖|解说|讲解|天气|\b(host|presenter|mc|emcee|auctioneer|streamer)\b/i, "tux", "slick", ["mic"]],
  [/DJ|音效|技术|IT|程序|运营|统筹|调音|场务|舞台监督|\b(tech|developer|programmer|engineer|sound)\b/i, "hoodie", "headset"],
  [/女主角|船上的歌手|female lead/i, "glitter", "long", ["mic"]],
  [/主唱|歌手|明星|偶像|麦霸|伴舞|人气|女主角|男主角|超级粉丝|\b(singer|star|idol|dancer|lead)\b/i, "glitter", "star", ["mic"]],
  [/工作人员|现场|道具|计分|管理员|志愿者|策划|协调|统筹|volunteer|staff|coordinator|planner|props/i, "hoodie", "headset", ["clipboard"]],
  [/评委|评审|法官|judge|jury/i, "suit", "bob", ["glasses", "clipboard"]],
  [/化妆师|造型师|设计师|stylist|makeup|designer/i, "dress", "pony", ["scarf"]],
  [/霸总|老板(?!娘)|总裁|董事|富豪(?!夫|的)|主管|经理|经纪|科长|课长|部门负责人|主席|(?:^|[^班])主任|大人物|\b(boss|ceo|manager|president|chair|tycoon|director)\b/i, "suit", "slick"],
  [/富豪夫人|后妈|老板娘|项链的主人|tycoon's wife|stepmother/i, "dress", "long", ["pearls"]],
  [/秘书|人事|财务|行政|会计|审核|组长|班主任|老师|馆长|法律|顾问|学习委员|学霸|secretary|accountant|hr\b|teacher|adviser|lawyer/i, "office", "bob", ["glasses", "clipboard"]],
  [/实习生|应聘|新人$|新员工|新来的职员|职员|同事|销售|候选人|前辈|员工|店员|派遣|\b(intern|candidate|colleague|coworker|salesperson|new hire|junior)\b/i, "office", "short"],
  // the family (an ex first: 小美的前任 is not 小美)
  [/前任|前男友|前女友|\bex\b/i, "trench", "messy", ["scarf"]],
  [/^寿星$|过生日|birthday (guest|star|girl|boy)|debutante/i, "tee", "party"],
  [/妈妈|阿姨|姨妈|大姨|姑|舅妈|伯母|婶|儿媳|女房东|摊主|\b(mom|mother|aunt|auntie|maman)\b/i, "apron", "perm"],
  [/爸爸|叔|舅|伯|老公|女婿|业主|\b(dad|father|uncle|husband|baba)\b/i, "vest", "short", ["mustache"]],
  [/女儿|姐|妹|女友|女朋友|闺蜜|老婆|女孩|女生|小姐|小美|侄女|\b(daughter|sister|girlfriend|bestie|wife|girl|niece)\b/i, "dress", "pony"],
  [/儿子|弟|哥|男友|男朋友|少爷|孙子|外甥|小伙|校草|室友|兄弟|\b(son|brother|boyfriend|nephew|roommate|guy)\b/i, "hoodie", "messy"],
  // famous scenes: the women in them (the rest get the everyday wardrobe)
  [/柳飘飘|佟湘玉|郭芙蓉|雪姨|依萍|傅文佩|韩朵朵|露丝|瑞秋|珍妮|沙拉碧|蕾吉娜|格雷琴|凯蒂|凯伦|朱丽叶|格蒂|莫伊拉|艾莉|林品如|苏丽珍|黄小仙|马冬梅|秋雅|罗子君|凌玲|顾佳|林有有|翠平|太太|亚历克斯|汉娜|唐娜|苏菲|凯莉|布里吉特|薇薇安|玛格丽特/, "dress", "long"],
];

/**
 * The people of the famous scenes, by name: the kind of clothes their story is in (a soldier's, a scholar's, a qipao),
 * never the film's own. Before the rules, which would have dressed half of the men for a party: a name says nothing
 * about who has it (tests/drama-stage.test.ts: nobody in a famous scene is left to chance).
 */
const FAMOUS: Record<string, [Outfit, Top, Extra[]?, "grey"?]> = {
  至尊宝: ["servant", "band"],
  紫霞仙子: ["hanfu", "updo", ["sword"]],
  尹天仇: ["jacket", "messy"],
  柳飘飘: ["dress", "long"],
  "陈永仁（卧底）": ["jacket", "messy"],
  "刘建明（内鬼）": ["suit", "slick"],
  佟湘玉: ["hanfu", "updo"],
  白展堂: ["servant", "band", ["tray"]],
  郭芙蓉: ["hanfu", "buns"],
  吕秀才: ["servant", "scholar"],
  大忽悠: ["trench", "short", ["crutch"]],
  张麻子: ["gownman", "fedora"],
  "老二（弟兄）": ["servant", "straw"],
  师爷: ["gownman", "melon", ["glasses"]],
  女儿国国王: ["hanfu", "updo", ["fan"]],
  唐僧: ["monk", "monk"],
  孙悟空: ["servant", "band"],
  猪八戒: ["monk", "ears"],
  白素贞: ["hanfu", "updo"],
  许仙: ["servant", "scholar", ["umbrella"]],
  小青: ["hanfu", "buns"],
  李云龙: ["army", "fieldcap"],
  二营长: ["army", "messy"],
  政委: ["army", "fieldcap", ["glasses"]],
  警卫员: ["army", "fieldcap"],
  唐伯虎: ["servant", "scholar", ["fan"]],
  对穿肠: ["servant", "scholar", ["mustache"]],
  宁王: ["robe", "wusha"],
  温实初: ["official", "wusha", ["box"]],
  雪姨: ["qipao", "perm", ["pearls"]],
  依萍: ["qipao", "bob"],
  傅文佩: ["cardigan", "updo"],
  陆振华: ["army", "peaked", ["mustache"]],
  书桓: ["suit", "slick", ["camera"]],
  车载语音: ["robot", "robot"],
  刘启: ["space", "short"],
  韩朵朵: ["space", "pony"],
  苏丽珍: ["qipao", "updo"],
  周慕云: ["suit", "slick"],
  艾莉: ["dress", "long"],
  洪世贤: ["suit", "slick"],
  林品如: ["dress", "bob"],
  黄小仙: ["jacket", "bob"],
  陆然: ["trench", "short"],
  夏洛: ["suit", "messy"],
  马冬梅: ["apron", "pony"],
  秋雅: ["bride", "veil"],
  罗子君: ["dress", "long", ["bags"]],
  陈俊生: ["suit", "short", ["glasses"]],
  凌玲: ["office", "bob"],
  顾佳: ["dress", "bob", ["pearls"]],
  林有有: ["hoodie", "pony"],
  许幻山: ["jacket", "short"],
  余则成: ["suit", "fedora", ["glasses"]],
  翠平: ["apron", "pony"],
  "站长（上司）": ["army", "peaked"],
  杰克: ["vest", "flatcap"],
  露丝: ["dress", "long", ["scarf"]],
  黑武士: ["armor", "helmet"],
  卢克: ["servant", "messy", ["sword"]],
  罗斯: ["vest", "slick"],
  钱德勒: ["office", "short"],
  瑞秋: ["dress", "long"],
  偷听的朋友: ["hoodie", "short"],
  杰塞普上校: ["army", "peaked"],
  卡菲中尉: ["captain", "short"],
  罗德: ["sport", "short"],
  杰瑞: ["suit", "slick", ["phone"]],
  阿甘: ["kid", "short"],
  珍妮: ["dress", "pony"],
  坏孩子: ["jacket", "ballcap"],
  凯文: ["kid", "messy"],
  拉飞奇: ["onesie", "ears"],
  "木法沙（国王）": ["onesie", "crown"],
  "沙拉碧（王后）": ["onesie", "crown", ["pearls"]],
  动物们: ["onesie", "ears"],
  蕾吉娜: ["dress", "long"],
  格雷琴: ["dress", "bob"],
  凯蒂: ["jacket", "pony"],
  凯伦: ["dress", "pony"],
  海格: ["trench", "messy", ["mustache"]],
  哈利: ["hoodie", "messy"],
  弗农姨父: ["vest", "short", ["mustache"]],
  达力: ["kid", "ballcap", ["lolly"]],
  马克: ["trench", "messy", ["card"]],
  朱丽叶: ["cardigan", "long"],
  布朗博士: ["coat", "grandpa", ["glasses"], "grey"],
  马蒂: ["hoodie", "ballcap"],
  "E.T.": ["space", "antennae"],
  艾略特: ["hoodie", "messy"],
  格蒂: ["kid", "pony"],
  莫伊拉: ["dress", "bob", ["pearls"]],
  大卫: ["apron", "slick"],
  伊尼戈: ["vest", "messy", ["sword"]],
  鲁根伯爵: ["captain", "slick", ["mustache"]],
  本杰明: ["suit", "short"],
  罗宾逊太太: ["dress", "perm", ["pearls"]],
  亚历克斯: ["trench", "perm"],
  丹: ["suit", "short"],
  汉娜: ["dress", "long"],
  雅各布: ["suit", "slick"],
  唐娜: ["dress", "perm"],
  苏菲: ["dress", "long", ["flower"]],
  凯莉: ["bride", "veil"],
  "马克·达西": ["trench", "slick", ["scarf"]],
  丹尼尔: ["suit", "messy"],
  布里吉特: ["cardigan", "bob"],
  诺亚: ["vest", "messy"],
  薇薇安: ["dress", "long", ["bags"]],
  玛格丽特: ["suit", "long"],
  安德鲁: ["office", "short", ["clipboard"]],
};

/** Everyone the rules don't name: today's clothes, a different mix for each role. */
const EVERYDAY: [Outfit, Top, Extra[]][] = [
  ["tee", "messy", []],
  ["dress", "long", []],
  ["hoodie", "short", []],
  ["cardigan", "bob", []],
  ["tee", "pony", ["phone"]],
  ["office", "short", ["glasses"]],
  ["trench", "bob", ["scarf"]],
  ["hoodie", "ballcap", []],
  ["dress", "bob", ["pearls"]],
  ["vest", "short", ["glasses"]],
];

/** Which clothes a role wears by name alone (null: nothing in it says). */
export function costumeOf(name: { zh: string; en: string }): { outfit: Outfit; top: Top; extras: Extra[]; grey: boolean } | null {
  const known = FAMOUS[name.zh];
  if (Array.isArray(known)) return { outfit: known[0], top: known[1], extras: known[2] ?? [], grey: known[3] === "grey" };
  for (const [re, outfit, topName, extras = [], tone] of RULES) if (re.test(name.zh) || (/[a-z]/i.test(name.zh) || !name.zh ? re.test(name.en) : false)) return { outfit, top: topName, extras, grey: tone === "grey" };
  return null;
}

/**
 * One actor's puppet: the role's costume, in the actor's colour, with skin and hair that stay the
 * same for that person all night. A palace role no rule names still dresses for the palace.
 */
export function lookFor(role: { zh: string; en: string }, who: string, color: string, palace = false): Look {
  const seed = hash(who);
  const c = costumeOf(role);
  const any: [Outfit, Top, Extra[]] = palace ? ["servant", "messy", []] : EVERYDAY[hash(role.zh || role.en || who) % EVERYDAY.length];
  return {
    outfit: c?.outfit ?? any[0],
    top: c?.top ?? any[1],
    extras: c?.extras ?? any[2],
    color,
    skin: SKINS[seed % SKINS.length],
    hair: c?.grey ? GREY : HAIRS[(seed >>> 5) % HAIRS.length],
  };
}
