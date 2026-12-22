/**
 * 台子贴图的地址：plates.ts 填（Vite 才认 import.meta.glob），拍关卡图的脚本自己填。
 * 单独一个文件：不带 Pixi，大厅那边用远景画的地址时不会跟着把整个画面下下来。
 */
/** 有贴图的材质（art/tex/<名字>.webp，scripts/textures.py 画的）。 */
export type Paint = 'cloth' | 'wood' | 'ceramic' | 'metal' | 'ice' | 'snow' | 'brick' | 'hull' | 'bamboo';

export const PAINTS: Partial<Record<Paint, string>> = {};
