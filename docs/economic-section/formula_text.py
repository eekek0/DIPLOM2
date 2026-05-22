# -*- coding: utf-8 -*-
"""Формулы: номера (5.x) справа, расчёты — одна строка на абзац, без дублей."""
from __future__ import annotations

import calculate as calc
from fill_curator_template import fmt, fmt_int

# Абзацы, где в шаблоне только формула (5.x) по правому краю
FORMULA_REF_RIGHT: dict[int, str] = {
    11: ",                                                (5.1)",
    16: ",\t(5.2)",
    129: "            (5.3)",
    133: ",                             (5.4)",
    138: ",                                    (5.5)",
    144: ",                                            (5.6)",
    155: ",                                                (5.8)",
    165: ",                                    (5.9)",
    173: ",                          (5.10)",
    185: ",                          (5.11)",
    191: ",                             (5.12)",
    214: ",                                              (5.13)",
    223: ",                                            (5.14)",
    231: ",                                     (5.15)",
    235: ",                                     (5.16)",
    243: ",                                             (5.17)",
    251: ",                                              (5.18)",
    259: ",                                           (5.19)",
    271: ",                                   (5.20)",
    284: ",                                       (5.21)",
    292: ",                                        (5.22)",
    310: "                                                     (5.23)",
    319: ",                                              (5.24)",
    325: ",                                      (5.25)",
    333: ",                                    (5.26)",
    355: ",                                                 (5.27)",
    363: "(5.42)",
}

# Подписи стадий (расчёт — в следующем абзаце по центру)
STAGE_LABEL_PARAS: dict[int, str] = {
    68: "– для стадии ТЗ:",
    72: "– для стадии ЭП:",
    76: "– для стадии ТП:",
    80: "– для стадии РП:",
    84: "– для стадии ВН:",
}
# Абзацы с развёрнутым текстовым расчётом (после формул 5.x)
DETAIL_CALC_PARAS = frozenset({
    158, 159, 161, 169, 177, 181,
    205, 207, 209, 211, 219, 227,
    266, 274, 281,
    298, 300, 313, 321, 329, 334,
    346, 359, 367,
})

# Результаты расчётов (один абзац = одна строка, выравнивание по центру как в шаблоне)
CALC_CENTER: dict[int, str] = {}


def wcoef(v: float) -> str:
    return f"{v:.2f}".replace(".", ",")


def fnum(v: float) -> str:
    return f"{v:.2f}".replace(".", ",")


def stage_labor_line(
    stage: str,
    tn: int,
    result: int,
    weight: float,
    *,
    ks: float = 1.07,
    kn: float = 0.63,
    kt: float = 0.65,
    kur: float = 1.0,
) -> str:
    meta = {
        "ТЗ": ("Ту.т.з", "Кт.з", kur, False),
        "ЭП": ("Ту.э.п", "Кэ.п", kur, False),
        "ТП": ("Ту.т.п", "Кт.п", kur, False),
        "РП": ("Ту.р.п", "Кр.п", kt, True),
        "ВН": ("Ту.в.н", "Кв.н", kur, False),
    }
    t_name, k_name, k_last, use_kt = meta[stage]
    w, ks_s, kn_s, k_s = wcoef(weight), fnum(ks), fnum(kn), fnum(k_last)
    if use_kt:
        return (
            f"{t_name} = Тн·{k_name}·Кс·Кн·Кт = {tn}·{w}·{ks_s}·{kn_s}·{k_s} = {result} чел.-дн.;"
        )
    return (
        f"{t_name} = Тн·{k_name}·Кс·Кн·Кур = {tn}·{w}·{ks_s}·{kn_s}·{k_s} = {result} чел.-дн.;"
    )


def build_calc_center(
    labor: dict,
    costs: dict,
    eff: dict,
    sa: dict[str, int],
    stage_w: dict[str, float],
    *,
    k_zero: bool = False,
) -> dict[int, str]:
    to, tn, t_ch = labor["to"], labor["tn"], labor["to"] * 8
    t_evm = int(costs["t_evm"])
    c, hour = costs, calc.C_HOUR_DEV
    h = fnum(hour)

    out: dict[int, str] = {
        27: f"Тн = {tn} чел.-дн.",
        31: "Кс = 1 + 0,07 = 1,07.",
        35: "Кн = 0,63.",
        40: "Кт = 0,65.",
        44: "Кур = 1,0 (ТЗ, ЭП, ТП, ВН); на РП дополнительно Кт = 0,65.",
        49: f"Кт.з = {wcoef(stage_w['ТЗ'])};",
        53: f"Кэ.п = {wcoef(stage_w['ЭП'])};",
        57: f"Кт.п = {wcoef(stage_w['ТП'])};",
        61: f"Кр.п = {wcoef(stage_w['РП'])};",
        65: f"Кв.н = {wcoef(stage_w['ВН'])};",
        70: stage_labor_line("ТЗ", tn, sa["ТЗ"], stage_w["ТЗ"]),
        74: stage_labor_line("ЭП", tn, sa["ЭП"], stage_w["ЭП"]),
        78: stage_labor_line("ТП", tn, sa["ТП"], stage_w["ТП"]),
        82: stage_labor_line("РП", tn, sa["РП"], stage_w["РП"]),
        85: stage_labor_line("ВН", tn, sa["ВН"], stage_w["ВН"]),
        89: (
            f"То = {sa['ТЗ']}+{sa['ЭП']}+{sa['ТП']}+{sa['РП']}+{sa['ВН']} = {to} чел.-дн."
        ),
        107: (
            "Kоб = 0 руб. (вариант без учёта стоимости ПЭВМ)."
            if k_zero
            else (
                f"Kоб,тзр = {fmt_int(int(calc.K_LAPTOP_BYN))}·1,06 = "
                f"{fmt(calc.K_TOTAL, 2)} руб."
            )
        ),
        110: "Kпр = 0 руб.",
        112: "K = Kоб + Kна − Kл + Kпр = 0 руб." if k_zero else f"K = {fmt(calc.K_TOTAL, 2)} руб.",
    }
    return out


