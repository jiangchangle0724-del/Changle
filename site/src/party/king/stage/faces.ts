/**
 * 国王游戏 · the faces as one sheet, printed on the front of everyone as on a vinyl toy: a change of
 * mood is only a different corner of the sheet.
 */
import type * as THREE from "three";
import { CELL_H, CELL_W, MOODS, paintFace, type Mood } from "../faceArt";
import { canvasTexture } from "./kit";

export { FACE_BOX, type Mood } from "../faceArt";
const COLS = 4;
const ROWS = 4;

export const faceUv = (m: Mood): [number, number] => {
  const i = MOODS.indexOf(m);
  return [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS];
};
export const FACE_REPEAT: [number, number] = [1 / COLS, 1 / ROWS];

export function faceSheet(): THREE.CanvasTexture {
  return canvasTexture(CELL_W * COLS, CELL_H * ROWS, (g) => {
    MOODS.forEach((m, i) => {
      g.save();
      g.translate((i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H);
      g.beginPath();
      g.rect(0, 0, CELL_W, CELL_H);
      g.clip();
      paintFace(g, m);
      g.restore();
    });
  });
}
