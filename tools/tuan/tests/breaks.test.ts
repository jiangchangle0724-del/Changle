import { describe, expect, it } from "vitest";
import { piecesOf } from "../src/engine/breaks";

describe("where a drawn line may end (src/engine/breaks.ts)", () => {
  it("loses nothing", () => {
    for (const text of ["招牌手工猪肉白菜水饺（全家福大份装，五十只）", "Pork & napa dumplings, 50 pcs (frozen)", " 6 寸 巴斯克 $35 / 个", "「芋泥」麻薯……", "", "  "]) expect(piecesOf(text).join(""), text).toBe(text);
  });
  it("keeps a comma and a closing bracket with what's before them, and an opening one with what's after", () => {
    for (const text of ["水饺（全家福大份装，五十只）、馄饨。", "芋泥（少糖）,抹茶 (iced), 2 份！", "说「好吃」的人"]) {
      for (const piece of piecesOf(text)) {
        expect(piece, text).not.toMatch(/^[，。、！？；：）」』】》,.!?;:)\]]/u);
        expect(piece, text).not.toMatch(/[（「『【《([]\s*$/u);
      }
    }
  });
  it("breaks other words only at their spaces", () => {
    expect(piecesOf("ready-to-cook dumplings 50pcs")).toEqual(["ready-to-cook ", "dumplings ", "50pcs"]);
  });
  it("keeps a Chinese word whole", () => {
    const pieces = piecesOf("温哥华的手工饺子");
    expect(pieces).toContain("温哥华");
    expect(pieces.length).toBeLessThan(8);
  });
});
