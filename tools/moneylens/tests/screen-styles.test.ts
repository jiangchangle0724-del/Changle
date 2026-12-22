import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { screenStyles } from "../web/app/screenStyles";

const app = new URL("../web/app/", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, app), "utf8");
const selectors = (css: string) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.([a-z][\w-]*)/g)].map(m => m[1]));

// Take literal class names, including both arms of a conditional and the
// fixed words of template strings. Don't mistake comparison values for classes.
function classes(node: ts.Node, add: (name: string) => void): void {
  const words = (s: string) => s.split(/\s+/).filter(word => word && !word.endsWith("-")).forEach(add);
  if (ts.isStringLiteralLike(node)) words(node.text);
  if (ts.isConditionalExpression(node)) {
    classes(node.whenTrue, add);
    classes(node.whenFalse, add);
  }
  if (ts.isTemplateExpression(node)) {
    words(node.head.text);
    for (const span of node.templateSpans) {
      classes(span.expression, add);
      words(span.literal.text);
    }
  }
}

test("each lazy screen has its classes before any other screen opens", () => {
  const first = selectors(read("styles.css"));
  // Include nested loaders, e.g. the dashboard opens the full list of insights.
  const ui = readdirSync(new URL("ui/", app)).filter(name => name.endsWith(".tsx")).map(name => read("ui/" + name)).join("\n");
  const lazy = new Set([...ui.matchAll(/screen\(\(\) => import\("\.\/(\w+)"\), "(\w+)"/g)].map(m => {
    assert.equal(m[1], m[2]);
    return m[1]!;
  }));
  assert.ok(lazy.has("Insights"));
  const sheets = new Map([...lazy].map(name => [name, selectors(screenStyles(name).map(file => read(`styles/${file}.css`)).join("\n"))]));
  assert.deepEqual(new Set([...lazy].flatMap(screenStyles).concat("Demo").map(name => name + ".css")), new Set(readdirSync(new URL("styles/", app))));

  // Survey and research expose sections embedded on two other screens.
  const embedded: Record<string, string> = {
    SurveyPrivacy: "Privacy", Research: "Privacy", OwnerSurvey: "Owner", OwnerResearch: "Owner",
    Ring: "Overview", MoneyFlow: "Overview", StepBar: "Import", CardHead: "Ledger", Rhythm: "Review", MonthLine: "Overview",
  };
  const unstyled = new Set<string>();
  for (const file of [...lazy, "Research", "charts", "common", "Accounts", "pace", "pickers"]) {
    const source = ts.createSourceFile(file + ".tsx", read(`ui/${file}.tsx`), ts.ScriptTarget.Latest);
    function visit(node: ts.Node, screen: string) {
      if (ts.isFunctionDeclaration(node) && node.name) screen = embedded[node.name.text] ?? screen;
      if (lazy.has(screen) && ts.isJsxAttribute(node) && node.name.getText(source) === "class" && node.initializer) {
        const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
        if (value) classes(value, name => {
          if (!first.has(name) && !sheets.get(screen)?.has(name)) unstyled.add(screen + "." + name);
        });
      }
      ts.forEachChild(node, child => visit(child, screen));
    }
    visit(source, file);
  }

  // Existing structural and browser-test hooks have no rule of their own.
  // Keep this list exact: moving a real rule out of reach must fail.
  assert.deepEqual([...unstyled].sort(), [
    "Budgets.field-error", "Devices.device", "Erase.erase-what", "Goals.field-error", "Goals.goal-row-words",
    "Import.import-whose", "Import.line", "Import.lines", "Import.saved-came", "Insights.insight", "Insights.insight-all",
    "Ledger.account-tools-open", "Ledger.ledger-chips", "Ledger.ledger-summary",
    "Ledger.line-note", "Ledger.near-copies",
    "Overview.is-running", "Overview.month-line-area", "Overview.overview-days", "Overview.overview-merchants", "Overview.overview-money-flow", "Overview.recurring", "Overview.recurring-pick",
    "Privacy.research-privacy", "Review.budget-progress", "Review.chart-table", "Review.rhythm", "Sort.sort-confirm", "Sort.sort-reason", "Sort.sort-undo",
    "WorthDetails.field-error",
  ]);
});
