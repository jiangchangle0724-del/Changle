import { usePenaltyText, useStore } from "../../store";
import { Face } from "./Cards";
import { SHOWN } from "./scene";

/**
 * How it's played, for someone who has never seen it: what you are after, the one odd thing (the two
 * jacks), how a hand goes, and what it scores. Shared by the phone's own game and the online table.
 */
export function EuchreRules() {
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  return (
    <div className="eu-rules">
      <p>
        <b>{zh ? "一句话" : "In a sentence"}</b>
        {zh ? "四个人两队，对面是队友。每人五张牌，一人出一张，最大的那张拿走这一墩。叫主的一队要拿到三墩。" : "Four players, two teams, your partner across from you. Five cards each; everyone plays one, and the highest takes the trick. The team that names trump needs three of the five."}
      </p>
      <p>
        <b>{zh ? "谁最大" : "What beats what"}</b>
        {zh ? "主牌压过别的牌。主牌里 J 最大，是大王；同颜色的另一张 J 是小王，也算主牌。红心做主时从大到小：" : "Trump beats everything else. The jack of trump is the highest card, and the other jack of the same colour comes second and counts as trump too. With hearts as trump, from the top:"}
      </p>
      <div className="eu-rules-order" aria-hidden="true">
        {SHOWN.map((c) => (
          <span key={c} className="ec-still">
            <Face card={c} trump="H" zh={zh} />
          </span>
        ))}
      </div>
      <p>
        <b>{zh ? "叫主" : "Naming trump"}</b>
        {zh
          ? "发完牌翻开一张。从庄家左边起，每人说要还是不要让这个花色做主；有人要，庄家就把这张拿进手里，再扔掉一张。都不要，就再转一圈，可以叫别的花色，转回庄家时庄家必须叫。"
          : "One card is turned up. From the dealer's left, each player takes its suit as trump or passes. If someone takes it, the dealer picks that card up and throws one away. If nobody does, go round again and name any other suit; if it gets back to the dealer, the dealer has to."}
      </p>
      <p>
        <b>{zh ? "出牌" : "Playing"}</b>
        {zh
          ? "有同花色必须跟；没有，出什么都行，也可以用主牌压。点一下牌就出，往上一甩更有劲。不想等电脑，点一下桌子。没看清刚才谁出了什么，点写着“主”的圆牌。"
          : "Follow the suit that was led if you can. If you can't, play anything, trump included. Tap a card to play it, or flick it up for more bang. Tap the table to hurry the computers. Missed what was played? Tap the round trump button."}
      </p>
      <p>
        <b>{zh ? "得分" : "Scoring"}</b>
        {zh ? "看叫主的一队拿了几墩：" : "It goes by the tricks of the team that named trump:"}
      </p>
      <ul className="eu-rules-score">
        {(zh
          ? ([
              [3, "三墩或四墩", "1 分"],
              [5, "五墩全拿", "2 分"],
              [5, "单干全拿（队友歇着）", "4 分"],
              [2, "不到三墩，叫“被尤克”", "对方 2 分"],
            ] as const)
          : ([
              [3, "Three or four", "1 point"],
              [5, "All five", "2 points"],
              [5, "All five alone, partner out", "4 points"],
              [2, "Under three: “euchred”", "2 to the others"],
            ] as const)
        ).map(([n, how, score]) => (
          <li key={how}>
            <span aria-hidden="true">
              {[0, 1, 2, 3, 4].map((k) => (
                <i key={k} className={k < n ? "is-on" : undefined} />
              ))}
            </span>
            {how}
            <strong>{score}</strong>
          </li>
        ))}
      </ul>
      <p>{custom ? (zh ? "惩罚：被尤克的一队受罚，最后输的一队也受罚。" : "Penalties: the team that gets euchred takes one, and so does the team that loses the game.") : zh ? "罚酒：被尤克的一队喝一口，最后输的一队喝两口。" : "Drinks: get euchred, take a sip. The team that loses the game drinks two."}</p>
    </div>
  );
}
