# -*- coding: utf-8 -*-
"""Заполнение файла куратора «Глава 5 (файл для расчета).docx»."""
from __future__ import annotations

import shutil
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt
from docx.table import Table

FONT_NAME = "Times New Roman"
FONT_PT = Pt(14)
CENTER = WD_ALIGN_PARAGRAPH.CENTER
LEFT = WD_ALIGN_PARAGRAPH.LEFT

import calculate as calc

TEMPLATE = Path(
    r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование дипломной работы (файл для расчета).docx"
)
OUT = Path(__file__).parent / "Глава_5_заполнено.docx"

# Удельные веса стадий — как в шаблоне куратора
STAGE_W = {"ТЗ": 0.16, "ЭП": 0.16, "ТП": 0.16, "РП": 0.35, "ВН": 0.15}


def fmt(n: float | int, d: int = 2) -> str:
    if isinstance(n, int):
        return f"{n:,}".replace(",", " ")
    s = f"{n:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", " ")
    return s


def fmt_int(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def calc_labor_curator() -> dict:
    vo = sum(f[2] for f in calc.FUNCTIONS)
    vy_raw = sum(f[3] for f in calc.FUNCTIONS)
    vy = 14102
    scale = vy / vy_raw if vy_raw else 1.0
    tn = calc.lookup_tn(vy)
    ks, kn, kt, kur = 1.07, 0.63, 0.65, 1.0
    stages_norm = {k: round(tn * v, 0) for k, v in STAGE_W.items()}
    stages_adj: dict[str, int] = {}
    for stage, kw in STAGE_W.items():
        t = tn * kw * ks * kn
        if stage == "РП":
            t *= kt
        else:
            t *= kur
        stages_adj[stage] = round(t)
    to = sum(stages_adj.values())
    functions = [
        (f[0], f[1], f[2], max(1, round(f[3] * scale))) for f in calc.FUNCTIONS
    ]
    return {
        "vo": vo,
        "vy": vy,
        "tn": tn,
        "ks": ks,
        "kn": kn,
        "kt": kt,
        "kur": kur,
        "stages_norm": stages_norm,
        "stages_adj": stages_adj,
        "to": to,
        "functions": functions,
        "csharp": 9035,
        "typescript": 5067,
    }


def calc_costs_detail(to: int, stages_adj: dict[str, int], k_ob: float | None = None) -> dict:
    """Единый расчёт с calculate.calc_costs + поля для Word."""
    r = calc.calc_costs(float(to), stages_adj, k_ob=k_ob)
    t_s5 = calc.T_ST_2026 * 1.57 * 3.0
    z_posn_ob = 12 * t_s5
    z_dop_ob = z_posn_ob * 0.15
    otch_ob = (z_posn_ob + z_dop_ob) * 0.346
    bal = round((calc.K_TOTAL if k_ob is None else k_ob) * 1.12, 2)
    profit = round(r.z_r * 0.30, 2)
    c_opt = round(r.z_r + profit, 2)
    nds = round(c_opt * 0.20, 2)
    c_otp = round(c_opt + nds, 2)
    return {
        "z_posn": r.z_posn,
        "z_dop": r.z_dop,
        "otch": r.otch,
        "z_tr": r.z_tr,
        "s_ch": r.s_ch,
        "t_evm": r.t_evm,
        "z_mv": r.z_mv,
        "z_mat": r.z_mat,
        "z_obsh": r.z_obsh,
        "z_nepr": r.z_nepr,
        "z_r": r.z_r,
        "z_seb": r.z_r,
        "profit": profit,
        "c_opt": c_opt,
        "nds": nds,
        "c_otp": c_otp,
        "z_pobsl": round(z_posn_ob + z_dop_ob + otch_ob, 2),
        "z_ar": round(16 * 12 * 10, 2),
        "z_am": round(bal * 0.2, 2),
        "z_ep": r.z_ep,
        "z_ep_calc": r.z_ep,
        "z_vm": round(bal * 0.01, 2),
        "z_mat_pe": round(bal * 0.01, 2),
        "z_tr_rep": round(bal * 0.08, 2),
        "z_pr_other": round(bal * 0.05, 2),
        "f_evm": 1713.6,
        "bal": bal,
        "z_posn_ob": round(z_posn_ob, 2),
        "z_dop_ob": round(z_dop_ob, 2),
        "otch_ob": round(otch_ob, 2),
        "t_s5_month": round(t_s5, 2),
    }


def _ensure_rfonts(run) -> None:
    r = run._element.get_or_add_rPr()
    rfonts = r.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        r.append(rfonts)
    rfonts.set(qn("w:ascii"), FONT_NAME)
    rfonts.set(qn("w:hAnsi"), FONT_NAME)
    rfonts.set(qn("w:cs"), FONT_NAME)
    rfonts.set(qn("w:eastAsia"), FONT_NAME)


def _cell_valign(cell, val: str = "center") -> None:
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    old = tcPr.find(qn("w:vAlign"))
    if old is not None:
        tcPr.remove(old)
    v = OxmlElement("w:vAlign")
    v.set(qn("w:val"), val)
    tcPr.append(v)


def _cell_borders(cell) -> None:
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    old = tcPr.find(qn("w:tcBorders"))
    if old is not None:
        tcPr.remove(old)
    borders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), "000000")
        borders.append(el)
    tcPr.append(borders)


def _table_borders(table: Table) -> None:
    tbl = table._tbl
    tblPr = tbl.tblPr
    if tblPr is None:
        tblPr = OxmlElement("w:tblPr")
        tbl.insert(0, tblPr)
    old = tblPr.find(qn("w:tblBorders"))
    if old is not None:
        tblPr.remove(old)
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), "000000")
        borders.append(el)
    tblPr.append(borders)


