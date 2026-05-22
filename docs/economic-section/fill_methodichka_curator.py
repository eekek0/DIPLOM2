# -*- coding: utf-8 -*-
"""
Word: шаблон куратора + методичка [1]. Без дублей расчётов, оформление как в шаблоне.
"""
from __future__ import annotations

import shutil
from pathlib import Path

import calculate as calc
from fill_curator_template import (
    TEMPLATE,
    apply_paragraph_updates,
    build_detail_calc_paragraphs,
    fill_calc_result_paragraphs,
    tighten_empty_paragraph_gaps,
    fill_table_costs,
    fill_table_price,
    fill_table_roles,
    fill_table_tep,
    fmt,
    fmt_int,
    format_all_tables,
    rebuild_catalog_table,
    set_cell,
    text_51,
)
from docx import Document
from docx.table import Table

STAGE_W = calc.STAGE_W_METHODICHKA

OUT = Path(__file__).parent / "Глава_5_по_методичке.docx"
OUT_DOWNLOADS = Path(
    r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование - по методичке.docx"
)
OUT_K0 = Path(__file__).parent / "Глава_5_по_методичке_K0.docx"
OUT_K0_DOWNLOADS = Path(
    r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование - K=0.docx"
)


def calc_labor() -> dict:
    vo = sum(f[2] for f in calc.FUNCTIONS)
    vy_raw = sum(f[3] for f in calc.FUNCTIONS)
    vy = 14102
    scale = vy / vy_raw if vy_raw else 1.0
    lr = calc.calc_labor()
    functions = [
        (f[0], f[1], f[2], max(1, round(f[3] * scale))) for f in calc.FUNCTIONS
    ]
    return {
        "vo": vo,
        "vy": vy,
        "tn": lr.tn,
        "ks": lr.ks,
        "kn": lr.kn,
        "kt": lr.kt,
        "kur": lr.kur,
        "stages_norm": {k: int(v) for k, v in lr.stages_norm.items()},
        "stages_adj": {k: int(v) for k, v in lr.stages_adj.items()},
        "to": int(lr.to),
        "functions": functions,
        "csharp": 9035,
        "typescript": 5067,
    }


def calc_costs_detail(to: int, stages_adj: dict[str, int], k_ob: float | None = None) -> dict:
    from fill_curator_template import calc_costs_detail as _cc

    return _cc(to, stages_adj, k_ob=k_ob)


def tn_line(vy: int) -> str:
    tn = calc.lookup_tn(vy)
    for i in range(len(calc.TN_TABLE) - 1):
        va, ta = calc.TN_TABLE[i]
        vb, tb = calc.TN_TABLE[i + 1]
        if va <= vy <= vb:
            return (
                f"По табл. П.1.3: Тн = {ta} + ({fmt_int(vy)}−{fmt_int(va)})/({fmt_int(vb)}−{fmt_int(va)})·"
                f"({tb}−{ta}) = {tn} чел.-дн."
            )
    return f"Тн = {tn} чел.-дн."


def fill_table_labor(table: Table, labor: dict) -> None:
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
        put(9, ci, "1,0")
    for ci, st in enumerate(stages, start=2):
        put(10, ci, f"{STAGE_W[st]:.2f}".replace(".", ","))
    for ci, st in enumerate(stages, start=2):
        put(11, ci, str(int(sn[st])))
    put(11, 7, str(labor["tn"]))
    for ci, st in enumerate(stages, start=2):
        put(12, ci, str(sa[st]))
    put(13, 7, str(labor["to"]), bold=True)


