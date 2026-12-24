/** A plain text file, taken in as its text by the build (the characters the picture reader knows: web/app/ocr.ts). */
declare module "*.txt" {
  const text: string;
  export default text;
}
