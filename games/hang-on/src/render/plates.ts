/**
 * 远景画和台子贴图的地址（Vite 才认 import.meta.glob，所以单独放这里）：`games/hang-on/art/<世界>-far.webp`，
 * 节日关可以有自己的一张（`xmas-far.webp`，没有就用那个世界的）。
 * 主机页和开发页把它交给 Stage.create；关卡审查页（esbuild 打包）自己给地址。
 */
import type { FestId } from '../fest';
import type { WorldId } from './art';
import { PAINTS, type Paint } from './paints';

export type PlateId = WorldId | FestId;

const files = import.meta.glob('../../art/*-far.{webp,jpg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const PLATES: Partial<Record<PlateId, string>> = {};
for (const [path, url] of Object.entries(files)) {
  const m = /\/(table|van|kitchen|snow|house|space|xmas|cny|midautumn|halloween)-far\.\w+$/.exec(path);
  if (m) PLATES[m[1] as PlateId] = url;
}

// 台子的贴图：Stage 换关的时候按名字去 PAINTS 里拿
for (const [path, url] of Object.entries(import.meta.glob('../../art/tex/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)) {
  const name = /\/(\w+)\.webp$/.exec(path)?.[1];
  if (name) PAINTS[name as Paint] = url;
}
