/** 每一关的小图（scripts/level-shots.mjs 拍的真画面）和六个世界的颜色。没有图的（自制关、新关）用那个世界的远景画。 */
import { PLATES, type PlateId } from '../render/plates';
import { h } from './dom';

const files = import.meta.glob('../../art/shots/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const SHOTS = new Map(Object.entries(files).map(([path, url]) => [/([^/]+)\.webp$/.exec(path)?.[1] ?? '', url]));

export const WORLD_COLOR: Record<string, string> = { table: '#a8332c', van: '#5a4f9c', kitchen: '#b06a2c', snow: '#6d86cf', house: '#2f4479', space: '#4c3a94' };

/** 一关的小图在哪儿（电视局的手柄拿它糊成背景）。 */
export const shotUrl = (id: string, world: string): string | undefined => SHOTS.get(id) ?? PLATES[world as PlateId] ?? PLATES.table;

/** 一张小图；lazy：滚到了才下载（关卡地图里一大串）。 */
export function shot(id: string, world: string, lazy = true): HTMLElement {
  const url = shotUrl(id, world);
  const box = h('span', { class: 'shot', style: `--w:${WORLD_COLOR[world] ?? WORLD_COLOR.table}` });
  if (url) {
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    if (lazy) img.loading = 'lazy';
    img.src = url;
    box.append(img);
  }
  return box;
}
