// 商品问答 (src/engine/questions.ts): a question and an answer as they're sent, and the push to the shop.
import { describe, expect, it } from "vitest";
import { questionMessage } from "../src/engine/push";
import { ANSWER_MAX, QUESTION_MAX, readAnswer, readQuestion } from "../src/engine/questions";

describe("商品问答", () => {
  it("a question is one tidy line of its length, from a phone with its word for itself", () => {
    expect(readQuestion({ words: "  煮粥\\n好吃吗？ ".replace("\\n", "\n"), asker: "askeraaaaaaaaaaaaa" })).toEqual({ words: "煮粥 好吃吗？", asker: "askeraaaaaaaaaaaaa" });
    expect(readQuestion({ words: "问".repeat(QUESTION_MAX + 5), asker: "askeraaaaaaaaaaaaa" })).toMatchObject({ words: "问".repeat(QUESTION_MAX) });
    for (const bad of [{ words: "  ", asker: "askeraaaaaaaaaaaaa" }, { words: "好吃吗", asker: "ASKER-not-ok" }, { words: "好吃吗" }, { words: 5, asker: "askeraaaaaaaaaaaaa" }, null, []]) expect(readQuestion(bad)).toBe("bad");
  });

  it("an answer keeps its lines, cut to its length; nothing said is nothing", () => {
    expect(readAnswer("  煮粥很香\n米油多  ")).toBe("煮粥很香\n米油多");
    expect(readAnswer("答".repeat(ANSWER_MAX + 5))).toBe("答".repeat(ANSWER_MAX));
    for (const bad of ["", "   ", 5, null]) expect(readAnswer(bad)).toBe("bad");
  });

  it("alerts the shop without showing the product or question", () => {
    expect(questionMessage("zh", "0123456789abcdef", "rice", "五常大米 10kg", "煮粥好吃吗？")).toEqual({ t: "有人提问了", b: "", u: "/tuan/my/shop?shop=rice&open=questions", g: "question-0123456789abcdef" });
    expect(questionMessage("en", "0123456789abcdef", "rice", "Rice", "Good for congee?")).toMatchObject({ t: "New product question", b: "" });
  });
});
