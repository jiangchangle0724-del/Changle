import { orderPrivacy, t, type Key } from "../i18n";
import { TopBar, useLang, useTitle } from "./common";

export function Privacy({ title, paragraphs }: { title: Key; paragraphs: Key[] }) {
  useLang();
  useTitle(t(title));
  return (
    <div class="page">
      <TopBar />
      <section class="panel">
        <h1>{t(title)}</h1>
        {paragraphs.flatMap(key => key === "privacyOrders" ? orderPrivacy : [key]).map(key => <p key={key}>{t(key)}</p>)}
        <a class="link-btn" href="mailto:jiangchangle0724@gmail.com">jiangchangle0724@gmail.com</a>
      </section>
    </div>
  );
}
