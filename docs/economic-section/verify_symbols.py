# -*- coding: utf-8 -*-
from pathlib import Path

from docx import Document

doc = Document(
    r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование - по методичке.docx"
)
lines = []
for i in [9, 11, 35, 49, 70, 118, 129, 138, 161, 185, 300, 321]:
    p = doc.paragraphs[i]
    has = "m:oMath" in p._element.xml
    lines.append(f"P{i}\tmath={has}\t{p.text[:120]}")
Path(__file__).parent.joinpath("verify.txt").write_text("\n".join(lines), encoding="utf-8")
print("ok", len(lines))
