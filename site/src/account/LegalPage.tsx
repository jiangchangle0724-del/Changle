import { useEffect } from "react";
import { TopBar } from "../components/TopBar";
import { LIGHTS, setLight } from "../lib/motion";
import { useStore } from "../store";

/**
 * changle.ca/privacy and /terms: what's kept about people and what the rules are, in words anyone
 * reads in two minutes. True to the code (docs/legal/site-data-inventory.md): change them together, and
 * the date with them. The long versions for a lawyer are drafts in docs/legal/.
 */
const DAY = { zh: "2027 年 1 月 2 日", en: "January 2, 2027" };
const MAIL = "jiangchangle0724@gmail.com";
type Part = [title: string, lines: string[]];

const PRIVACY: { zh: Part[]; en: Part[] } = {
  zh: [
    ["谁在管", ["changle.ca 由 Steve Jiang 个人运营，在温哥华。想问什么、想要一份自己的资料，写信给 MAIL。"]],
    [
      "我们知道你什么",
      [
        "不登录：所有派对游戏都能玩。昵称、设置、来过几次和一个随机编号只存在你的手机上，断线了好坐回原来的座位。",
        "登录以后：邮箱、昵称、年龄段、性别；愿意填的话，还有生日（只有几月几号）、城市、手机号、简介、头像和公仔。",
        "用 Google 登录：Google 只告诉我们你的邮箱、名字和一个编号。密码、通讯录和别的，我们看不到。",
        "你用的时候：玩过的游戏和同桌的人、好友和聊天、许的愿、投的稿、下的单、收藏的活动，还有在哪几台手机上登录过（好认出陌生的）。",
        "登录以后在哪里用：哪种手机和浏览器、网络地址（IP），还有按网络估的城市。最后一次用过之后再留 90 天，账号被偷了、有人捣乱的时候好查。你自己的，在「我的」的「账号与安全」里看得到。",
        "不登录时的网络地址：只用来挡攻击、限次数，过一会儿就忘。换邮箱这种大事会跟账号记在一起，账号被偷了好查。来找漏洞的（去了没有任何一页会带人去的地址，或者填了表单里看不见的格子），它的网络地址和浏览器留 90 天，好挡住它。",
        "每天的总数：打开几次、开了几局、从哪里来。只有数字，不知道是谁。",
        "页面出错的时候：哪一页、出了什么错、哪种手机和浏览器，好去修。不知道是谁，你写的字也不带。",
      ],
    ],
    ["谁看得到", ["邮箱、手机号、年龄和生日，还有在哪里登录过：你自己，和管网站的 Steve。别的玩家看不到。", "管网站的 Steve 能看到账号里的资料和玩过哪些游戏，也能请人离开、不让进来。你们的聊天，后台里没有。", "知道你邮箱或手机号的人，能用它给你发好友请求；有没有这个人，我们不告诉他。不想这样，在「编辑资料」里关掉。你用邮箱或手机号找朋友，我们只记一个认不回原样的记号，30 天后删掉。", "昵称、头像、城市、性别和简介，在你的主页上，登录了的人看得到。", "名片和合照上有你的昵称和公仔。你发给谁，谁扫码都看得到这两样，不用登录。", "不卖资料，不放广告。"]],
    [
      "替我们干活的公司",
      [
        "Cloudflare：网站和资料都放在它的服务器上，有的在加拿大以外。",
        "Resend：替我们发验证码和通知。",
        "Google：用 Google 登录、找餐厅、画头像、认小票时。",
        "Anthropic：AI 出题、写剧本、点评时，只送题目的要求，不送你的名字。神回复给回答配翻译时，送题目和大家写的回答，不送是谁写的。真心话大冒险里你们自己写的题、主人自己写的惩罚配翻译时，送那句话，桌上每个人的名字换成编号，也不送是谁写的。最佳称号写你们的奖时，送你们写的那几句，桌上每个人的名字换成字母。",
        "Stripe：买会员时。卡号直接给它，我们看不到。",
      ],
    ],
    [
      "放的歌来自 YouTube",
      [
        "打碟这些放歌的地方，用的是 YouTube 的服务（YouTube API Services）。搜歌时，你打的字会送到 YouTube；歌的封面从 YouTube 拿；视频在电视上的 YouTube 播放器里放，它可能在那台电视上存东西。这些按 Google 的隐私政策：https://policies.google.com/privacy",
        "搜到的结果最多留 28 天，不记是谁搜的。",
        "从手机传给电视的歌、视频和照片不存在我们这里，只经过一下就到那台电视。歌和视频在那台电视的浏览器里最多留 7 天，照片关掉页面就没了。",
      ],
    ],
    [
      "猜歌名的歌来自 Apple",
      ["试听和封面，你的手机直接从 Apple 拿。玩「一人一首」找歌，先在我们自己的歌单里找，不出你的手机；歌单里没有，才把你打的字送到 Apple 的搜索，不带你是谁。Apple 的隐私政策：https://www.apple.com/legal/privacy/"],
    ],
    ["留多久，怎么删", ["账号在，资料就在。在「我的」点「删除账号」，马上删掉；用过 MoneyLens 的等 7 天，怕是别人替你点的。", "温村好物下过的单，店家还要留着对账，只是不再连着你的账号。", "领过生日会员的，那个邮箱留一个记号到年底，免得一年领两次。从记号看不出邮箱是什么。", "备份最多再留 30 天。"]],
    ["小工具自己的说明", ["随便：changle.ca/eat/privacy。温村好物：changle.ca/tuan/privacy。MoneyLens 在它自己的页面上。", "约时间（changle.ca/when）：不用登录。聚会的名字、日子、去哪儿，还有大家填的名字和时间，存在我们这里，拿到聚会链接的人都看得到。60 天后全部删掉；定了每周都这个时间的，60 天没人打开就删掉。", "抓紧了（changle.ca/hang-on）：不用登录。按了「让朋友来追」，你起的名字、样子、用时和那一次是怎么爬的，存在我们这里，拿到链接的人都看得到；点开链接追完的人，名字、样子和用时也一样。30 天没人追就全部删掉。每日一关一到顶就上当天的排行榜：名字、样子和用时，大家都看得到；第一名那一次是怎么爬的也留着，陪后来的人一起爬。这些留 14 天。", "趁热打铁（changle.ca/g/strike-while-hot）：一人一部手机玩的时候，同桌的手机直接连在一起，动作才来得及，所以它们互相知道对方的网络地址。连不上的，从我们这里经过一下。都不存。", "见山（jian.changle.ca）：正缘画像、命盘、问卦、抽牌、照镜子和画山，都在你手机上算。你的生日、答案和写下来要问的事都不上传。只有画完山，点了「让 Claude 写」，才把画山时四道题选的那几项和报告开头的名字（比如「冬天的海」）送去写一次。生日不送。", "两清（changle.ca/split）：账本存在我们这里，拿到链接的人都看得到；开账本的人删掉，大家那里都没了。你给朋友填的邮箱存在你的账号里，只有你看得到，用来替你发提醒和「收到了，谢谢」的邮件。你打开了自动提醒的话，到日子网站替你给还没转的人各发一次，前一天先发邮件告诉你，随时能关。你上次提醒谁是几时也记着，免得重复打扰。清掉一个就删一个，删账号就全部删掉。朋友也可以自己留（不留也能用）：只给开账本的那个人，用处一样，留的人在账本里随时能改、能删，账本删掉也一起删。你留过的邮箱，你自己的手机也会记着，下次不用再打。"]],
    ["对我们不满意", ["先写信给我们。还是不满意，可以找 BC 省信息和隐私专员（oipc.bc.ca）。"]],
  ],
  en: [
    ["Who runs this", ["changle.ca is run by Steve Jiang, in Vancouver. Questions, or a copy of what we have about you: write to MAIL."]],
    [
      "What we know about you",
      [
        "Not signed in: every party game works. Your name, settings, how often you've been here and a random number stay on your phone, so you get your seat back after a drop.",
        "Signed in: your email, name, age range and gender; and, if you like, your birthday (day and month only), city, phone number, bio, photo and Mini.",
        "With Google: it tells us your email, your name and a number for you. Not your password, contacts or anything else.",
        "As you use it: games you played and who was at the table, friends and chats, wishes, events you sent in or saved, orders, and which phones you've signed in on (so a strange one stands out).",
        "Where you use it, signed in: what kind of phone and browser, its network address (IP), and the city that suggests. Kept until 90 days after the last time, to look into if your account is ever stolen or somebody makes trouble. You can see your own under Account and security on your page.",
        "Your network address when you're not signed in: only to stop attacks and count tries, then forgotten soon after. Big things, like changing your email, are kept with the account, to look into if it's ever stolen. Whoever comes looking for a way in (to an address no page leads to, or by filling in a box that can't be seen) has its network address and browser kept for 90 days, to keep it out.",
        "Daily totals: visits, games started, where people came from. Numbers only, nobody's name.",
        "When a page breaks: which page, what broke, and what kind of phone and browser, so that it gets fixed. Not whose, and nothing you wrote.",
      ],
    ],
    ["Who sees it", ["Your email, phone number, age and birthday, and where you've signed in: you, and Steve, who runs the site. Other players can't.", "Steve, who runs the site, can see what's in an account and which games it has played, and can show somebody out or keep them out. Your chats aren't in his back office.", "Whoever knows your email or phone number can send you a friend request with it. We never tell them whether you're here, and you can turn it off under Edit profile. When you look for a friend that way, we keep only a mark that can't be turned back into the address, for 30 days.", "Your name, photo, city, gender and bio: they're on your page, for people who are signed in.", "Your card and a night's photo carry your name and your Mini. Whoever you send one to can scan it and see those two, signed in or not.", "We don't sell data, and there are no ads."]],
    [
      "Companies that work for us",
      [
        "Cloudflare: the site and its data are on its servers, some of them outside Canada.",
        "Resend: sends our codes and notices.",
        "Google: signing in with Google, finding restaurants, drawing avatars, reading receipts.",
        "Anthropic: AI questions, scenes and comments. It gets what the question should be about, not your name. To translate the answers in Punchline it gets the prompts and what people wrote, not who wrote it. To translate the cards you write in Truth or Dare, or a penalty the host writes, it gets those words, with a number in place of the name of anyone at the table, and not who wrote them. To write awards about you in Superlatives it gets the lines you wrote about each other, with a letter in place of the name of anyone at the table.",
        "Stripe: buying a membership. Your card goes straight to it; we never see the number.",
      ],
    ],
    [
      "Songs come from YouTube",
      [
        "DJ Booth and the other places that play songs use YouTube API Services. A search sends your words to YouTube; the songs' pictures come from YouTube; the videos play in YouTube's own player on the TV, which may store things there. That's under Google's Privacy Policy: https://policies.google.com/privacy",
        "What a search finds is kept 28 days at most, without who asked.",
        "Songs, videos and photos you send from your phone to the TV aren't kept by us; they only pass through to that TV. It keeps the songs and videos in its own browser for up to 7 days, and the photos until its page closes.",
      ],
    ],
    [
      "Name That Tune's songs come from Apple",
      ["Your phone gets the previews and the covers straight from Apple. In Our Mixtape, a search looks through our own list first, on your phone; only when the song isn't there do the words you typed go to Apple's search, without who you are. Apple's Privacy Policy: https://www.apple.com/legal/privacy/"],
    ],
    ["How long, and deleting it", ["As long as you have an account. Delete it on your page and it's gone at once; if you've used MoneyLens, after 7 days, in case someone else pressed it.", "Orders on Van Finds stay with the shop, for its books, no longer tied to your account.", "If you took the birthday month, a mark of your mailbox stays till the year is out, so it's once a year. Nobody can read the address from it.", "Backups last up to 30 days more."]],
    ["The tools' own notes", ["Whatever's Fine: changle.ca/eat/privacy. Van Finds: changle.ca/tuan/privacy. MoneyLens has its own on its pages.", "When Works (changle.ca/when): no sign-in. A gathering's name, days and place, and the names and times people fill in, are kept by us, and anyone with its link can see them. All of it is deleted after 60 days; one that is set for every week, once nobody has opened it for 60 days.", "Hang On (changle.ca/hang-on): no sign-in. When you press “Challenge a friend”, the name you typed, your look, your time and how you climbed are kept by us, and anyone with the link can see them; so are the name, look and time of whoever finishes the chase. All of it is deleted 30 days after the last one. Reaching the top of the daily level puts you on that day's board: your name, look and time, which everyone can see. How the day's number one climbed is kept too, and climbs beside whoever plays after them. These are deleted after 14 days.", "Strike While Hot (changle.ca/g/strike-while-hot): with a phone each, the phones at your table link straight to one another, so that every move arrives in time. That means they know each other's network address. The ones that can't link go through us. None of it is kept.", "Worth the Climb (jian.changle.ca): the portrait of your person, the birth chart, the coins, the cards, the mirror and the mountain are all worked out on your phone. Your birthday, your answers and the questions you write down aren't sent. Only when you press “Let Claude write”, once your mountain is done, do what you picked in four of its questions and the name your report opens with (“the sea in winter”, say) go once to be written up. Your birthday never does.", "All Square (changle.ca/split): a ledger is kept by us, and anyone with its link can see it; when whoever started it deletes it, it's gone for everyone. The emails you fill in for friends are kept in your account, and only you can see them. They're for sending your reminders and thank-yous. If you turn on automatic reminders, the site emails whoever still hasn't paid once each when the day comes, and tells you by email the day before; turn them off any time. When you last reminded whom is kept too, so nobody is bothered twice. Clear one and it's deleted; delete your account and they all are. A friend can leave their own instead, if they like (everything works without it): it's for whoever started the ledger alone, for the same two things. They can change or remove it in the ledger any time, and it goes when the ledger is deleted. If you leave yours, your own phone remembers it too, so you needn't type it again."]],
    ["Not happy with us", ["Write to us first. Still not happy? The Information and Privacy Commissioner for British Columbia is at oipc.bc.ca."]],
  ],
};