def set_cell(
    cell,
    text: str,
    bold: bool = False,
    align: WD_ALIGN_PARAGRAPH = CENTER,
    size: Pt = FONT_PT,
) -> None:
    text = str(text).replace("\n", " ").strip()
    while len(cell.paragraphs) > 1:
        el = cell.paragraphs[-1]._element
        el.getparent().remove(el)
    p = cell.paragraphs[0]
    p.alignment = align
    if p.runs:
        run = p.runs[0]
        run.text = text
        for extra in p.runs[1:]:
            extra.text = ""
    else:
        run = p.add_run(text)
    run.font.name = FONT_NAME
    run.font.size = size
    run.bold = bold
    _ensure_rfonts(run)
    _cell_valign(cell)


def clone_table_row(table: Table, template_tr) -> object:
    new_tr = deepcopy(template_tr)
    table._tbl.append(new_tr)
    return table.rows[-1]


def set_para_font(paragraph) -> None:
    for r in paragraph.runs:
        r.font.name = FONT_NAME
        r.font.size = FONT_PT
        _ensure_rfonts(r)


def paragraph_has_omath(paragraph) -> bool:
    return "m:oMath" in paragraph._element.xml


_OMATH_INDEX_CACHE: dict[str, frozenset[int]] = {}


def get_omath_paragraph_indices(template_path: Path | None = None) -> frozenset[int]:
    path = template_path or TEMPLATE
    key = str(path.resolve())
    if key not in _OMATH_INDEX_CACHE:
        doc = Document(str(path))
        _OMATH_INDEX_CACHE[key] = frozenset(
            i for i, p in enumerate(doc.paragraphs) if paragraph_has_omath(p)
        )
    return _OMATH_INDEX_CACHE[key]


def _is_omath_element(child) -> bool:
    tag = child.tag
    return tag.endswith("}oMath") or tag.endswith("}oMathPara")


def extract_text_before_omath(paragraph) -> str:
    """Текстовые run'ы до первой Word-формулы в абзаце."""
    parts: list[str] = []
    for child in paragraph._element:
        if _is_omath_element(child):
            break
        if child.tag == qn("w:r"):
            for t in child.iter():
                if t.tag == qn("w:t") and t.text:
                    parts.append(t.text)
    return "".join(parts).strip()


def trim_formula_ref_label_preserve_omath(paragraph, label: str) -> None:
    """Подпись (5.x) без лишних пробелов; oMath не трогаем."""
    p = paragraph._element
    p_pr = p.find(qn("w:pPr"))
    for child in list(p):
        if child is p_pr or _is_omath_element(child):
            continue
        p.remove(child)
    if label:
        run = OxmlElement("w:r")
        t = OxmlElement("w:t")
        t.text = label
        run.append(t)
        p.append(run)
        set_para_font(paragraph)


def tighten_empty_paragraph_gaps(doc: Document, lo: int = 100, hi: int = 380) -> int:
    """Сжать вертикальные отступы у пустых абзацев (индексы не меняются)."""
    from docx.shared import Pt

    n = 0
    for i in range(lo, min(hi + 1, len(doc.paragraphs))):
        para = doc.paragraphs[i]
        if para.text.replace("\xa0", " ").strip() or paragraph_has_omath(para):
            continue
        pf = para.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(0)
        pf.line_spacing = 1.0
        n += 1
    return n


def build_detail_calc_paragraphs(
    labor: dict,
    costs: dict,
    eff: dict,
    roles: list[dict],
    sa: dict[str, int],
) -> dict[int, str]:
    """Текстовые расчёты после формул (5.x); не затирают строки с oMath."""
    to = labor["to"]
    return {
        158: explain_wage(to, costs),
        161: (
            f"ЗПосн = Сср.ч · Тч · Кув = {calc.C_HOUR_DEV} · {to * 8} · 1,8 = "
            f"{fmt(costs['z_posn'])} руб."
        ),
        169: f"ЗДоп = {fmt(costs['z_posn'])} · 0,15 = {fmt(costs['z_dop'])} руб.",
        177: (
            f"Отчисл. = ({fmt(costs['z_posn'])} + {fmt(costs['z_dop'])}) · 0,346 = "
            f"{fmt(costs['otch'])} руб."
        ),
        181: (
            f"Зтр = {fmt(costs['z_posn'])} + {fmt(costs['z_dop'])} + {fmt(costs['otch'])} = "
            f"{fmt(costs['z_tr'])} руб."
        ),
        205: f"ZПосн.об = 12 · {fmt(costs['t_s5_month'])} = {fmt(costs['z_posn_ob'])} руб.",
        207: f"ZДоп.об = {fmt(costs['z_posn_ob'])} · 0,15 = {fmt(costs['z_dop_ob'])} руб.",
        209: (
            f"Отчисл.об = ({fmt(costs['z_posn_ob'])} + {fmt(costs['z_dop_ob'])}) · 0,346 = "
            f"{fmt(costs['otch_ob'])} руб."
        ),
        211: (
            f"Zобсл = {fmt(costs['z_posn_ob'])} + {fmt(costs['z_dop_ob'])} + {fmt(costs['otch_ob'])} = "
            f"{fmt(costs['z_pobsl'])} руб."
        ),
        219: f"Sар = 20,03 · 10 · 12 = {fmt(costs['z_ar'], 0)} руб.",
        227: f"A = S · 0,20 = {fmt(costs['bal'], 0)} · 0,20 = {fmt(costs['z_am'])} руб.",
        266: explain_machine(costs, sa),
        267: f"Змв = {fmt(costs['s_ch'])} · {int(costs['t_evm'])} = {fmt(costs['z_mv'])} руб.",
        274: (
            f"tэвм = (ТРП + ТВН) · 8 = ({sa['РП']} + {sa['ВН']}) · 8 = {int(costs['t_evm'])} ч."
        ),
        281: f"Змат (документация) = {fmt(costs['z_mat'], 0)} руб.",
        298: explain_zr(costs),
        300: (
            f"Зр = {fmt(costs['z_tr'])} + {fmt(costs['z_mv'])} + {fmt(costs['z_mat'], 0)} + "
            f"{fmt(costs['z_obsh'])} + {fmt(costs['z_nepr'])} = {fmt(costs['z_r'])} руб."
        ),
        313: f"Пр = {fmt(costs['z_r'])} · 0,30 = {fmt(costs['profit'])} руб.",
        321: explain_price(costs),
        329: f"НДС = {fmt(costs['c_opt'])} · 0,20 = {fmt(costs['nds'])} руб.",
        334: f"Цотп = {fmt(costs['c_opt'])} + {fmt(costs['nds'])} = {fmt(costs['c_otp'])} руб.",
        346: explain_roles(roles, eff["annual"]),
        359: (
            f"Тпр = Зр / Эгод = {fmt(costs['z_r'])} / {fmt(eff['annual'])} = {eff['t_pr']} года."
        ),
        367: (
            f"R = Эгод / Зр · 100 % = {fmt(eff['annual'])} / {fmt(costs['z_r'])} · 100 % = "
            f"{fmt(eff['r_pct'])} %."
        ),
    }


