#!/usr/bin/env bash
# 네트워크/DB 없이 돌릴 수 있는 전체 검증 (Python 쪽).  프로젝트 루트에서:  bash scripts/verify_all.sh
# 프론트(web/)는 `cd web && npm install && npm run typecheck && npm run build` 로 별도 검증합니다.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== 1. Python 문법"
python3 -m py_compile pipeline/*.py pipeline/tests/*.py scripts/*.py
find . -name __pycache__ -prune -exec rm -rf {} + 2>/dev/null || true
echo "OK"

echo "== 2. JSON / 매니페스트 문법"
for f in data/*.json web/data/*.json web/public/manifest.json; do
  python3 -c "import json,sys; json.load(open(sys.argv[1], encoding='utf-8'))" "$f"
done
echo "OK"

echo "== 3. 데이터 정합성"
python3 scripts/validate_data.py

echo "== 4. 파이프라인 테스트 (가짜 KOPIS/LLM/Supabase 서버)"
# 성공하면 요약 4줄만, 실패하면 FAIL/ERROR 상세(트레이스백)를 전부 보여준다
log="$(mktemp)"
if python3 -m unittest discover -s pipeline/tests >"$log" 2>&1; then
  tail -4 "$log"
  status=0
else
  status=$?
  # unittest 는 실패 상세를 '=====' 구분선부터 출력한다. 진행 로그는 건너뛰고 그 부분만 보여준다
  sed -n '/^======================================================================$/,$p' "$log"
  # 구분선이 없으면(import 오류 등) 원인을 놓치지 않게 전체 출력
  grep -q '^======================================================================$' "$log" || cat "$log"
  # GitHub Actions 에서는 실패한 테스트 이름을 Annotations 에 띄운다
  if [ -n "${GITHUB_ACTIONS:-}" ]; then
    grep -E '^(FAIL|ERROR): ' "$log" | while read -r line; do echo "::error title=파이프라인 테스트::$line"; done
  fi
fi
rm -f "$log"
find . -name __pycache__ -prune -exec rm -rf {} + 2>/dev/null || true
exit "$status"
