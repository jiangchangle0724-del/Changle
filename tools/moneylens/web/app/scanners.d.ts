/** Scripts that do what PDF.js's WebAssembly does, for the kinds of picture scanners write (web/app/pdfscans.ts). */
declare module "pdfjs-dist/wasm/jbig2_nowasm_fallback.js" {
  const instantiate: (imports: object) => object;
  export default instantiate;
}
declare module "pdfjs-dist/wasm/openjpeg_nowasm_fallback.js" {
  const instantiate: (imports: object) => object;
  export default instantiate;
}
