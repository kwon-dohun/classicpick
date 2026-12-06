// 1~2단계 산출물(../data)의 최신본을 web/data 로 복사합니다.
//   npm run sync-data
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dest = resolve(here, "..", "data");
const srcCandidates = [resolve(here, "..", "..", "data")];
const src = srcCandidates.find((p) => existsSync(join(p, "master_works_150.json")));

if (!src) {
  console.error("원본 data/ 폴더를 찾지 못했습니다. 후보:\n  " + srcCandidates.join("\n  "));
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
for (const f of ["master_works_150.json", "mock_concerts.json", "composers.json"]) {
  copyFileSync(join(src, f), join(dest, f));
  console.log(`복사: ${join(src, f)} -> ${join(dest, f)}`);
}
