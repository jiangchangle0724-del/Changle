import { privacyWords } from "../i18n";
import { TopBar, useLang, useTitle } from "./common";

export function Privacy() {
  useLang();
  const { title, paragraphs } = privacyWords();
  useTitle(title);
  const contact = "jiangchangle0724@gmail.com";
  return (
    <div class="page">
      <TopBar />
      <section class="panel">
        <h1>{title}</h1>
        {paragraphs.map(text => <p key={text}>{text}</p>)}
        <a class="link-btn" href={"mailto:" + contact}>{contact}</a>
      </section>
    </div>
  );
}
