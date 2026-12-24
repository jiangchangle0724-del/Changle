import { CircleAlert, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { isOwner, useAccount } from "../account/AccountContext";
import { api, ApiError } from "../lib/api";
import { setLight } from "../lib/motion";
import { MembersAi } from "../member/MembersAi";
import { back, go, mark } from "../router";
import { useStore } from "../store";
import { EmptyState } from "../ui/EmptyState";
import { GameHeader } from "../ui/GameHeader";
import { Skeleton } from "../ui/Skeleton";
import "../ui/base.css";
import { troubleOf, type Trouble } from "./financeDoor";
import { AUDIENCE, JIAN, wayBack } from "./jianDoor";
import "../styles/tools.css";

const leave = () => (mark()?.inSite ? back() : go({ kind: "home", tab: "tools" }, true));

/**
 * changle.ca/tools/jian: where 见山 sends someone who says they're a member, once the free 「让 Claude 写」
 * there are used up (jianDoor.ts). A member is sent straight back with a code. Anyone else reads that members
 * go on, and has the way back. (No sign-in sheet by itself, as MoneyLens's page has: whoever isn't a member
 * would sign in for nothing.) Opened without a nonce it only leads to 见山.
 */
export function Jian({ handoff }: { handoff?: string }) {
  const { lang, setLang } = useStore();
  const zh = lang === "zh";
  const { me, status } = useAccount();
  // (kept from the first drawing: the address can change under a sheet, the nonce this page was opened with does not)
  const [nonce] = useState(handoff);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const member = status === "in" && (!!me?.member || isOwner(me));
  /** a code has been asked for: one arrival, one code */
  const asked = useRef(false);
  /** 大厅 was pressed with a code on its way: it takes nobody anywhere any more */
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => void (left.current = true);
  }, []);

  useEffect(() => {
    const amber = getComputedStyle(document.documentElement).getPropertyValue("--type-tool").trim();
    if (amber) setLight(amber);
  }, []);

  const ask = useCallback(async () => {
    asked.current = true;
    setTrouble(null);
    try {
      const { code } = await api<{ code?: unknown }>("/handoff", { body: { aud: AUDIENCE, nonce } });
      const to = wayBack(code);
      if (left.current) return;
      // (this page is not one to come back to: its nonce is spent)
      if (to) window.location.replace(to);
      else setTrouble("failed");
    } catch (e) {
      const why = e instanceof ApiError ? troubleOf(e.status, e.code) : troubleOf(null);
      // (signed out after all: the next sign-in asks again by itself)
      if (why === "sign-in") asked.current = false;
      setTrouble(why);
    }
  }, [nonce]);

  useEffect(() => {
    if (!nonce) window.location.replace(`${JIAN}/`);
    else if (member && !asked.current) void ask();
  }, [nonce, member, ask]);

  const again = { label: zh ? "再试一次" : "Try again", onClick: () => void ask() };
  const going = !nonce || (member && !trouble) || status === "loading";
  let body;
  if (going)
    body = (
      <div className="jian-going" role="status">
        <p>{zh ? "正在带你去见山" : "Taking you to Worth the Climb"}</p>
        <Skeleton lang={lang} shape="line" />
      </div>
    );
  else if (!member || trouble === "sign-in")
    body = (
      <MembersAi
        lang={lang}
        title={{ zh: "会员接着写，不限次", en: "Members can keep going" }}
        line={{
          zh: "Claude 照着你的四个回答和报告开头的名字，给你写一段话。生日不送，写完见山不留底。不是会员，等免费的次数回来再写。",
          en: "Claude writes a few lines from your four answers and the name your report opens with. Your birthday stays behind, and Worth the Climb keeps no copy. Not a member? The free ones will be back.",
        }}
      />
    );
  else if (trouble === "slow-down") body = <EmptyState tone="error" icon={CircleAlert} title={zh ? "试得太频繁了，过一分钟再试" : "Too many tries. Wait a minute, then try again"} action={again} />;
  else if (trouble === "offline") body = <EmptyState tone="error" icon={WifiOff} title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={again} />;
  // (another try would send the same nonce: 见山 makes a new one)
  else if (trouble === "bad-link") body = <EmptyState tone="error" icon={CircleAlert} title={zh ? "这个链接用不了" : "This link doesn't work"} body={zh ? "回到见山，再点一次「让 Claude 写」。" : "Go back and press “Let Claude write” again."} />;
  else body = <EmptyState tone="error" icon={CircleAlert} title={zh ? "没成功，过一会儿再试" : "That didn't work. Try again in a moment"} action={again} />;

  return (
    <div className="screen tool-page ui-category-tool">
      <GameHeader title={{ zh: "见山", en: "Worth the Climb" }} lang={lang} onBack={leave} onLang={() => setLang(zh ? "en" : "zh")} />
      {body}
      {!going && (
        <a className="ui-button ui-button-quiet ui-button-lg ui-button-block" href={`${JIAN}/`}>
          <span className="ui-button-content">{zh ? "回到我的山" : "Back to my mountain"}</span>
        </a>
      )}
    </div>
  );
}