def set_intro_text_preserve_omath(paragraph, new_text: str) -> None:
    """Текст до первой Word-формулы; сама формула (oMath) не удаляется."""
    p = paragraph._element
    first_omath = next((i for i, c in enumerate(p) if _is_omath_element(c)), None)
    if first_omath is None:
        replace_para_text_clear_math(paragraph, new_text)
        return
    p_pr = p.find(qn("w:pPr"))
    for child in list(p):
        if child is p_pr or _is_omath_element(child):
            continue
        if child.tag == qn("w:r") or child.tag.endswith("}proofErr"):
            p.remove(child)
    run = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = new_text
    run.append(t)
    p.insert(first_omath, run)
    set_para_font(paragraph)


def restore_missing_omath_paragraphs(
    doc: Document, template_path: Path | None = None
) -> int:
    """Вернуть тело абзаца из шаблона, если Word-формула была стёрта при подстановке текста."""
    tpl = Document(str(template_path or TEMPLATE))
    restored = 0
    for i in get_omath_paragraph_indices(template_path):
        if i >= len(doc.paragraphs) or i >= len(tpl.paragraphs):
            continue
        filled, template = doc.paragraphs[i], tpl.paragraphs[i]
        if paragraph_has_omath(filled):
            continue
        f_el, t_el = filled._element, template._element
        p_pr = f_el.find(qn("w:pPr"))
        align = filled.alignment
        for child in list(f_el):
            if child is not p_pr:
                f_el.remove(child)
        for child in t_el:
            if child.tag == qn("w:pPr"):
                continue
            f_el.append(deepcopy(child))
        if align is not None:
            filled.alignment = align
        restored += 1
    return restored


def replace_para_text_clear_math(paragraph, new_text: str, align=None) -> None:
    """Заменить абзац, удалить oMath, сохранить свойства абзаца (pPr)."""
    p = paragraph._element
    pPr = p.find(qn("w:pPr"))
    for child in list(p):
        if child is not pPr:
            p.remove(child)
    if new_text:
        text = new_text.replace("\t", " ").strip()
        paragraph.add_run(text)
        set_para_font(paragraph)
    if align is not None:
        paragraph.alignment = align


def replace_para_text(paragraph, new_text: str) -> None:
    replace_para_text_clear_math(paragraph, new_text)


def apply_paragraph_updates(
    doc: Document,
    updates: dict[int, str],
    *,
    template_path: Path | None = None,
    preserve_intro: frozenset[int] | None = None,
) -> None:
    from formula_text import FORMULA_REF_RIGHT

    keep_intro = preserve_intro or frozenset({9, 14})
    for idx, text in updates.items():
        if idx >= len(doc.paragraphs) or idx in FORMULA_REF_RIGHT:
            continue
        p = doc.paragraphs[idx]
        if paragraph_has_omath(p):
            continue
        if idx in keep_intro:
            set_intro_text_preserve_omath(p, text)
        else:
            replace_para_text(p, text)


def fill_calc_result_paragraphs(
    doc: Document,
    labor: dict,
    costs: dict,
    eff: dict,
    sa: dict[str, int],
    stage_w: dict[str, float] | None = None,
    *,
    k_zero: bool = False,
    template_path: Path | None = None,
) -> None:
    """Подстановка текста; абзацы с Word-формулами не затираются."""
    from formula_text import fill_all_formula_text

    fill_all_formula_text(
        doc,
        labor,
        costs,
        eff,
        sa,
        stage_w or STAGE_W,
        k_zero=k_zero,
        template_path=template_path,
    )


def fill_stage_coef_paragraphs(doc: Document, weights: dict[str, float]) -> None:
    """Удельные веса в P49–P65 (дублирует build_calc_center — no-op если уже заполнено)."""
    pass


def explain_tn(vy: int) -> str:
    """Пошаговый расчёт Тн по табл. П.1.3 с показом интерполяции/экстраполяции."""
    table = calc.TN_TABLE
    v1, t1 = table[-1]
    v0, t0 = table[-2]
    slope = (t1 - t0) / (v1 - v0)
    if vy <= v1:
        for i in range(len(table) - 1):
            va, ta = table[i]
            vb, tb = table[i + 1]
            if va <= vy <= vb:
                tn = round(ta + (vy - va) / (vb - va) * (tb - ta))
                return (
                    f"По табл. П.1.3 для Vу = {fmt_int(vy)} LOC (между {fmt_int(va)} и {fmt_int(vb)} LOC):\n"
                    f"Тн = Тa + (Vу − Va)/(Vb − Va) · (Тb − Тa) = {ta} + ({fmt_int(vy)} − {fmt_int(va)})/"
                    f"({fmt_int(vb)} − {fmt_int(va)}) · ({tb} − {ta}) = {tn} чел.-дн."
                )
    tn = round(t1 + (vy - v1) * slope)
    add = vy - v1
    inc = round(add * slope, 1)
    return (
        f"В табл. П.1.3 для 3-й категории максимальный табличный объём V1 = {fmt_int(v1)} LOC, "
        f"Т1 = {t1} чел.-дн. Для Vу = {fmt_int(vy)} LOC > {fmt_int(v1)} применяем линейную экстраполяцию "
        f"по последнему отрезку ({fmt_int(v0)}–{fmt_int(v1)} LOC):\n"
        f"k = (Т1 − Т0)/(V1 − V0) = ({t1} − {t0})/({fmt_int(v1)} − {fmt_int(v0)}) = {slope:.4f} чел.-дн./LOC;\n"
        f"Тн = Т1 + (Vу − V1) · k = {t1} + ({fmt_int(vy)} − {fmt_int(v1)}) · {slope:.4f} = "
        f"{t1} + {inc} = {tn} чел.-дн."
    )


