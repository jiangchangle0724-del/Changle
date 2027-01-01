import { Eye } from "./eye";
import eyeFile from "./eye.bin?url";

let eye: Promise<Eye> | null = null;
/** 团子's eye, fetched once (150 KB): it looks at a drawing right here on the phone. */
export const loadEye = () =>
  (eye ??= fetch(eyeFile)
    .then((r) => {
      if (!r.ok) throw new Error(`eye ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => new Eye(b))
    .catch((e: unknown) => {
      eye = null;
      throw e;
    }));
