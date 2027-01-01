// An iPhone before iOS 16.4 (an iPhone 7 stays at 15.8) can't read a pattern that looks behind itself, (?<=…) or (?<!…): the
// script with one in it stops there, and the page or the sheet never comes. Each file with any has all its patterns made by
// src/engine/older.ts instead: new RegExp(…) where the phone can, the same found another way where it can't (T219).
import { dirname, relative } from "node:path";
import ts from "typescript";

const BEHIND = /\(\?<[=!]/;

/** A file's text with its patterns made there; as it was, if none of them looks behind itself. */
export function withOlder(text, path, src = "src") {
  if (!BEHIND.test(text) || /[\\/]engine[\\/]older\.ts$/.test(path)) return text;
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const changes = [];
  const look = (node) => {
    if (ts.isRegularExpressionLiteral(node) && BEHIND.test(node.text)) {
      const end = node.text.lastIndexOf("/");
      changes.push([node.getStart(), node.getEnd(), `olderPattern(${JSON.stringify(node.text.slice(1, end))}, ${JSON.stringify(node.text.slice(end + 1))})`]);
    } else if ((ts.isNewExpression(node) || ts.isCallExpression(node)) && ts.isIdentifier(node.expression) && node.expression.text === "RegExp") {
      changes.push([node.getStart(), node.expression.getEnd(), "olderPattern"]);
    }
    ts.forEachChild(node, look);
  };
  look(file);
  if (!changes.length) return text;
  const from = relative(dirname(path), `${src}/engine/older`).replaceAll("\\", "/");
  return `import { older as olderPattern } from "${from.startsWith(".") ? from : `./${from}`}";${changes.sort((a, b) => b[0] - a[0]).reduce((all, [start, end, by]) => all.slice(0, start) + by + all.slice(end), text)}`;
}