def explain_stage_adj(tn: int, sa: dict, sn: dict) -> str:
    ks, kn, kt, kur = 1.07, 0.63, 0.65, 1.0
    lines = [
        "Корректировка по стадиям (формула методички: Тст = Тн · Wст · Кс · Кн · Кт или · Кур):"
    ]
    total = 0
    for st in ["ТЗ", "ЭП", "ТП", "РП", "ВН"]:
        w = STAGE_W[st]
        ws = f"{w:.2f}".replace(".", ",")
        base = tn * w * ks * kn
        if st == "РП":
            t_a = round(base * kt)
            lines.append(
                f"– {st}: {tn} · {ws} · {ks} · {kn} · {kt} = {t_a} чел.-дн.;"
            )
        else:
            t_a = round(base * kur)
            lines.append(
                f"– {st}: {tn} · {ws} · {ks} · {kn} = {t_a} чел.-дн.;"
            )
        total += t_a
    lines.append(f"Сумма: То = {' + '.join(str(sa[s]) for s in ['ТЗ','ЭП','ТП','РП','ВН'])} = {total} чел.-дн.")
    return "\n".join(lines)


def explain_wage(to: int, costs: dict) -> str:
    c = calc.C_HOUR_DEV
    h = to * 8
    month_st = round(calc.T_ST_2026 * calc.K_TARIFF_2026, 2)
    return (
        f"Сср.ч = 297 · 1,57 · 3,0 / 168 = {fmt(month_st)} / 168 = {c} руб./ч.\n"
        f"Тч = То · 8 = {to} · 8 = {h} ч.\n"
        f"ЗПосн = Сср.ч · Тч · Кув = {c} · {h} · 1,8 = {fmt(costs['z_posn'])} руб.\n"
        f"ЗДоп = ЗПосн · 0,15 = {fmt(costs['z_posn'])} · 0,15 = {fmt(costs['z_dop'])} руб.\n"
        f"Отчисл. = (ЗПосн + ЗДоп) · 0,346 = {fmt(costs['z_posn'])} + {fmt(costs['z_dop'])} · 0,346 = "
        f"{fmt(costs['otch'])} руб.\n"
        f"Зтр = ЗПосн + ЗДоп + Отчисл. = {fmt(costs['z_tr'])} руб."
    )


def explain_machine(costs: dict, sa: dict) -> str:
    num = (
        costs["z_pobsl"]
        + costs["z_ar"]
        + costs["z_am"]
        + costs["z_ep"]
        + costs["z_vm"]
        + costs["z_tr_rep"]
        + costs["z_pr_other"]
    )
    return (
        f"Балансовая стоимость S = K · (1 + 0,12) = {fmt(costs['bal'] / 1.12, 0)} · 1,12 = {fmt(costs['bal'], 0)} руб.\n"
        f"Zобсл = {fmt(costs['z_pobsl'])}; Sar = {fmt(costs['z_ar'], 0)}; A = {fmt(costs['z_am'])}; "
        f"Zэ = {fmt(costs['z_ep'])}; Zмат = {fmt(costs['z_mat_pe'])}; Zрем = {fmt(costs['z_tr_rep'])}; "
        f"Zпр = {fmt(costs['z_pr_other'])} руб.\n"
        f"Сч = ({fmt(costs['z_pobsl'])} + {fmt(costs['z_ar'], 0)} + {fmt(costs['z_am'])} + {fmt(costs['z_ep'])} + "
        f"{fmt(costs['z_vm'])} + {fmt(costs['z_tr_rep'])} + {fmt(costs['z_pr_other'])}) / {fmt(costs['f_evm'], 0)} = "
        f"{fmt(num, 2)} / {fmt(costs['f_evm'], 0)} = {fmt(costs['s_ch'])} руб./ч.\n"
        f"tэвм = (ТРП + ТВН) · 8 = ({sa['РП']} + {sa['ВН']}) · 8 = {int(costs['t_evm'])} ч.\n"
        f"Змв = Сч · tэвм = {fmt(costs['s_ch'])} · {int(costs['t_evm'])} = {fmt(costs['z_mv'])} руб."
    )


def explain_zr(costs: dict) -> str:
    return (
        f"Зр = Зтр + Змв + Змат + Зобщ.пр + Знепр.ком (5.3) = {fmt(costs['z_tr'])} + {fmt(costs['z_mv'])} + "
        f"{fmt(costs['z_mat'], 0)} + {fmt(costs['z_obsh'])} + {fmt(costs['z_nepr'])} = {fmt(costs['z_r'])} руб."
    )


def explain_price(costs: dict) -> str:
    return (
        f"Пр = S(Зр) · Ур/100 = {fmt(costs['z_r'])} · 0,30 = {fmt(costs['profit'])} руб.\n"
        f"Цопт = Зр + Пр = {fmt(costs['z_r'])} + {fmt(costs['profit'])} = {fmt(costs['c_opt'])} руб.\n"
        f"Рндс = Цопт · Hндс = {fmt(costs['c_opt'])} · 0,20 = {fmt(costs['nds'])} руб.\n"
        f"Цотп.ндс = Цопт + Рндс = {fmt(costs['c_opt'])} + {fmt(costs['nds'])} = {fmt(costs['c_otp'])} руб."
    )


