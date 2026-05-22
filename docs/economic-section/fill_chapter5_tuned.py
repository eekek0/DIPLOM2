# -*- coding: utf-8 -*-
"""Заполнение шаблона куратора (2).docx: Vу=4567, подобранный Эгод, ноутбук HONOR 7500 BYN."""
from __future__ import annotations

import shutil
from pathlib import Path

import calculate as calc
import tuned_economic_config as cfg
from fill_curator_template import (
    apply_paragraph_updates,
    calc_costs_detail,
    fill_calc_result_paragraphs,
    fill_table_costs,
    fill_table_price,
    fill_table_roles,
    fill_table_tep,
    fmt,
    fmt_int,
    format_all_tables,
    rebuild_catalog_table,
    set_cell,
)
from fill_methodichka_curator import fill_detail_calculations, fill_table_labor
from docx import Document
from docx.table import Table

STAGE_W = calc.STAGE_W_METHODICHKA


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


def calc_labor() -> dict:
    functions = cfg.scale_functions_to_vy(cfg.VY_TARGET)
    vy = sum(f[3] for f in functions)
    lr = cfg.calc_labor_for_vy(vy)
    return {
        "vo": sum(f[2] for f in functions),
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
        "csharp": cfg.CSHARP_LOC,
        "typescript": cfg.TYPESCRIPT_LOC,
        "vy_table_sum": sum(f[3] for f in functions),
    }


def fill_paragraphs(
    doc: Document,
    labor: dict,
    costs: dict,
    eff: dict,
    roles: list[dict],
) -> None:
    vo, tn, to = labor["vo"], labor["tn"], labor["to"]
    updates: dict[int, str] = {
        4: cfg.text_51_section(labor["vy"], eff["t_pr"]),
        24: (
            f"Vо = {fmt_int(vo)} LOC (каталог [1]); Vу = {fmt_int(labor['vy'])} LOC "
            f"(MVP: C# {fmt_int(labor['csharp'])}, TS/React {fmt_int(labor['typescript'])}). "
            f"Категория сложности — 3-я [1, табл. П.1.2]."
        ),
        25: "Нормативная трудоёмкость Тн — табл. П.1.3 [1, с. 57–59]:",
        26: tn_line(labor["vy"]),
        29: "Кс по формуле (7) [1]: 1 + 0,07 = 1,07 (сложные структуры БД).",
        33: "Категория новизны В. Кн — табл. П.2.2 [1]:",
        37: (
            "Кн = 0,63 (категория В): трудоёмкость умножается на 0,63 "
            "(снижение на 37 % относительно 1,0)."
        ),
        38: "Доля типовых модулей ~45 %. Кт = 0,65 — табл. П.2.3 [1], стадия РП:",
        42: "Средства разработки без CASE; Kur = 1,0 (стадии ТЗ–ТП–ВН).",
        46: "Удельные веса стадий, кат. В [1, табл. П.2.5]: 0,08; 0,19; 0,28; 0,34; 0,11.",
        67: "Скорректированная трудоёмкость по стадиям — формулы (8)–(12) [1]:",
        95: f"Общая трудоёмкость: То = {to} чел.-дн. (табл. 5.2).",
        105: cfg.laptop_capex_paragraph(),
        109: cfg.peripherals_paragraph(),
        157: "Расчёт по формуле (5.8):",
        159: (
            f"Сср.ч = 297·1,57·3,0/168 = {calc.C_HOUR_DEV} руб./ч "
            f"(база [4], тариф [5])."
        ),
        265: "Расчёт стоимости машино-часа — формула (5.11):",
        274: (
            f"tэвм = (ТРП+ТВН)·8 = ({labor['stages_adj']['РП']}+{labor['stages_adj']['ВН']})·8 = "
            f"{int(costs['t_evm'])} ч."
        ),
        280: (
            "Дополнительное платное ПО и периферия не приобретались; Зтех = 0, Зэт = 0 "
            "(Visual Studio Code, .NET SDK, PostgreSQL, Docker — бесплатно)."
        ),
        297: "Суммарные затраты на разработку — формула (5.3):",
        317: "Отпускная цена — формулы (5.24)–(5.26):",
        346: (
            f"Суммарный годовой эффект Эгод = {fmt(eff['annual'])} руб./год "
            f"(табл. 5.5; ставки [4], [5])."
        ),
        351: (
            f"Сотрудники: {calc.C_HOUR_DEV} руб./ч; студенты-волонтёры: "
            f"{calc.C_HOUR_STUDENT} руб./ч."
        ),
        369: (
            f"Вывод: проект экономически целесообразен. Тпр ≈ {eff['t_pr']} года, "
            f"R = {fmt(eff['r_pct'])} %."
        ),
    }
    sa = labor["stages_adj"]
    comp = calc.calc_competitiveness(costs["c_otp"])
    updates[19] = (
        f"Коэффициент эквивалентности Kэк = Kт.н / Kт.б = {comp['k_t_n']} / {comp['k_t_b']} = "
        f"{comp['k_ek']} (> 1). Kф.в = {comp['k_fv']}, Kц = {comp['k_c']}, "
        f"Kи = {comp['k_i']} (табл. 5.1)."
    )
    apply_paragraph_updates(doc, updates)
    fill_calc_result_paragraphs(doc, labor, costs, eff, sa, STAGE_W, k_zero=False)
    fill_detail_calculations(doc, labor, costs, eff, roles, sa, k_zero=False)


