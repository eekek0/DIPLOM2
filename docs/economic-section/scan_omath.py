# -*- coding: utf-8 -*-
import re
from pathlib import Path

from docx import Document
from fill_curator_template import TEMPLATE

OUT = Path(__file__).parent / "omath_scan.txt"


def scan(path: Path) -> list[str]:
    doc = Document(str(path))
    lines = [f"=== {path.name} ({len(doc.paragraphs)} paras) ==="]
    for i, p in enumerate(doc.paragraphs):
        xml = p._element.xml
        if "m:oMath" not in xml:
            continue
        math_t = re.findall(r"<m:t[^>]*>([^<]*)</m:t>", xml)
        plain = p.text.replace("\xa0", " ").strip()
        lines.append(f"P{i}\tplain={plain[:80]}\tmath={math_t}")
    return lines


def overlaps(path: Path) -> list[str]:
    """Абзацы, где есть и oMath, и подставленный текст (риск склейки)."""
    doc = Document(str(path))
    bad = []
    for i, p in enumerate(doc.paragraphs):
        xml = p._element.xml
        if "m:oMath" not in xml:
            continue
        plain = p.text.replace("\xa0", " ").strip()
        if not plain or plain in {";", ".", ",", "руб.", "руб. / час"}:
            continue
        math_t = re.findall(r"<m:t[^>]*>([^<]*)</m:t>", xml)
        if any(x in plain for x in ("000", "00 чел", "0000", "29829")) or (
            len(plain) > 15 and any(c.isdigit() for c in plain)
        ):
            bad.append(f"P{i}\t{plain[:90]}\tmath_tail={math_t[-6:]}")
    return bad


def main() -> None:
    filled = Path(
        r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование - по методичке.docx"
    )
    lines = scan(TEMPLATE) + [""] + scan(filled)
    lines += ["", "=== OVERLAPS (math + filled text) ==="]
    lines += overlaps(filled)
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {OUT} ({len(lines)} lines)")
    print(f"Overlaps: {len(lines) - lines.index('=== OVERLAPS (math + filled text) ===') - 1}")


if __name__ == "__main__":
    main()
