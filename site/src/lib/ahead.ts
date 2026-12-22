/**
 * The pages the Tools tab asks a browser to get ready before a tap (speculation rules). They're written
 * into the page as a script element, and the pages' policy lets in only scripts it knows: this exact
 * text, by its fingerprint (scripts/postbuild.ts). So the text is made here once, for both.
 */
/** The tools that are apps of their own, with their own servers. */
export const workers = ["/eat", "/when", "/go", "/tuan/"];
export const rules = {
  prefetch: [
    { source: "list", urls: workers, eagerness: "moderate" },
    // What's On also carries the language. Speculation matches a whole URL, including its query.
    { source: "document", where: { selector_matches: "#tool-go a[href^='/go/?lang=']" }, eagerness: "moderate" },
  ],
};
export const RULES_TEXT = JSON.stringify(rules);