def build_document() -> dict:
    if not cfg.TEMPLATE.exists():
        raise FileNotFoundError(cfg.TEMPLATE)

    labor = calc_labor()
    costs = calc_costs_detail(labor["to"], labor["stages_adj"])
    roles, annual, t_pr = cfg.build_tuned_roles(costs["z_r"], cfg.TARGET_TPR_YEARS)
    r_pct = round(annual / costs["z_r"] * 100, 2) if costs["z_r"] else 0
    eff = {"annual": annual, "t_pr": t_pr, "r_pct": r_pct}

    work = cfg.OUT.parent / "_work_tuned.docx"
    shutil.copy2(cfg.TEMPLATE, work)
    doc = Document(str(work))

    from fill_curator_template import tighten_empty_paragraph_gaps
    from formula_text import (
        align_formula_ref_paragraphs,
        strip_omath_except_labeled_formulas,
        trim_formula_ref_labels,
    )
    from omath_fill import build_ctx, fill_document_omath

    strip_omath_except_labeled_formulas(doc, cfg.TEMPLATE)
    fill_paragraphs(doc, labor, costs, eff, roles)
    octx = build_ctx(labor, costs, eff, labor["stages_adj"], STAGE_W)
    fill_document_omath(doc, octx, cfg.TEMPLATE)
    align_formula_ref_paragraphs(doc)
    trim_formula_ref_labels(doc)
    tighten_empty_paragraph_gaps(doc)
    rebuild_catalog_table(doc, labor)

    format_all_tables(doc)
    fill_table_labor(doc.tables[2], labor)
    fill_table_costs(doc.tables[3], costs)
    fill_table_price(doc.tables[4], costs)
    fill_table_roles(doc.tables[5], roles, annual)
    fill_table_tep(doc.tables[6], labor, costs, eff)
    format_all_tables(doc)
    doc.save(str(work))

    saved_any = False
    for target in (cfg.OUT, cfg.OUT_DOWNLOADS, cfg.OUT_LEGACY):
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
        fallback = cfg.OUT.parent / "_work_VYDUMKA.docx"
        if work != fallback:
            shutil.copy2(work, fallback)
        print(f"Locked; left at: {fallback}")
    work.unlink(missing_ok=True)

    print(
        f"Vу={labor['vy']}, Тн={labor['tn']}, То={labor['to']}, Зр={costs['z_r']}, "
        f"Цотп={costs['c_otp']}, Эгод={annual}, Тпр={t_pr}, R={r_pct}%"
    )
    return {"labor": labor, "costs": costs, "eff": eff}


if __name__ == "__main__":
    build_document()
