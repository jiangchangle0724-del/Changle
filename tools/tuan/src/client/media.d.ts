// A film or a picture a page imports is its address: scripts/build.mjs copies it into
// /tuan/assets/media/ under a name with a hash of its contents, and the import is that address.
declare module "*.mp4" {
  const address: string;
  export default address;
}
declare module "*.jpg" {
  const address: string;
  export default address;
}
