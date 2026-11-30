// A Markdown file, imported as its text (the build's `.md` loader, scripts/build-app.mjs): the documents in legal/.
declare module "*.md" {
  const text: string;
  export default text;
}
