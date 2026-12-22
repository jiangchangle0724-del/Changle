import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

/** A part of the page: its name, how many, and the way to all of it. */
export function Head({ title, n, news, note, href, more }: { title: string; n?: number; /** waiting for you */ news?: number; note?: ReactNode; href?: string; more?: string }) {
  const words = (
    <>
      <h2>
        {title}
        {n !== undefined && <small className="tabular">{n}</small>}
        {!!news && <span className="badge tabular">{news > 99 ? "99+" : news}</span>}
      </h2>
      {note && <span className="me-note">{note}</span>}
      {href && (
        <span className="me-more">
          {more}
          <ChevronRight aria-hidden="true" />
        </span>
      )}
    </>
  );
  return href ? (
    <a className="me-sec-head" href={href}>
      {words}
    </a>
  ) : (
    <div className="me-sec-head">{words}</div>
  );
}
