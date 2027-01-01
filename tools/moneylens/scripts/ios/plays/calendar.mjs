/**
 * What an iPhone does with a day for its calendar, handed to it in five ways (a try-out).
 */
export default async (h) => {
  await h.open("/demo", { store: {} });
  h.check(await h.seen("h1[data-home]", 40000), "the home is up");
  await h.calm();
  const ways = ["download", "link", "data", "share", "open"];
  await h.js(`(() => {
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//changle.ca//MoneyLens//EN", "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT", "UID:" + Math.random() + "@money.changle.ca", "DTSTAMP:20270101T000000Z", "DTSTART;VALUE=DATE:20270124", "DTEND;VALUE=DATE:20270125", "RRULE:FREQ=MONTHLY", "TRANSP:TRANSPARENT",
      "SUMMARY:\u5bfc\u5165\u8d26\u5355\uff1aVisa\u3001\u652f\u7968\u8d26\u6237", "DESCRIPTION:12 \u6708 21 \u65e5\u7ed3\u675f\u7684\u8d26\u5355", "URL:https://money.changle.ca/",
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:x", "TRIGGER:PT9H", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\\r\\n") + "\\r\\n";
    const type = "text/calendar;charset=utf-8", blob = () => URL.createObjectURL(new Blob([ics], { type }));
    const link = (href, name) => { const a = document.createElement("a"); a.href = href; if (name) a.download = name; document.body.append(a); a.click(); a.remove(); };
    const press = {
      download: () => link(blob(), "statements.ics"),
      link: () => link(blob()),
      data: () => link("data:" + type + "," + encodeURIComponent(ics)),
      share: () => navigator.share({ files: [new File([ics], "statements.ics", { type: "text/calendar" })] }).catch((e) => { window.shareSaid = String(e); }),
      open: () => window.open(blob()),
    };
    const box = document.createElement("div");
    box.id = "ways";
    box.style.cssText = "position:fixed;left:0;right:0;top:30%;z-index:99999;display:grid;gap:12px;padding:16px;background:#fff";
    for (const k in press) { const b = document.createElement("button"); b.type = "button"; b.id = "way-" + k; b.textContent = k; b.style.cssText = "min-height:48px;background:#dde"; b.onclick = press[k]; box.append(b); }
    document.body.append(box);
    return 1;
  })()`);
  for (const way of ways) {
    await h.tap(`#way-${way}`).catch((e) => h.say(way, String(e).split("\n")[0]));
    await h.wait(3500);
    await h.shot(`${way}-1`);
    h.say(way, JSON.stringify([await h.js("location.href").catch(() => "no page"), await h.js("window.shareSaid ?? null").catch(() => "-")]));
    // (what the phone has put up is pulled away: a sheet from its head, then whatever has a 取消 at the top left)
    await h.glass({ do: "pull", x: 200, y: 110, tx: 200, ty: 820, s: 0.05, speed: 1800, end: 0 });
    await h.wait(2000);
    await h.shot(`${way}-2`);
  }

  // the app's own button for it, and the list of files: what each puts up, and how long that takes
  for (const [name, css] of [["own", ".statement-sitting button"], ["files", "label[for=statement-file]"]]) {
    await h.open("/demo", { store: {} });
    h.check(await h.seen("h1[data-home]", 40000), "the home is up");
    await h.calm();
    await h.tap(".nav-import");
    h.check(await h.seen(css, 20000), `${css} is there`);
    await h.wait(1500);
    await h.tap(css);
    for (const s of [2, 4, 6, 9]) {
      await h.wait(s * 1000);
      await h.shot(`${name}-${s}`);
    }
    await h.glass({ do: "pull", x: 200, y: 110, tx: 200, ty: 820, s: 0.05, speed: 1800, end: 0 });
    await h.wait(2000);
    await h.shot(`${name}-put-away`);
  }
};
