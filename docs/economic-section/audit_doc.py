# -*- coding: utf-8 -*-
"""Аудит абзацев заполненного DOCX."""
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH

path = Path(r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование - по методичке.docx")
doc = Document(str(path))
lines = []
for i, p in enumerate(doc.paragraphs):
    t = p.text.replace("\xa0", " ").strip()
    if not t:
        continue
    align = p.alignment
    nlines = t.count("\n") + 1
    if nlines > 1 or len(t) > 100 or i in range(65, 95) or i in range(155, 185):
        lines.append(f"P{i}\talign={align}\tnl={nlines}\t{t[:140]}")
Path(__file__).parent.joinpath("audit_doc.txt").write_text("\n".join(lines), encoding="utf-8")
print(len(lines))