def volume_symbol_paragraphs() -> dict[int, str]:
    return {
        9: (
            "Общий объём ПО (Vо) определяется по каталогу функций [1, с. 53–56], формула (5.1):"
        ),
        14: "Уточнённый объём ПО (Vу) — формула (5.2):",
    }


def cost_article_symbol_paragraphs(doc) -> dict[int, str]:
    mapping = {
        118: "Зтр",
        120: "Змв",
        121: "Змат",
        122: "Зэт",
        124: "Зобщ.пр",
        126: "Знепр.ком",
        241: "Зв.м",
        249: "Зт.р",
        257: "Зпр",
    }
    out: dict[int, str] = {}
    for idx, sym in mapping.items():
        if idx >= len(doc.paragraphs):
            continue
        t = doc.paragraphs[idx].text
        if "()" in t:
            out[idx] = t.replace("()", f"({sym})")
        elif f"({sym})" not in t and " (" in t and ")" in t:
            # «затраты на материалы (), необходимые…»
            import re

            out[idx] = re.sub(r"\(\s*\)", f"({sym})", t, count=1)
    return out


# Вводный текст перед формулой (5.1)/(5.2): убрать только oMath, строку не затирать
INTRO_BEFORE_FORMULA_PARAS = frozenset({9, 14})


def align_formula_ref_paragraphs(doc) -> None:
    """Формулы (5.x) — по центру, как в шаблоне методички."""
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    for idx in FORMULA_REF_RIGHT:
        if idx < len(doc.paragraphs):
            doc.paragraphs[idx].alignment = WD_ALIGN_PARAGRAPH.CENTER


def trim_formula_ref_labels(doc) -> None:
    """Подписи (5.x) без десятков пробелов перед номером."""
    import re

    from fill_curator_template import trim_formula_ref_label_preserve_omath

    for idx, ref in FORMULA_REF_RIGHT.items():
        if idx >= len(doc.paragraphs):
            continue
        m = re.search(r"\(5\.\d+\)", ref)
        if not m:
            continue
        num = m.group(0)
        label = f", {num}" if ref.strip().startswith(",") else num
        trim_formula_ref_label_preserve_omath(doc.paragraphs[idx], label)


def strip_omath_except_labeled_formulas(doc, template_path=None) -> int:
    """
    Оставить полные Word-формулы в абзацах с подписью (5.1)–(5.42).
    В остальных абзацах с oMath — убрать уравнение (там будет текстовый расчёт).
    """
    from pathlib import Path

    from docx import Document

    from fill_curator_template import (
        _is_omath_element,
        extract_text_before_omath,
        get_omath_paragraph_indices,
        paragraph_has_omath,
        replace_para_text_clear_math,
    )

    tpl_path = template_path
    tpl_doc = Document(str(tpl_path)) if tpl_path and Path(tpl_path).exists() else None

    n = 0
    for idx in get_omath_paragraph_indices(template_path):
        if idx >= len(doc.paragraphs):
            continue
        if idx in FORMULA_REF_RIGHT:
            continue
        p = doc.paragraphs[idx]
        if not paragraph_has_omath(p):
            continue
        if idx in INTRO_BEFORE_FORMULA_PARAS:
            el = p._element
            for child in list(el):
                if _is_omath_element(child):
                    el.remove(child)
        else:
            intro = extract_text_before_omath(p)
            if tpl_doc and idx < len(tpl_doc.paragraphs):
                intro = intro or extract_text_before_omath(tpl_doc.paragraphs[idx])
            intro = intro.replace("\t", " ").strip()
            if len(intro) >= 25:
                replace_para_text_clear_math(p, intro)
            else:
                replace_para_text_clear_math(p, "")
        n += 1
    return n


def fill_all_formula_text(
    doc,
    labor: dict,
    costs: dict,
    eff: dict,
    sa: dict,
    stage_w: dict,
    *,
    k_zero: bool = False,
    template_path=None,
) -> None:
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    from fill_curator_template import apply_paragraph_updates, replace_para_text_clear_math

    updates: dict[int, str] = {}
    updates.update(volume_symbol_paragraphs())
    updates.update(cost_article_symbol_paragraphs(doc))
    updates.update(build_calc_center(labor, costs, eff, sa, stage_w, k_zero=k_zero))
    updates = {k: v for k, v in updates.items() if k not in FORMULA_REF_RIGHT}

    apply_paragraph_updates(doc, updates)

    from docx.enum.text import WD_ALIGN_PARAGRAPH as WD

    for idx, text in STAGE_LABEL_PARAS.items():
        if idx < len(doc.paragraphs):
            replace_para_text_clear_math(doc.paragraphs[idx], text)

    for idx in build_calc_center(labor, costs, eff, sa, stage_w):
        if idx in FORMULA_REF_RIGHT or idx in STAGE_LABEL_PARAS or idx in DETAIL_CALC_PARAS:
            continue
        if idx < len(doc.paragraphs) and doc.paragraphs[idx].text.strip():
            doc.paragraphs[idx].alignment = WD.CENTER
