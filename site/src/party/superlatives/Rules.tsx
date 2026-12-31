import type { usePenaltyText } from "../../store";

export type Mode = "point" | "secret" | "whisper";

/** What each way of handing out the awards is called. */
export const modeName = (m: Mode, zh: boolean) => ({ point: zh ? "一起指" : "Point", secret: zh ? "悄悄投" : "Secret vote", whisper: zh ? "偷偷问" : "Paranoia" })[m];

/** And how it goes, in a line: in the settings sheet under the choice, and in the rules. `net`: everyone has their own phone. */
export function modeNote(m: Mode, zh: boolean, custom: boolean, net = false): string {
  if (m === "point") return zh ? "手机放中间，数到三一起指人" : "The phone in the middle: on three, everyone points";
  if (m === "secret")
    return net
      ? zh
        ? "每个人在自己手机上偷偷投，投完轮流上来拆信封"
        : "Everyone votes on their own phone, then someone opens the envelope"
      : zh
        ? "手机传一圈，每人一口气投完，再一起拆信封"
        : "The phone goes round once, everyone votes on every award, then you open the envelopes";
  return zh ? `一个人偷看题目，当众点名。被点的人${custom ? "受罚" : "喝一口"}才能看题` : `One person reads the title alone and names someone, who ${custom ? "pays" : "drinks"} to see it`;
}

/** The rules sheet: only the ways this table can play. */
export function Rules({ zh, custom, net = false, real = false, ours = false }: { /** 特辣 is on: its winners can prove it */ real?: boolean; /** AI 写你们的奖: some of tonight's titles were written about the people here */ ours?: boolean; zh: boolean; custom: ReturnType<typeof usePenaltyText>["isCustom"]; net?: boolean }) {
  const pays = zh ? (custom ? "受罚" : "喝一口") : custom ? "takes the penalty" : "drinks";
  return (
    <>
      <p>{zh ? "每轮一个称号，给全场最像的那个人。" : "Every round has one title, for whoever at the table fits it best."}</p>
      {!net && (
        <p>
          <strong>{modeName("point", zh)}</strong> {modeNote("point", zh, custom)}
          {zh ? "，被指最多的上台领奖。" : ". Most fingers takes the award."}
        </p>
      )}
      <p>
        <strong>{modeName("secret", zh)}</strong> {modeNote("secret", zh, custom, net)}
        {zh ? "。不能投自己，谁投了谁也不会公布。" : ". Not for yourself, and nobody ever learns who voted for whom."}
      </p>
      <p>
        <strong>{modeName("whisper", zh)}</strong> {modeNote("whisper", zh, custom)}
        {zh ? "。所有题目最后一起公布。" : ". Every title comes out at the end."}
      </p>
      <p>{zh ? `拿奖的人${pays}，平手一起。台下的人点自己的团子，往台上扔花。最后拍一张大合照，每个人都有一个称号。` : `Whoever wins ${pays}; a tie does it together. The rest tap themselves to throw things at the stage. The night ends with a group photo, and everyone goes home with a title.`}</p>
      {real && (
        <p>
          <strong>{zh ? "来真的" : "For real"}</strong>{" "}
          {zh
            ? `特辣的奖，得奖的人可以当场证明：做到了，别人${custom ? "受罚" : "都喝一口"}；不敢，自己${custom ? "受罚两次" : "喝两口"}。碰到别人的，人家随时可以说不。`
            : `Whoever wins an Extreme title can prove it on the spot. Done, and everybody else ${custom ? "takes the penalty" : "drinks"}. Too shy, and it's ${custom ? "the penalty, twice" : "two sips"} for them. Anyone they'd have to touch can say no.`}
        </p>
      )}
      {ours && (
        <p>
          <strong>{zh ? "AI 写你们的奖" : "Awards about you"}</strong>{" "}
          {zh ? `每个奖写的都是你们当中一个人。颁完才揭晓是谁：颁给了别人，写的那个人也${custom ? "受罚" : "跟着喝一口"}。` : `Each of these was written about one of you. Once it's given, you find out who: if it went to somebody else, that person ${custom ? "takes the penalty" : "drinks"} too.`}
        </p>
      )}
      <p>
        {zh
          ? `想换题库或玩法，${net ? "主人" : ""}随时点灯牌下面的「换题库」${net ? "" : "，或者右上角的 ⋯"}。拍完合照也能换了再来几个。`
          : `For other titles, or another way to play, ${net ? "the host taps" : "tap"} Packs under the sign at any time${net ? "" : ", or the ⋯ at the top"}. You can switch after the photo too, before a few more.`}
      </p>
      {!net && (
        <p>
          {zh
            ? "点错了人能马上改，没看清就再数一次。有人晚到、先走，或者还没写名字，点右上角 ⋯ 里的「谁来了」，不影响已经颁出去的奖。"
            : "Tapped the wrong person? Take it back, or count again. Somebody late, leaving early or still without a name? Tap Who's here in the ⋯ at the top. Awards already given stay given."}
        </p>
      )}
      <p>
        {zh
          ? `不用颁完也能收场：两个奖中间${net ? "主人" : ""}点「收场」，马上拍大合照。`
          : `You don't have to give every award: between two of them ${net ? "the host taps" : "tap"} Wrap up, and the group photo is next.`}
      </p>
    </>
  );
}