def fill_paragraphs(
    doc: Document,
    labor: dict,
    costs: dict,
    eff: dict,
    roles: list[dict],
    *,
    k_zero: bool = False,
) -> None:
    vo, tn, to = labor["vo"], labor["tn"], labor["to"]

    updates: dict[int, str] = {
        4: text_51(),
        24: (
            f"Vо = {fmt_int(vo)} LOC, Vу = {fmt_int(labor['vy'])} LOC "
            f"(C# {fmt_int(labor['csharp'])}, TS {fmt_int(labor['typescript'])}). "
            f"Категория сложности — 3-я [1, табл. П.1.2]."
        ),
        25: "Нормативная трудоёмкость Тн — табл. П.1.3 [1, с. 57–59]:",
        26: tn_line(labor["vy"]),
        29: "Кс по формуле (7) [1]: 1 + 0,07 = 1,07 (сложные структуры БД, табл. П.2.1).",
        33: "Категория новизны В. Кн — табл. П.2.2 [1]:",
        37: (
            "Коэффициент новизны Кн = 0,63 (категория В, табл. П.2.2 [1]) — трудоёмкость "
            "умножается на 0,63 (эквивалент снижения на 37 % относительно базы 1,0)."
        ),
        38: "Доля стандартных модулей ~45 % (40–60 %). Кт = 0,65 — табл. П.2.3 [1], стадия РП:",
        42: "Средства разработки без CASE; Kur = 1,0 (стадии ТЗ–ТП–ВН).",
        46: "Удельные веса стадий — табл. П.2.5 [1], кат. В: 0,08; 0,19; 0,28; 0,34; 0,11.",
        67: "Скорректированная трудоёмкость по стадиям — формулы (8)–(12) [1]:",
        95: f"Общая трудоёмкость: То = {to} чел.-дн. (табл. 5.2).",
        105: (
            "Вариант расчёта без учёта стоимости ПЭВМ: Kоб = 0 руб. "
            "(оборудование заказчика, капитальные вложения в ПЭВМ не включаются)."
            if k_zero
            else f"Kоб = {fmt_int(int(calc.K_LAPTOP_BYN))} BYN [2]. ТЗР 6 %."
        ),
        157: "Расчёт по формуле (5.8):",
        159: (
            f"Сср.ч = 297·1,57·3,0/168 = {calc.C_HOUR_DEV} руб./ч "
            f"(база [4], тариф [5], коэфф. ИТ 3,0)."
        ),
        265: "Расчёт стоимости машино-часа — формула (5.11):",
        274: (
            f"tэвм = (ТРП+ТВН)·8 = ({labor['stages_adj']['РП']}+{labor['stages_adj']['ВН']})·8 = "
            f"{int(costs['t_evm'])} ч."
        ),
        280: "Зтех = 0, Зэт = 0 (VS Code, .NET SDK, PostgreSQL, Docker).",
        297: "Суммарные затраты на разработку — формула (5.3):",
        317: "Отпускная цена — формулы (5.24)–(5.26):",
        346: (
            f"Эгод = {fmt(eff['annual'])} руб./год "
            f"(руководитель, администратор, деканат — {calc.C_HOUR_DEV} руб./ч; "
            f"волонтёры-студенты ({calc.ACTIVE_VOLUNTEERS} мест) — {calc.C_HOUR_STUDENT} руб./ч)."
        ),
        351: (
            f"Примечание: для сотрудников Сср.ч = {calc.C_HOUR_DEV} руб./ч ([4], [5], коэфф. 3,0); "
            f"для студентов — {calc.C_HOUR_STUDENT} руб./ч (базовая ставка 1 разряда / 168 ч)."
        ),
        369: (
            f"Вывод (Kоб = 0): разработка целесообразна при Тпр ≈ {eff['t_pr']} года, "
            f"R = {fmt(eff['r_pct'])} %."
            if k_zero
            else (
                f"Вывод: разработка экономически целесообразна при Тпр ≈ {eff['t_pr']} года, "
                f"R = {fmt(eff['r_pct'])} %."
            )
        ),
    }

    sa = labor["stages_adj"]
    apply_paragraph_updates(doc, updates)
    fill_calc_result_paragraphs(
        doc, labor, costs, eff, sa, STAGE_W, k_zero=k_zero
    )
    fill_detail_calculations(
        doc, labor, costs, eff, roles, sa, k_zero=k_zero
    )


