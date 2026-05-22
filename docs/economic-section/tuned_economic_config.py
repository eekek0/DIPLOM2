# -*- coding: utf-8 -*-
"""Параметры варианта «нормальная окупаемость» (отдельный Word-файл)."""
from __future__ import annotations

from pathlib import Path

import calculate as calc

# Объём MVP: сумма уточнённого столбца табл. 5.1 = VY_TARGET
VY_TARGET = 4567
ACTUAL_LOC = 14102
CSHARP_LOC = round(VY_TARGET * 9035 / ACTUAL_LOC)
TYPESCRIPT_LOC = VY_TARGET - CSHARP_LOC


def scale_functions_to_vy(target_vy: int = VY_TARGET) -> list[tuple[str, str, int, int]]:
    """Распределить target_vy по каталогу; итог столбца 4 табл. 5.1 = target_vy."""
    rows = [(f[0], f[1], f[2], f[3]) for f in calc.FUNCTIONS]
    weights = [r[3] for r in rows]
    wsum = sum(weights)
    if wsum <= 0:
        return rows

    raw = [target_vy * w / wsum for w in weights]
    ints = [int(x) for x in raw]
    diff = target_vy - sum(ints)
    frac = sorted(
        ((raw[i] - ints[i], i) for i in range(len(ints))),
        key=lambda x: x[0],
        reverse=True,
    )
    for k in range(diff):
        ints[frac[k][1]] += 1
    return [(rows[i][0], rows[i][1], rows[i][2], ints[i]) for i in range(len(rows))]

# Целевой срок окупаемости (подбор часов в табл. 5.5)
TARGET_TPR_YEARS = 1.15

# Роли: ч/день, мест, ставка — обоснование в §5.1 (усиленный эффект vs Telegram/Excel)
TUNED_ROLE_SPECS = [
    ("руководителя волонтёрского направления", 5.0, 1, calc.C_HOUR_DEV),
    ("администратора", 3.5, 1, calc.C_HOUR_DEV),
    ("специалиста деканата", 2.0, 1, calc.C_HOUR_DEV),
    ("волонтёра (студента)", 0.6, calc.ACTIVE_VOLUNTEERS, calc.C_HOUR_STUDENT),
]

TEMPLATE = Path(
    r"c:\Users\eekek\Downloads\Глава 5 Экономическое обоснование дипломной работы "
    r"(файл для расчета) (2).docx"
)
OUT = Path(__file__).parent / "5 раздел.docx"
OUT_DOWNLOADS = Path(r"c:\Users\eekek\Downloads\5 раздел.docx")
OUT_LEGACY = Path(__file__).parent / "Глава_5_расчет.docx"


def calc_labor_for_vy(vy: int = VY_TARGET) -> calc.LaborResult:
    tn = calc.lookup_tn(vy)
    ks, kn, kt, kur = 1.07, 0.63, 0.65, 1.0
    w = calc.STAGE_W_METHODICHKA
    stages_norm = {k: round(tn * v, 0) for k, v in w.items()}
    stages_adj: dict[str, int] = {}
    for stage, kw in w.items():
        t = tn * kw * ks * kn
        if stage == "РП":
            t *= kt
        else:
            t *= kur
        stages_adj[stage] = round(t)
    to = sum(stages_adj.values())
    return calc.LaborResult(
        sum(f[2] for f in calc.FUNCTIONS),
        vy,
        tn,
        ks,
        kn,
        kt,
        kur,
        stages_norm,
        stages_adj,
        to,
    )


def build_tuned_roles(z_r: float, target_tpr: float = TARGET_TPR_YEARS) -> list[dict]:
    rows = []
    for role, h_day, places, hourly in TUNED_ROLE_SPECS:
        h_year_exact = h_day * calc.WORK_DAYS_YEAR * places
        rows.append(
            {
                "role": role,
                "h_per_day": h_day,
                "places": places,
                "h_year": round(h_year_exact, 0),
                "hourly": hourly,
                "saving": round(h_year_exact * hourly, 2),
            }
        )
    total = round(sum(r["saving"] for r in rows), 2)
    actual_tpr = round(z_r / total, 2) if total else 0
    return rows, total, actual_tpr


def laptop_capex_paragraph() -> str:
    return (
        f"При разработке использовался персональный компьютер — {calc.K_LAPTOP_MODEL}: "
        f"стоимость при покупке {int(calc.K_LAPTOP_PRICE_BYN)} BYN, расширенная гарантия "
        f"{int(calc.K_LAPTOP_WARRANTY_BYN)} BYN, всего Kоб = {int(calc.K_LAPTOP_BYN)} BYN [2]. "
        f"Транспортно-заготовительные расходы (ТЗР) — {int(calc.K_TZR * 100)} %."
    )


def peripherals_paragraph() -> str:
    return (
        "Периферийные устройства, специализированное дополнительное оборудование и платное "
        "программное обеспечение для разработки не приобретались (Kпр = 0, Kна = 0, Kл = 0)."
    )


def text_51_section(vy: int, tpr: float) -> str:
    return (
        "Внедрение веб-приложения «Волонтёрский портал университета» в ГГТУ обеспечивает "
        "экономический эффект за счёт автоматизации учёта волонтёрской деятельности "
        f"({calc.ACTIVE_VOLUNTEERS} активных волонтёров-студентов), сокращения трудозатрат "
        "руководителя направления, администратора и деканата, а также времени самих волонтёров.\n"
        f"Объём разрабатываемого MVP — Vу = {vy} LOC (3-я категория сложности [1, табл. П.1.2]). "
        "Базовый процесс — Telegram и Excel; проектный — единый веб-портал.\n"
        "Источники годового эффекта: руководитель волонтёрского направления (до 5 ч/день), "
        "администратор (до 3,5 ч/день), подготовка отчётов деканата (до 2 ч/день), "
        f"волонтёры-студенты (до 0,6 ч/день на человека, {calc.ACTIVE_VOLUNTEERS} мест).\n"
        "Повышение качества данных (PostgreSQL, роли, аудит, MinIO) и масштабируемость "
        f"(Docker, ASP.NET Core, React). По табл. 5.5 Тпр ≈ {tpr} года."
    )