const TERMS: { zh: Part[]; en: Part[] } = {
  zh: [
    ["来玩的人", ["满 19 岁才能注册。", "喝不喝、喝多少，每个人自己说了算。喝了酒不开车。", "好好说话。骂人、骚扰、冒充别人、发违法的东西，会被请出去，账号会封。"]],
    [
      "网站上的东西是我们的",
      [
        "代码、设计、题目、剧本、图片和声音，都归 changle.ca。",
        "随便玩，随便截图发朋友圈、小红书。",
        "不可以：用程序批量下载，照搬去做别的网站、游戏或产品，拿去训练 AI，或者交给 AI 复刻一个。要用，先写信问。",
        "我们会记下证据，也会要求拿下来。",
      ],
    ],
    ["别捣乱", ["不攻击网站，不绕过次数限制，不去翻别人的资料。发现了漏洞，请先告诉我们，别公开。"]],
    ["工具说的，当参考", ["餐厅几点开、菜里有没有花生、活动改没改期、汇率、AI 说的话，都可能不准。过敏的人点菜前一定再问一次店家。", "温村好物上，钱和货是你和商家之间的事，我们不经手。"]],
    ["放的歌来自 YouTube", ["打碟这些放歌的地方，用的是 YouTube 的服务。用它们，就是同意 YouTube 的服务条款：https://www.youtube.com/t/terms"]],
    ["会员", ["价钱、怎么取消、怎么退，都写在会员页上。"]],
    ["会变，也会坏", ["网站是一个人做的，会改版，偶尔会停。停掉大的东西，会提前说。", "你在 BC 省法律下的权利，这一页一个也不拿走。"]],
    ["有事写信", ["MAIL"]],
  ],
  en: [
    ["Who plays", ["You need to be 19 or older to sign up.", "Whether you drink, and how much, is up to you. Nobody drives after drinking.", "Be kind. Abuse, harassment, pretending to be someone else or anything illegal gets you shown out, and your account closed."]],
    [
      "What's here is ours",
      [
        "The code, the design, the questions, the scenes, the pictures and the sounds belong to changle.ca.",
        "Play all you like. Screenshot and share all you like.",
        "What you can't do: download it in bulk with a program, copy it into another site, game or product, train an AI on it, or have an AI make a copy. Want to use something? Ask us first.",
        "We keep evidence, and we ask for copies to come down.",
      ],
    ],
    ["No mischief", ["Don't attack the site, get around its limits or go through other people's data. Found a hole? Tell us first, not the world."]],
    ["The tools are a guide", ["Opening hours, peanuts in a dish, an event's date, a rate, anything an AI says: all can be wrong. If you have an allergy, always ask the restaurant again.", "On Van Finds, the money and the goods are between you and the shop. We never touch either."]],
    ["Songs come from YouTube", ["DJ Booth and the other places that play songs use YouTube API Services. By using them you agree to YouTube's Terms of Service: https://www.youtube.com/t/terms"]],
    ["Membership", ["Prices, cancelling and refunds are on the membership page."]],
    ["It changes, and it breaks", ["One person makes this. It will change, and now and then stop. Before anything big goes, we'll say so.", "Nothing here takes away a right you have under British Columbia's law."]],
    ["Write to us", ["MAIL"]],
  ],
};

