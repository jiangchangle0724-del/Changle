/** 国王游戏 · how it's played, in seven lines: the ? on every screen of it. */
export function Rules({ custom, zh, phone }: { custom: boolean; zh: boolean; phone?: boolean }) {
  const lines = zh
    ? [
        phone ? "手机传一圈，每人拔一支签，只有自己能看。" : "每人在自己手机上拔一支签，只有自己能看。",
        "一支是皇冠，其他是号码。签比人多一支，剩下那支是国王自己的号，谁都不许看，国王也不行。",
        "大家一起敲鼓，皇冠落在谁头上，谁就是国王。",
        "国王挑一道旨意，或者自己说一道，然后点号。只点号码，不点名字，所以可能点到自己。",
        "旨意上有国旗的，是那个国家真有的玩法。写着「天意」的，等找到人，转轮当场转出来做什么。",
        `国王也能点支舞：盖了章，老师当场教两个动作，歌一放就一起跳。${phone ? "把手机立起来，大家都看得见。" : "有大屏幕就在大屏幕上跳，没有就围着国王的手机跳。"}`,
        custom ? "被点到的人照做。不做就受罚，或者造反：抛一次皇冠，赢了国王受罚两次，输了自己受罚两次。" : "被点到的人照做。不做就喝一口，或者造反：抛一次皇冠，赢了国王喝两口，输了自己喝两口。",
      ]
    : [
        phone ? "Pass the phone round. Everyone pulls a stick and looks at it alone." : "Everyone pulls a stick on their own phone and looks at it alone.",
        "One is the crown, the rest are numbers. There's one more stick than there are people: the last one is the king's own number, and nobody may look at it, not even the king.",
        "Everyone drums. Whoever the crown lands on is king.",
        "The king picks an order, or makes one up, then calls numbers, never names. So the king can call himself.",
        "An order with a flag is a real game or custom from that country. One marked Fate isn't decided until they're found: then it spins, and says what to do.",
        `Or the king picks a dance: once it's sealed, a coach shows them two moves, the song plays, and they dance it${phone ? ". Prop the phone up where everyone can see." : ", on the big screen if there is one, or round the king's phone."}`,
        custom ? "Whoever's called does it. Or takes the penalty. Or revolts: the crown is tossed. Win and the king takes the penalty twice, lose and it's twice for you." : "Whoever's called does it. Or takes a sip. Or revolts: the crown is tossed. Win and the king takes two sips, lose and it's two for you.",
      ];
  return (
    <ol className="kg-rules">
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ol>
  );
}
