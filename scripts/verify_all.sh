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
python3 -u -m unittest discover -s pipeline/tests -v 2>&1 | grep -E "... |^Ran|^OK|FAILED|Error|Traceback|File " | tail -80
find . -name __pycache__ -prune -exec rm -rf {} + 2>/dev/null || true