def fill_detail_calculations(
    doc: Document,
    labor: dict,
    costs: dict,
    eff: dict,
    roles: list[dict],
    sa: dict[str, int],
    *,
    k_zero: bool = False,
) -> None:
    """Развёрнутые текстовые расчёты (после подписей формул 5.x)."""
    detail = build_detail_calc_paragraphs(labor, costs, eff, roles, sa)
    apply_paragraph_updates(doc, detail)
    from docx.enum.text import WD_ALIGN_PARAGRAPH as WD

    for idx in detail:
        if idx < len(doc.paragraphs) and doc.paragraphs[idx].text.strip():
            doc.paragraphs[idx].alignment = WD.CENTER


def build_document(
    *,
    k_ob: float | None = None,
    k_zero: bool = False,
    out_paths: tuple[Path, ...],
) -> dict:
    if not TEMPLATE.exists():
        raise FileNotFoundError(f"Шаблон не найден: {TEMPLATE}")

    labor = calc_labor()
    costs = calc_costs_detail(labor["to"], labor["stages_adj"], k_ob=k_ob)

    roles = calc.build_annual_effect_roles()
    annual = round(sum(r["saving"] for r in roles), 2)
    t_pr = round(costs["z_r"] / annual, 2) if annual else 0
    r_pct = round(annual / costs["z_r"] * 100, 2) if costs["z_r"] else 0
    eff = {"annual": annual, "t_pr": t_pr, "r_pct": r_pct}

    work = OUT.parent / "_work_methodichka.docx"
    shutil.copy2(TEMPLATE, work)
    doc = Document(str(work))

    from formula_text import (
        align_formula_ref_paragraphs,
        strip_omath_except_labeled_formulas,
        trim_formula_ref_labels,
    )
    from omath_fill import build_ctx, fill_document_omath

    strip_omath_except_labeled_formulas(doc, TEMPLATE)
    fill_paragraphs(doc, labor, costs, eff, roles, k_zero=k_zero)
    octx = build_ctx(labor, costs, eff, labor["stages_adj"], STAGE_W)
    fill_document_omath(doc, octx, TEMPLATE)
    align_formula_ref_paragraphs(doc)
    trim_formula_ref_labels(doc)
    tighten_empty_paragraph_gaps(doc)
    rebuild_catalog_table(doc, labor)
    format_all_tables(doc)
    fill_table_labor(doc.tables[2], labor)
    fill_table_costs(doc.tables[3], costs)
    fill_table_price(doc.tables[4], costs)
    fill_table_roles(doc.tables[5], roles, annual)
    fill_table_tep(doc.tables[6], labor, costs, eff, k_ob=k_ob)
    format_all_tables(doc)
    doc.save(str(work))
    saved_any = False
    for target in out_paths:
        try:
            shutil.copy2(work, target)
            print(f"Saved: {target}")
            saved_any = True
        except PermissionError:
            alt = target.parent / (target.stem + "_new.docx")
            try:
                shutil.copy2(work, alt)
                print(f"Locked, saved: {alt}")
                saved_any = True
            except PermissionError:
                print(f"Locked, skip: {target}")
    if not saved_any:
        fallback = OUT.parent / "_work_methodichka.docx"
        if work != fallback:
            shutil.copy2(work, fallback)
        print(f"All targets locked; result left at: {fallback}")
    work.unlink(missing_ok=True)

    lr = labor
    k_note = "Kоб=0" if k_zero else f"Kоб={calc.K_TOTAL}"
    print(
        f"[{k_note}] Vу={lr['vy']}, Тн={lr['tn']}, То={lr['to']}, Зр={costs['z_r']}, "
        f"Цотп={costs['c_otp']}, Эгод={annual}, Тпр={t_pr}, R={r_pct}%"
    )
    return {
        "labor": labor,
        "costs": costs,
        "eff": eff,
        "t_pr": t_pr,
        "r_pct": r_pct,
    }


def main() -> None:
    build_document(k_ob=None, k_zero=False, out_paths=(OUT, OUT_DOWNLOADS))


def main_k0() -> None:
    build_document(k_ob=0.0, k_zero=True, out_paths=(OUT_K0, OUT_K0_DOWNLOADS))


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] in ("k0", "--k0"):
        main_k0()
    else:
        main()
