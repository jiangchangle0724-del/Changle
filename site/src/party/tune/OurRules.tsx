import "./how.css";

/** 一人一首 in the rules sheet: on one phone that goes round, or (`net`) with everyone on their own. */
export function OurRules({ zh, custom, net = false }: { zh: boolean; /** the house has its own penalty */ custom: boolean; net?: boolean }) {
  const sip = custom ? "受罚" : "喝一口";
  return (
    <div className="hw-rules">
      <p>
        {zh
          ? net
            ? "一人一首：每人在自己手机上偷偷放一首歌，题目一样，比如「今年单曲循环最多的一首」。打歌名、歌手或者首字母都能找（qt 是晴天）。都放好了，主人开始放。"
            : "一人一首：手机传一圈，每人偷偷放一首歌，题目一样，比如「今年单曲循环最多的一首」。打歌名、歌手或者首字母都能找（qt 是晴天）。都放好了，手机放桌子中间，点「开始放」。"
          : net
            ? "Our Mixtape: everyone sneaks a song in from their own phone, all to the same question. Search by title or singer. When everyone's in, the host puts the record on."
            : "Our Mixtape: the phone goes round and everyone sneaks a song in, all to the same question. Search by title or singer. When everyone's in, put the phone in the middle and play it."}
      </p>
      <p>
        {zh
          ? net
            ? `先猜歌名，跟平常一样，越早越值钱，没猜到的${sip}。放到自己那首，你猜对也不算分，随便点一个，别露馅。`
            : `歌响了，谁听出来就拍自己的团子，10 秒内从四个歌名里点出对的，越早越值钱，答错${sip}。放到自己那首别出声：一拍就露馅，${sip}。`
          : net
            ? `First, name the song as usual: sooner is worth more, and a miss ${custom ? "takes the penalty" : "is a sip"}. On your own song you can't score: tap any title and don't let on.`
            : `Know the song? Slap your own dumpling and pick the right one of four titles in 10 seconds: sooner is worth more, wrong ${custom ? "takes the penalty" : "is a sip"}. Keep a straight face on your own: slap it and you've given yourself away, and ${custom ? "take the penalty" : "drink"}.`}
      </p>
      <p>
        {zh
          ? net
            ? `再猜是谁放的：猜中加 1 分；没人猜中，放歌的人加 1 分。要是整桌没人听出歌名，放歌的人${sip}。`
            : `答对的人再猜是谁放的：猜中加 1 分，没猜中，放歌的人加 1 分。要是整桌没人听出歌名，放歌的人${sip}。最后一名${custom ? "受罚" : "喝两口"}。`
          : net
            ? `Then guess whose it was: a point if you're right, a point for its owner if nobody is. If nobody knew the song at all, its owner ${custom ? "takes the penalty" : "drinks"}.`
            : `Whoever gets it guesses whose it was: a point if they're right, a point for its owner if not. If nobody knew the song at all, its owner ${custom ? "takes the penalty" : "drinks"}. Last place ${custom ? "takes the penalty" : "drinks two"}.`}
      </p>
    </div>
  );
}