def explain_roles(roles: list[dict], total: float) -> str:
    lines = []
    for r in roles:
        places = int(r["places"])
        lines.append(
            f"– {r['role']}: {r['h_per_day']} ч/дн · {places} мест · "
            f"{calc.WORK_DAYS_YEAR} дн · {r['hourly']} руб./ч → "
            f"{int(r['h_year'])} ч/год = {fmt(r['saving'])} руб./год."
        )
    lines.append(f"Эгод = {' + '.join(fmt(r['saving']) for r in roles)} = {fmt(total)} руб./год.")
    return "\n".join(lines)


def text_51() -> str:
    return (
        "Внедрение веб-приложения «Волонтёрский портал университета» в ГГТУ обеспечивает "
        "экономический эффект за счёт автоматизации учёта волонтёрской деятельности "
        f"({calc.ACTIVE_VOLUNTEERS} активных волонтёров-студентов), сокращения трудозатрат "
        "руководителя направления, администратора и деканата, а также времени самих волонтёров.\n"
        "Первый источник — снижение трудозатрат руководителя волонтёрского направления: публикация "
        "мероприятий, сбор заявок и учёт присутствия через Telegram и Excel заменяются единым "
        "порталом; экономия до 2 ч/день.\n"
        "Второй — автоматизация отчётности для деканата: формирование сводов Excel/PDF "
        "сокращается с ~3 ч до нескольких минут.\n"
        "Третий — разгрузка администратора при поиске волонтёров, ведении кампаний и работе с медиа.\n"
        "Четвёртый — экономия времени студентов-волонтёров: регистрация на мероприятия, просмотр "
        "новостей и подтверждение участия без переписки в мессенджерах.\n"
        "Пятый — повышение качества данных (PostgreSQL, роли, аудит, MinIO) и масштабируемость "
        "(Docker, ASP.NET Core, React)."
    )


def rebuild_catalog_table(doc: Document, labor: dict) -> None:
    """Таблица 5.1: расширяем table 1, клонируя оформление строки-образца."""
    table: Table = doc.tables[1]
    tpl_row = (
        deepcopy(table.rows[1]._tr)
        if len(table.rows) > 1
        else deepcopy(table.rows[0]._tr)
    )
    while len(table.rows) > 1:
        table._tbl.remove(table.rows[-1]._tr)

    groups = [
        (
            "1. Ввод, анализ входной информации",
            ["101", "102", "104", "107", "109"],
        ),
        ("2. Формирование и ведение базы данных", ["201", "202", "203", "206", "207", "209"]),
        ("3. Формирование и обработка файлов", ["301", "303", "305"]),
        ("4. Мониторинг и управление", ["501", "502", "506", "507"]),
        ("5. Тестирование", ["601"]),
        ("6. Формирование документов и аналитика", ["703", "705"]),
        ("7. Веб-портал", ["801", "806", "809", "810", "811"]),
    ]
    fn_map = {c: (n, vo, vy) for c, n, vo, vy in labor["functions"]}

    for gtitle, codes in groups:
        row = clone_table_row(table, tpl_row).cells
        set_cell(row[0], "", bold=True)
        set_cell(row[1], gtitle, bold=True, align=LEFT)
        set_cell(row[2], "", bold=True)
        set_cell(row[3], "", bold=True)
        for code in codes:
            if code not in fn_map:
                continue
            name, vo, vy = fn_map[code]
            row = clone_table_row(table, tpl_row).cells
            set_cell(row[0], code)
            set_cell(row[1], name, align=LEFT)
            set_cell(row[2], str(vo))
            set_cell(row[3], str(vy))

    total_vo = labor["vo"]
    total_vy = labor["vy"]
    row = clone_table_row(table, tpl_row).cells
    set_cell(row[0], "")
    set_cell(row[1], "Итого", bold=True)
    set_cell(row[2], fmt_int(total_vo), bold=True)
    set_cell(row[3], fmt_int(total_vy), bold=True)

    set_cell(doc.tables[0].rows[5].cells[1], groups[0][0], align=LEFT)


def fill_table_labor(table: Table, labor: dict) -> None:
    """Таблица 5.2: индексы строк как в шаблоне куратора (14 строк, 0–13)."""
    sn, sa = labor["stages_norm"], labor["stages_adj"]
    stages = ["ТЗ", "ЭП", "ТП", "РП", "ВН"]

    def put(ri: int, ci: int, val: str, bold: bool = False) -> None:
        set_cell(table.rows[ri].cells[ci], val, bold=bold)

    put(2, 7, fmt_int(labor["vo"]))
    put(3, 7, fmt_int(labor["vy"]))
    put(4, 7, "3")
    put(5, 7, str(labor["tn"]))
    for ci in range(2, 7):
        put(6, ci, "1,07")
        put(7, ci, "0,63")
    put(8, 5, "0,65")
    for ci in range(2, 7):
        put(9, ci, "0,63")
    for ci, st in enumerate(stages, start=2):
        put(10, ci, f"{STAGE_W[st]:.2f}".replace(".", ","))
    for ci, st in enumerate(stages, start=2):
        put(11, ci, str(int(sn[st])))
    put(11, 7, str(labor["tn"]))
    for ci, st in enumerate(stages, start=2):
        put(12, ci, str(sa[st]))
    put(13, 7, str(labor["to"]), bold=True)


def _inject_symbol_in_name(cell, symbol: str) -> None:
    """Подставить обозначение в «()» или в конец наименования статьи."""
    import re

    text = cell.text.replace("\n", " ").strip()
    if not text:
        return
    if "()" in text:
        text = text.replace("()", f"({symbol})")
    elif f"({symbol})" not in text:
        text = re.sub(r"\(\s*\)", f"({symbol})", text, count=1)
    set_cell(cell, text, align=LEFT)


