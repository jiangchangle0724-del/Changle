// 帮人开店 (T122, /tuan/my/take/<key>): a shop somebody got ready, taken by whoever it's for. They've seen it by its link
// (Take.tsx); here they sign in, look its name, link and ways to pay over in the asking's own steps (Apply.tsx Flow),
// tick the declaration, and it's theirs and open. Taken already, by them: straight to their shop.
import { useEffect, useState } from "preact/hooks";
import type { Application, Made, ShopCard, TakePage } from "../../api";
import { BASE } from "../../base";
import { booksFirst } from "../../engine/shop";
import { ApiFail } from "../api";
import { getTake, takePath, takeShop } from "../api-give";
import "../i18n-give";
import { t, type Key } from "../i18n";
import { Flow, Frame, type Taking } from "./Apply";
import { Skeleton, useLang, useTitle } from "./common";
import { useMerchant } from "./My";
import { shopLink } from "./ShopPoster";
import { SignInForm } from "./SignIn";
import { Step } from "./Step";

const isMine = (page: TakePage | Made): page is Made => "id" in page;
/** The asking's steps start from one that was sent: this one, as it was got ready. */
const asIfAsked = (shop: ShopCard): Application => ({ shop, email: "", note: "", state: "waiting", reply: "", sentAt: 0 });

export function TakeShop({ code }: { code: string }) {
  useLang();
  useTitle(t("takeGo"));
  const { page, trouble, load, error } = useMerchant(takePath(code), () => getTake(code));
  // (signed out half way: what was typed is kept while they sign in again)
  const [resume, setResume] = useState<Parameters<Parameters<typeof Flow>[0]["onIn"]>[0]>();
  const mine = page && isMine(page);
  useEffect(() => {
    if (mine) location.replace(`${BASE}/my`);
  }, [mine]);

  if (trouble === "signin" || trouble === "stale")
    return (
      <Frame>
        <div class="apply-step">
          <h1 class="apply-title">{t("takeSignIn")}</h1>
          <p class="apply-line">{t("takeSignInLine")}</p>
          {trouble === "stale" && <p class="problem">{t("signInStale")}</p>}
          <SignInForm onIn={() => void load()} />
        </div>
      </Frame>
    );
  if (trouble) {
    const why = error instanceof ApiFail ? error.code : "failed";
    if (why === "given") return <Said title="takeGiven" line="takeGivenLine" />;
    if (why === "forbidden") return <Said title="takeOwner" line="takeOwnerLine" />;
    if (why === "over" || why === "notfound") return <Said title="takeOver" line="takeOverLine" />;
    return (
      <Frame>
        <div class="empty">
          <p>{t(why === "network" ? "netDown" : "failed")}</p>
          <button type="button" class="btn btn-quiet" onClick={() => void load()}>
            {t("retry")}
          </button>
        </div>
      </Frame>
    );
  }
  if (!page || isMine(page))
    return (
      <Frame>
        <Skeleton />
      </Frame>
    );
  const taking: Taking = {
    send: (application) => takeShop(code, application),
    check: [t("takeCheck"), t("takeCheckLine")],
    last: [t("takeLast"), t("takeLastLine")],
    yes: t("takeYes"),
    refused: (why) => (why === "given" ? t("takeGiven") : why === "over" || why === "notfound" ? t("takeOver") : null),
    done: ({ slug, name, kind }, mark, heading) => (
      <div class="apply-step apply-done">
        <span class="apply-done-mark" ref={mark} aria-hidden="true">
          <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
            <path class="apply-done-tick" d="M13 25l7.5 7.5L35 17" />
          </svg>
        </span>
        <h1 class="apply-title" tabIndex={-1} ref={heading}>
          {t("takeDone", { name })}
        </h1>
        <p class="apply-line">{t(booksFirst(kind) ? "takeDonePlace" : "takeDoneLine")}</p>
        <div class="apply-done-do">
          <Step step={{ name: "firstCopy", line: booksFirst(kind) ? "takeCopyPlace" : "firstCopyLine", copy: shopLink(slug) }} />
          <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/my?shop=${slug}`}>
            {t("takeDoneGo")}
          </a>
        </div>
      </div>
    ),
  };
  return (
    <Flow
      key={page.shop.slug}
      start={asIfAsked(page.shop)}
      email=""
      resume={resume}
      onIn={(draft) => {
        setResume(draft);
        void load();
      }}
      taking={taking}
    />
  );
}

function Said({ title, line }: { title: Key; line: Key }) {
  return (
    <Frame>
      <div class="apply-step">
        <h1 class="apply-title">{t(title)}</h1>
        <p class="apply-line">{t(line)}</p>
        <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/my`}>
          {t("myTitle")}
        </a>
      </div>
    </Frame>
  );
}