export function LegalPage({ what, onBack }: { what: "privacy" | "terms"; onBack(): void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  useEffect(() => setLight(LIGHTS.me), []);
  const parts = (what === "privacy" ? PRIVACY : TERMS)[lang];
  const withLinks = (line: string) =>
    line.split(/(MAIL|https:\/\/\S+)/).map((x) =>
      x === "MAIL" ? (
        <a key={x} href={`mailto:${MAIL}`}>
          {MAIL}
        </a>
      ) : x.startsWith("https://") ? (
        <a key={x} href={x} target="_blank" rel="noopener">
          {x.slice(8)}
        </a>
      ) : (
        x
      ),
    );
  return (
    <div className="screen legal">
      <TopBar onBack={onBack} title={what === "privacy" ? { zh: "隐私说明", en: "Privacy" } : { zh: "使用规则", en: "The rules" }} />
      <h1 className="ui-visually-hidden">{what === "privacy" ? (zh ? "隐私说明" : "Privacy") : zh ? "使用规则" : "The rules"}</h1>
      <p className="hint">{zh ? `更新于 ${DAY.zh}` : `Updated ${DAY.en}`}</p>
      {parts.map(([title, lines]) => (
        <section key={title}>
          <h2>{title}</h2>
          {lines.length === 1 ? (
            <p>{withLinks(lines[0])}</p>
          ) : (
            <ul>
              {lines.map((l) => (
                <li key={l}>{withLinks(l)}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <p className="hint">
        <a href={what === "privacy" ? "/terms" : "/privacy"}>{what === "privacy" ? (zh ? "使用规则" : "The rules") : zh ? "隐私说明" : "Privacy"}</a>
      </p>
    </div>
  );
}