def fill_table_costs(table: Table, costs: dict) -> None:
    data = {
        2: fmt(costs["z_tr"]),
        3: fmt(costs["z_posn"]),
        4: fmt(costs["z_dop"]),
        5: fmt(costs["otch"]),
        6: fmt(costs["z_mv"]),
        7: fmt(costs["s_ch"]),
        8: fmt(costs["z_pobsl"]),
        9: fmt(costs["z_ar"]),
        10: fmt(costs["z_am"]),
        11: fmt(costs["z_ep"]),
        12: fmt(costs["f_evm"]),
        13: fmt(costs["z_vm"]),
        14: fmt(costs["z_tr_rep"]),
        15: fmt(costs["z_pr_other"]),
        16: str(int(costs["t_evm"])),
        17: fmt(costs["z_mat"], 0),
        18: fmt(costs["z_obsh"]),
        19: fmt(costs["z_nepr"]),
        20: fmt(costs["z_r"]),
    }
    symbols = {
        2: "Зтр",
        6: "Змв",
        17: "Змат",
        18: "Зобщ.пр",
        19: "Знепр.ком",
        20: "Зр",
    }
    for ri, val in data.items():
        row = table.rows[ri]
        if ri in symbols:
            _inject_symbol_in_name(row.cells[1], symbols[ri])
        set_cell(row.cells[2], val)


def fill_table_price(table: Table, costs: dict) -> None:
    values = {
        2: fmt(costs["z_tr"]),
        3: fmt(costs["z_posn"]),
        4: fmt(costs["z_dop"]),
        5: fmt(costs["otch"]),
        6: fmt(costs["z_mv"]),
        7: "0",
        8: "0",
        9: fmt(costs["z_mat"], 0),
        10: fmt(costs["z_obsh"]),
        11: fmt(costs["z_seb"]),
        12: fmt(costs["z_nepr"]),
        13: fmt(costs["z_r"]),
        14: fmt(costs["profit"]),
        15: fmt(costs["c_opt"]),
        16: fmt(costs["nds"]),
        17: fmt(costs["c_otp"]),
    }
    symbols = {
        2: "Зтр",
        3: "ЗПосн",
        4: "ЗДоп",
        5: "Ссоц",
        6: "Змв",
        7: "Зэт",
        8: "Зтех",
        9: "Змат",
        10: "Зобщ.пр",
        11: "С(Зр)",
        12: "Знепр.ком",
        13: "С",
        14: "Пр",
        15: "Цопт",
        16: "Рндс",
        17: "Цотп.ндс",
    }
    for ri, val in values.items():
        row = table.rows[ri]
        if ri in symbols:
            set_cell(row.cells[2], symbols[ri], align=CENTER)
        set_cell(row.cells[3], val)


def fill_table_roles(table: Table, roles: list[dict], total: float) -> None:
    """Таблица 5.5: блоки по 6 строк на каждую роль + итого."""
    if len(table.rows) < 7:
        return

    block_trs = [deepcopy(table.rows[i]._tr) for i in range(1, 7)]
    dots_tr = deepcopy(table.rows[13]._tr) if len(table.rows) > 13 else None
    total_label_tr = deepcopy(table.rows[14]._tr) if len(table.rows) > 14 else None
    total_val_tr = deepcopy(table.rows[15]._tr) if len(table.rows) > 15 else None

    tbl = table._tbl
    while len(table.rows) > 1:
        tbl.remove(table.rows[-1]._tr)

    fields = ["h_per_day", "places", "h_year", "hourly", "saving"]
    for r in roles:
        for j, tr in enumerate(block_trs):
            tbl.append(deepcopy(tr))
            row = table.rows[-1]
            if j == 0:
                set_cell(row.cells[0], f"для {r['role']}")
                continue
            key = fields[j - 1]
            val = r[key]
            if key == "h_per_day":
                text = str(val).replace(".", ",")
            elif key == "places":
                text = str(int(val))
            elif key == "h_year":
                text = str(int(val))
            elif key == "hourly":
                text = str(val).replace(".", ",")
            else:
                text = fmt(val)
            set_cell(row.cells[1], text)

    if dots_tr is not None:
        tbl.append(deepcopy(dots_tr))
        set_cell(table.rows[-1].cells[0], "……………")
        if len(table.rows[-1].cells) > 1:
            set_cell(table.rows[-1].cells[1], "")
    if total_label_tr is not None:
        tbl.append(deepcopy(total_label_tr))
        set_cell(table.rows[-1].cells[0], "итого по организации")
    if total_val_tr is not None:
        tbl.append(deepcopy(total_val_tr))
        set_cell(table.rows[-1].cells[1], fmt(total))


def fill_table_tep(
    table: Table, labor: dict, costs: dict, eff: dict, k_ob: float | None = None
) -> None:
    """ТЭП (табл. 29): строки 12 и 15 — заголовки разделов, не перезаписываем."""
    k_val = 0.0 if k_ob is not None and k_ob == 0 else calc.K_TOTAL
    rows = {
        2: str(labor["to"]),
        3: fmt(k_val, 2),
        4: fmt(costs["z_r"]),
        5: fmt(costs["z_tr"]),
        6: fmt(costs["z_mv"]),
        7: "0",
        8: "0",
        9: fmt(costs["z_mat"], 0),
        10: fmt(costs["z_obsh"]),
        11: fmt(costs["z_nepr"]),
        13: "1",
        14: fmt(costs["c_otp"]),
        16: fmt(eff["r_pct"]),
        17: str(eff["t_pr"]),
        18: fmt(eff["annual"]),
    }
    for ri, val in rows.items():
        set_cell(table.rows[ri].cells[2], val)


