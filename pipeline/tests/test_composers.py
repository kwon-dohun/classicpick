import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from composers import detect_composers, load_composers  # noqa: E402


class ComposerDetectTests(unittest.TestCase):
    def test_korean_and_english_names(self):
        self.assertEqual(detect_composers("베토벤 교향곡 9번"), ["beethoven"])
        self.assertEqual(detect_composers("모차르트의 밤", "Brahms Symphony No. 1"), ["mozart", "brahms"])

    def test_no_false_positive_inside_other_words(self):
        for t in ("플레이리스트 콘서트", "프랑크푸르트 방송 교향악단", "포레스트 가든", "Bachelor party"):
            self.assertEqual(detect_composers(t), [], t)

    def test_ambiguous_surname_is_skipped(self):
        self.assertEqual(detect_composers("슈트라우스 왈츠"), [])  # 요한/리하르트 구분 불가

    def test_master_composers_all_in_dictionary(self):
        master = json.loads((ROOT / "data" / "master_works_150.json").read_text(encoding="utf-8"))
        names = {c["name_full_en"] for c in load_composers()}
        self.assertEqual({w["composer_en"] for w in master} - names, set())

    def test_slugs_unique(self):
        slugs = [c["slug"] for c in load_composers()]
        self.assertEqual(len(slugs), len(set(slugs)))


if __name__ == "__main__":
    unittest.main()