def fill_paragraphs(doc: Document, labor: dict, costs: dict, eff: dict, roles: list[dict]) -> None:
    sa = labor["stages_adj"]
    sn = labor["stages_norm"]
    tn = labor["tn"]
    to = labor["to"]
    vo = labor["vo"]

    updates: dict[int, str] = {
        4: text_51(),
        24: (
            f"Исходные данные: Vо = ΣVi = {fmt_int(vo)} LOC (каталог [1, с. 53–56]); "
            f"Vу = {fmt_int(labor['vy'])} LOC (C# — {fmt_int(labor['csharp'])}, TS/React — {fmt_int(labor['typescript'])}). "
            f"Категория сложности — 3-я: интерактивный веб-доступ, СУБД PostgreSQL, клиент–сервер [1, с. 57]."
        ),
        25: "Нормативная трудоёмкость Тн определяется по табл. П.1.3 методических указаний [1, с. 57–59]:",
        26: explain_tn(labor["vy"]),
        27: f"Итого нормативная трудоёмкость: Тн = {tn} чел.-дн.",
        29: (
            "Коэффициент повышения сложности Кс (сложные структуры БД +0,07) [1, табл. П.2.1]:"
        ),
        31: "Кс = 1 + 0,07 = 1,07.",
        33: (
            "Разрабатываемое приложение относится к категории новизны В (типовые решения на базе "
            "ASP.NET Core, Entity Framework, React). Коэффициент новизны:"
        ),
        35: "0,63.",
        37: (
            "Коэффициент новизны Кн = 0,63 (категория В, табл. П.2.2 [1]) — умножение трудоёмкости "
            "на 0,63 (снижение на 37 % относительно 1,0)."
        ),
        38: (
            "Коэффициент стандартных модулей Kт = 0,65 (доля типовых модулей ~45 %, табл. П.2.3 [1]), "
            "применяется на стадии РП:"
        ),
        40: "0,65.",
        42: (
            "Коэффициент средств разработки: ASP.NET Core (0,7), PostgreSQL (0,7), CASE Draw.io (0,25). "
            "Итоговый Kur для стадий, кроме РП:"
        ),
        44: "0,63.",
        67: explain_stage_adj(tn, sa, sn),
        68: "– для стадии ТЗ:",
        70: f"ТТЗ = {tn} · 0,16 · 1,07 · 0,63 = {sa['ТЗ']} чел.-дн.;",
        72: "– для стадии ЭП:",
        74: f"ТЭП = {tn} · 0,16 · 1,07 · 0,63 = {sa['ЭП']} чел.-дн.;",
        76: "– для стадии ТП:",
        78: f"ТТП = {tn} · 0,16 · 1,07 · 0,63 = {sa['ТП']} чел.-дн.;",
        80: "– для стадии РП:",
        82: f"ТРП = {tn} · 0,35 · 1,07 · 0,63 · 0,65 = {sa['РП']} чел.-дн.;",
        84: "– для стадии ВН:",
        85: f"ТВН = {tn} · 0,15 · 1,07 · 0,63 = {sa['ВН']} чел.-дн.;",
        89: (
            f"То = ТТЗ + ТЭП + ТТП + ТРП + ТВН = {sa['ТЗ']} + {sa['ЭП']} + {sa['ТП']} + {sa['РП']} + {sa['ВН']} = "
            f"{to} чел.-дн."
        ),
        95: f"Общая скорректированная трудоёмкость разработки ПО: То = {to} чел.-дн. (табл. 5.2).",
        105: (
            f"Стоимость ПЭВМ Kоб = {fmt_int(int(calc.K_LAPTOP_BYN))} BYN [2]. ТЗР = 6 %:"
        ),
        107: (
            f"Kоб,тзр = {fmt_int(int(calc.K_LAPTOP_BYN))} · 1,06 = {fmt(calc.K_TOTAL, 2)} руб."
        ),
        110: f"Kпр = 0 руб.",
        112: (
            f"K = Kоб + Kна − Kл + Kпр = {fmt(calc.K_TOTAL, 2)} + 0 − 0 + 0 = {fmt(calc.K_TOTAL, 2)} руб."
        ),
        157: "Расчёт по формуле (5.8):",
        158: explain_wage(to, costs),
        159: f"Сср.ч = {calc.C_HOUR_DEV} руб./ч.",
        161: f"ЗПосн = {fmt(costs['z_posn'])} руб.",
        169: f"ЗДоп = {fmt(costs['z_posn'])} · 0,15 = {fmt(costs['z_dop'])} руб.",
        177: (
            f"Отчисл. = ({fmt(costs['z_posn'])} + {fmt(costs['z_dop'])}) · 0,346 = {fmt(costs['otch'])} руб."
        ),
        181: (
            f"Зтр = {fmt(costs['z_posn'])} + {fmt(costs['z_dop'])} + {fmt(costs['otch'])} = {fmt(costs['z_tr'])} руб."
        ),
        205: f"ZПосн.об = 12 · {fmt(costs['t_s5_month'])} = {fmt(costs['z_posn_ob'])} руб.",
        207: f"ZДоп.об = {fmt(costs['z_posn_ob'])} · 0,15 = {fmt(costs['z_dop_ob'])} руб.",
        209: (
            f"Отчисл.об = ({fmt(costs['z_posn_ob'])} + {fmt(costs['z_dop_ob'])}) · 0,346 = {fmt(costs['otch_ob'])} руб."
        ),
        211: (
            f"Zобсл = {fmt(costs['z_posn_ob'])} + {fmt(costs['z_dop_ob'])} + {fmt(costs['otch_ob'])} = "
            f"{fmt(costs['z_pobsl'])} руб."
        ),
        219: f"Sар = 20,03 · 10 · 12 = {fmt(costs['z_ar'], 0)} руб.",
        227: f"A = S · 0,20 = {fmt(costs['bal'], 0)} · 0,20 = {fmt(costs['z_am'])} руб.",
        265: "Стоимость машино-часа (5.11) и затраты машинного времени:",
        266: explain_machine(costs, sa),
        267: f"Змв = {fmt(costs['s_ch'])} · {int(costs['t_evm'])} = {fmt(costs['z_mv'])} руб.",
        274: (
            f"tэвм = (ТРП + ТВН) · 8 = ({sa['РП']} + {sa['ВН']}) · 8 = {int(costs['t_evm'])} ч."
        ),
        280: (
            "Использованы Visual Studio Code, .NET SDK, PostgreSQL, Docker; "
            "Зтех = 0, Зэт = 0."
        ),
        281: f"Змат (документация) = {fmt(costs['z_mat'], 0)} руб.",
        297: "Полная себестоимость (5.3):",
        298: explain_zr(costs),
        313: f"Пр = {fmt(costs['z_r'])} · 0,30 = {fmt(costs['profit'])} руб.",
        317: "Отпускная цена (5.24–5.26):",
        321: explain_price(costs),
        329: f"НДС = {fmt(costs['c_opt'])} · 0,20 = {fmt(costs['nds'])} руб.",
        333: f"Цотп = {fmt(costs['c_opt'])} + {fmt(costs['nds'])} = {fmt(costs['c_otp'])} руб.",
        346: explain_roles(roles, eff["annual"]),
        351: (
            f"Примечание – Средняя часовая ставка: {calc.T_ST_2026} · 1,57 · 3,0 / 168 = "
            f"{calc.C_HOUR_DEV} руб./ч."
        ),
        369: (
            f"По результатам анализа реализация волонтёрского портала экономически целесообразна. "
            f"Срок окупаемости Тпр = {eff['t_pr']} года, рентабельность R = {fmt(eff['r_pct'])} %."
        ),
        355: (
            f"Тпр = Зр / Эгод = {fmt(costs['z_r'])} / {fmt(eff['annual'])} = {eff['t_pr']} года."
        ),
        363: (
            f"R = Эгод / Зр · 100 % = {fmt(eff['annual'])} / {fmt(costs['z_r'])} · 100 % = {fmt(eff['r_pct'])} %."
        ),
    }

    apply_paragraph_updates(doc, updates)
    fill_stage_coef_paragraphs(doc, STAGE_W)
    fill_calc_result_paragraphs(doc, labor, costs, eff, sa, STAGE_W)


def format_all_tables(doc: Document) -> None:
    """Приводит таблицы к единому виду: TNR 14, границы, выравнивание как в шаблоне."""
    for ti, table in enumerate(doc.tables):
        _table_borders(table)
        ncols = len(table.columns)
        for ri, row in enumerate(table.rows):
            for ci, cell in enumerate(row.cells):
                _cell_borders(cell)
                is_header = (
                    (ti == 1 and ri == 0)
                    or (ti in (2, 3, 4, 6) and ri <= 1)
                    or (ti == 5 and ri == 0)
                )
                is_total = "итого" in cell.text.lower()
                bold = is_header or is_total or (
                    ti == 1 and ri > 0 and not row.cells[0].text.strip().isdigit()
                    and row.cells[0].text.strip() == ""
                    and row.cells[1].text.strip().startswith(("1.", "2.", "3.", "4.", "5.", "6.", "7."))
                )
                if ti == 0:
                    align = CENTER
                elif ti == 1:
                    if ri == 0:
                        align = CENTER
                    elif ci == 1:
                        align = LEFT
                    else:
                        align = CENTER
                elif ti == 2:
                    align = LEFT if ci == 1 else CENTER
                    if ri <= 1:
                        bold = True
                elif ti in (3, 4, 6):
                    align = CENTER if ci == ncols - 1 else LEFT
                    if ri <= 1:
                        bold = True
                elif ti == 5:
                    align = LEFT if ci == 0 else CENTER
                    if ri == 0:
                        bold = True
                else:
                    align = CENTER
                text = cell.text.replace("\n", " ").strip()
                set_cell(cell, text, bold=bold, align=align)

    # Заголовок табл. 5.1 (многострочный) — только текст стека, без сброса merge
    t0 = doc.tables[0]
    for ci in (2, 3):
        cell = t0.rows[2].cells[ci]
        set_cell(cell, "C# / TypeScript (VS Code)", bold=False, align=CENTER)


def main() -> None:
    labor = calc_labor_curator()
    costs = calc_costs_detail(labor["to"], labor["stages_adj"])

    roles = calc.build_annual_effect_roles()
    annual = round(sum(r["saving"] for r in roles), 2)
    t_pr = round(costs["z_r"] / annual, 2) if annual else 0
    r_pct = round(annual / costs["z_r"] * 100, 2) if costs["z_r"] else 0
    eff = {"annual": annual, "t_pr": t_pr, "r_pct": r_pct}

    work = OUT.parent / "_work_curator_fill.docx"
    shutil.copy2(TEMPLATE, work)
    doc = Document(str(work))

    fill_paragraphs(doc, labor, costs, eff, roles)
    rebuild_catalog_table(doc, labor)
    fill_table_labor(doc.tables[2], labor)
    fill_table_costs(doc.tables[3], costs)
    fill_table_price(doc.tables[4], costs)
    fill_table_roles(doc.tables[5], roles, annual)
    fill_table_tep(doc.tables[6], labor, costs, eff)
    format_all_tables(doc)

    doc.save(str(work))
    downloads = Path(
        r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование - заполнено.docx"
    )
    for target in (OUT, downloads):
        try:
            shutil.copy2(work, target)
        except PermissionError:
            alt = target.parent / (target.stem + "_new.docx")
            shutil.copy2(work, alt)
            print(f"Locked, saved: {alt}")
    if work.exists():
        work.unlink(missing_ok=True)
    print(f"Saved: {OUT}")
    print(f"Vу={labor['vy']}, То={labor['to']}, Зр={costs['z_r']}, Эгод={annual}, Тпр={t_pr}")


if __name__ == "__main__":
    main()
