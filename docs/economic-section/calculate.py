"""
Расчёт показателей организационно-экономического раздела
волонтёрского портала ГГТУ (методичка ГГТУ 2012, постановление № 91).
"""
from __future__ import annotations

import json
import math
from dataclasses import dataclass, asdict
from pathlib import Path

OUT_DIR = Path(__file__).parent

# --- Приложение А: каталог функций (колонка Java / web-портал) ---
# Vo — по каталогу (Java/web); Vy — экспертное уточнение по фактической реализации
FUNCTIONS = [
    ("101", "Организация ввода информации (регистрация, авторизация)", 130, 110),
    ("102", "Контроль и предварительная обработка входных данных", 490, 310),
    ("104", "Обработка входных данных и формирование таблиц", 1040, 260),
    ("107", "Организация ввода-вывода в интерактивном режиме", 280, 95),
    ("109", "Управление вводом-выводом (API, файлы)", 1970, 580),
    ("201", "Генерация структуры базы данных", 3500, 380),
    ("202", "Формирование базы данных", 1980, 210),
    ("203", "Обработка наборов и записей БД", 2370, 880),
    ("206", "Манипулирование данными", 7860, 680),
    ("207", "Организация поиска в БД", 4720, 290),
    ("209", "Загрузка базы данных (seed, миграции)", 2360, 220),
    ("301", "Формирование последовательного файла (отчёты)", 590, 210),
    ("303", "Обработка файлов (MinIO, медиа)", 1050, 200),
    ("305", "Формирование файлов (Excel/PDF)", 2130, 480),
    ("501", "Монитор ПО (аудит, уведомления)", 1230, 350),
    ("502", "Монитор системы (роли, политики)", 5760, 550),
    ("506", "Обработка ошибочных ситуаций", 1540, 320),
    ("507", "Интерфейс между компонентами", 1680, 520),
    ("601", "Тестовые испытания", 3780, 380),
    ("703", "Расчёт показателей (аналитика)", 420, 160),
    ("705", "Формирование и вывод документов", 3150, 420),
    ("801", "Поиск контента портала", 55, 45),
    ("806", "Сбор статистики посетителей", 95, 85),
    ("809", "Система управления контентом (новости)", 970, 480),
    ("810", "Формирование БД портала", 1480, 360),
    ("811", "Администрирование и обновление", 90, 75),
]

# Нормативная трудоёмкость Тн (табл. П.1.3), 3-я категория — полная таблица [1]
from tn_table_generated import TN_TABLE_FULL as TN_TABLE

TN_TABLE_MAX_VY = 50_000
# Удельные веса стадий, категория новизны В, без CASE (табл. П.2.5)
STAGE_W_METHODICHKA = {"ТЗ": 0.08, "ЭП": 0.19, "ТП": 0.28, "РП": 0.34, "ВН": 0.11}

# Капитальные вложения: HONOR MagicBook Art 14 — 7000 BYN + гарантия 500 BYN, ТЗР 6 %
K_LAPTOP_MODEL = "ноутбук HONOR MagicBook Art 14"
K_LAPTOP_PRICE_BYN = 7000.0
K_LAPTOP_WARRANTY_BYN = 500.0
K_LAPTOP_BYN = K_LAPTOP_PRICE_BYN + K_LAPTOP_WARRANTY_BYN  # 7500
K_TZR = 0.06
K_TOTAL = round(K_LAPTOP_BYN * (1 + K_TZR), 2)  # 7950

# Тарифы 2026 (Дубров): база 297 руб., 8-й разряд, ИТ-коэфф. 3,0
T_ST_2026 = 297.0
K_TARIFF_2026 = 1.57 * 3.0
FUND_HOURS_MONTH = 168.0
C_HOUR_DEV = round(T_ST_2026 * K_TARIFF_2026 / FUND_HOURS_MONTH, 2)  # ~8,33
# Ставка для оценки времени студентов-волонтёров (базовая, без ИТ-коэфф. 3,0)
C_HOUR_STUDENT = round(T_ST_2026 / FUND_HOURS_MONTH, 2)  # ~1,77
WORK_DAYS_YEAR = 250
ACTIVE_VOLUNTEERS = 15  # 10–20 активных волонтёров (середина диапазона)


def lookup_tn(vy: int) -> int:
    """Табл. П.1.3; при Vу > 50 000 LOC — формула из примечания к таблице."""
    if vy > TN_TABLE_MAX_VY:
        return round(0.092 * vy * 0.91)
    if vy <= TN_TABLE[0][0]:
        return TN_TABLE[0][1]
    for i in range(len(TN_TABLE) - 1):
        v0, t0 = TN_TABLE[i]
        v1, t1 = TN_TABLE[i + 1]
        if v0 <= vy <= v1:
            return round(t0 + (vy - v0) / (v1 - v0) * (t1 - t0))
    return TN_TABLE[-1][1]


@dataclass
class LaborResult:
    vo: int
    vy: int
    tn: int
    ks: float
    kn: float
    kt: float
    kur: float
    stages_norm: dict[str, float]
    stages_adj: dict[str, float]
    to: float


def calc_labor() -> LaborResult:
    vo = sum(v[2] for v in FUNCTIONS)
    vy_raw = sum(v[3] for v in FUNCTIONS)
    vy = 14102  # фактический объём реализации (C# + TypeScript)
    tn = lookup_tn(vy)
    ks = 1.07  # формула (7): 1 + 0,07 = 1,07 [1, табл. П.2.1, сложные структуры БД]
    kn = 0.63
    kt = 0.65
    kur = 1.0
    w = STAGE_W_METHODICHKA
    stages_norm = {k: round(tn * v, 0) for k, v in w.items()}
    stages_adj = {}
    for stage, kw in w.items():
        t = tn * kw * ks * kn
        if stage == "РП":
            t *= kt
        else:
            t *= kur
        stages_adj[stage] = round(t)
    to = sum(stages_adj.values())
    return LaborResult(vo, vy, tn, ks, kn, kt, kur, stages_norm, stages_adj, to)


@dataclass
class CostResult:
    z_posn: float
    z_dop: float
    otch: float
    z_tr: float
    s_ch: float
    t_evm: float
    z_ep: float
    z_mv: float
    z_et: float
    z_tech: float
    z_mat: float
    z_obsh: float
    z_nepr: float
    z_r: float


def calc_costs(
    to: float, stages_adj: dict[str, int], k_ob: float | None = None
) -> CostResult:
    c_ch = C_HOUR_DEV
    k_uv = 1.8
    hours = to * 8
    z_posn = round(c_ch * hours * k_uv, 2)
    z_dop = round(z_posn * 0.15, 2)
    otch = round((z_posn + z_dop) * 0.346, 2)
    z_tr = round(z_posn + z_dop + otch, 2)

    t_rp, t_vn = stages_adj["РП"], stages_adj["ВН"]
    t_evm = (t_rp + t_vn) * 8
    t_s5 = T_ST_2026 * 1.57 * 3.0
    z_posn_ob = 12 * t_s5
    z_dop_ob = z_posn_ob * 0.15
    otch_ob = (z_posn_ob + z_dop_ob) * 0.346
    z_pobsl = round(z_posn_ob + z_dop_ob + otch_ob, 2)
    z_ar = round(16 * 12 * 10, 2)
    z_pr = K_TOTAL if k_ob is None else k_ob
    k_dop = 0.12
    bal = round(z_pr * (1 + k_dop), 2)
    z_am = round(bal * 0.2, 2)
    f_evm = 1713.6
    t_el_kwh = 0.4759  # тариф э/э, руб./кВт·ч [7]
    z_ep = round(0.065 * t_el_kwh * 0.8 * f_evm, 2)
    z_vm = round(bal * 0.01, 2)
    z_tr_rep = round(bal * 0.08, 2)
    z_pr_other = round(bal * 0.05, 2)
    s_ch = round(
        (z_pobsl + z_ar + z_am + z_ep + z_vm + z_tr_rep + z_pr_other) / f_evm, 2
    )
    z_mv = round(s_ch * t_evm, 2)

    z_et = 0.0
    z_tech = 0.0
    z_mat = 90.0
    z_obsh = round(z_posn_ob * 0.05, 2)
    z_nepr = round(z_posn_ob * 0.03, 2)
    z_r = round(z_tr + z_mv + z_et + z_tech + z_mat + z_obsh + z_nepr, 2)
    return CostResult(
        z_posn, z_dop, otch, z_tr, round(s_ch, 2), t_evm, z_ep, z_mv,
        z_et, z_tech, z_mat, z_obsh, z_nepr, z_r,
    )


@dataclass
class PriceResult:
    profit: float
    c_opt: float
    nds: float
    c_otp_nds: float
    c_rozn: float


def calc_price(z_r: float) -> PriceResult:
    ur = 0.30
    profit = round(z_r * ur, 2)
    c_opt = round(z_r + profit, 2)
    nds = round(c_opt * 0.20, 2)
    c_otp_nds = round(c_opt + nds, 2)
    c_rozn = round(c_otp_nds * 1.1, 2)
    return PriceResult(profit, c_opt, nds, c_otp_nds, c_rozn)


def calc_competitiveness(c_otp_nds: float, z_base_year: float | None = None) -> dict:
    # Технические параметры: β, Rб, Rн, Rэ
    params = [
        ("Время отклика UI, с", 0.15, 4, 2, 2),
        ("Ролевая модель доступа, балл", 0.20, 2, 5, 5),
        ("Формирование отчётов, балл", 0.20, 2, 5, 5),
        ("Медиаархив мероприятий", 0.15, 1, 4, 5),
        ("Поиск волонтёров", 0.15, 2, 4, 5),
        ("Адаптивность интерфейса", 0.15, 3, 5, 5),
    ]
    sum_b = sum_h = 0.0
    rows = []
    for name, beta, rb, rn, re in params:
        rb_e = rb / re
        rn_e = rn / re
        sum_b += beta * rb_e
        sum_h += beta * rn_e
        rows.append({"name": name, "beta": beta, "rb": rb, "rn": rn, "re": re, "rb_e": rb_e, "rn_e": rn_e})
    k_t_b = sum_b
    k_t_n = sum_h
    k_ek = round(k_t_n / k_t_b, 2)
    func_rows = [
        ("Функциональные возможности", 3, 5),
        ("Удобство интерфейса", 3, 5),
        ("Быстродействие", 3, 4),
        ("Безопасность данных", 2, 5),
        ("Отчётность и аналитика", 2, 5),
        ("Учёт мероприятий", 3, 5),
    ]
    b_sum = sum(r[1] for r in func_rows)
    n_sum = sum(r[2] for r in func_rows)
    k_fv = round(n_sum / b_sum, 2)
    k_n = 1.0
    z_base = z_base_year if z_base_year is not None else 33000.0
    k_c = round(c_otp_nds / z_base, 2) if z_base else 1.0
    k_i = round(k_ek * k_fv * k_n / k_c, 2)
    return {
        "params": rows,
        "k_t_b": round(k_t_b, 3),
        "k_t_n": round(k_t_n, 3),
        "k_ek": k_ek,
        "func_rows": func_rows,
        "k_fv": k_fv,
        "k_n": k_n,
        "k_c": k_c,
        "k_i": k_i,
        "z_base_year": z_base_year,
    }


def calc_impl() -> dict:
    # Обучение пользователей при внедрении (раб. дни)
    daily_leader = 214.28
    days = {
        "Руководитель волонтёров": (2, daily_leader),
        "Администратор": (2, 200.0),
        "Специалист деканата": (1, 190.48),
    }
    w_d, w_c = 0.4, 0.35
    total = 0.0
    items = []
    for role, (d, sal) in days.items():
        z = d * sal * (1 + w_d) * (1 + w_c)
        items.append({"role": role, "days": d, "cost": round(z, 2)})
        total += z
    deploy_hours = 6
    admin_rate = 25.0
    deploy = round(deploy_hours * admin_rate * (1 + w_d) * (1 + w_c), 2)
    return {"items": items, "deploy": deploy, "total": round(total + deploy, 2)}


def calc_operation() -> dict:
    w_d, w_c = 0.4, 0.35
    d_g = 249
    n_e = 8
    f_ef = d_g * n_e

    def payroll(days_mts: float, sal_mts: float, days_prog: float, sal_prog: float) -> float:
        base = days_mts * sal_mts + days_prog * sal_prog
        return round(base * (1 + w_d) * (1 + w_c), 2)

    base = {
        "mts_days": 52,
        "mts_sal": 214.28,
        "prog_days": 38,
        "prog_sal": 166.66,
        "c_b": K_TOTAL,
        "t_mts": 52 * 8,
        "t_prog": 38 * 8,
    }
    new = {
        "mts_days": 18,
        "mts_sal": 214.28,
        "prog_days": 10,
        "prog_sal": 166.66,
        "c_b": K_TOTAL,
        "t_mts": 18 * 8,
        "t_prog": 10 * 8,
    }
    aj = 0.2
    t_el = 0.3
    k_mz = 0.01
    c_rem = 0.05

    def year_cost(p: dict) -> dict:
        z_zp = payroll(p["mts_days"], p["mts_sal"], p["prog_days"], p["prog_sal"])
        t_total = p["t_mts"] + p["t_prog"]
        c_a = round(p["c_b"] * aj * t_total / f_ef, 2)
        n_kw = 0.5
        z_e = round(n_kw * t_total * t_el, 2)
        z_rem = round(p["c_b"] * c_rem * t_total / f_ef, 2)
        z_m = round(p["c_b"] * k_mz, 2)
        z_n = round((z_zp + c_a + z_e + z_rem + z_m) * 0.20, 2)
        total = round(z_zp + c_a + z_e + z_rem + z_m + z_n, 2)
        return {"z_zp": z_zp, "c_a": c_a, "z_e": z_e, "z_rem": z_rem, "z_m": z_m, "z_n": z_n, "total": total}

    cb = year_cost(base)
    cn = year_cost(new)
    return {"base": cb, "new": cn, "delta": round(cb["total"] - cn["total"], 2)}


def build_annual_effect_roles() -> list[dict]:
    """
    Таблица 5.5: фактические роли портала (без «куратора» из примера Дуброва).
    Часы согласованы с §5.1; для студентов — 15 рабочих мест (активные волонтёры).
    """
    specs = [
        ("руководителя волонтёрского направления", 2.0, 1, C_HOUR_DEV),
        ("администратора", 1.0, 1, C_HOUR_DEV),
        ("специалиста деканата", 0.5, 1, C_HOUR_DEV),
        ("волонтёра (студента)", 0.25, ACTIVE_VOLUNTEERS, C_HOUR_STUDENT),
    ]
    rows = []
    for role, h_day, places, hourly in specs:
        h_year_exact = h_day * WORK_DAYS_YEAR * places
        h_year = round(h_year_exact, 0)
        saving = round(h_year_exact * hourly, 2)
        rows.append(
            {
                "role": role,
                "h_per_day": h_day,
                "places": places,
                "h_year": h_year,
                "hourly": hourly,
                "saving": saving,
            }
        )
    return rows


def calc_role_annual_effect() -> dict:
    rows = build_annual_effect_roles()
    return {"rows": rows, "total": round(sum(r["saving"] for r in rows), 2)}


def calc_partial_effects() -> dict:
    # Операции в год
    a_year = 120  # мероприятия + отчёты
    t_op_base, t_op_new = 6.0, 3.5  # мин на типовую операцию
    hourly = 20.2
    c_op_base = hourly / (60 / t_op_base)
    c_op_new = hourly / (60 / t_op_new)
    c_print_base, c_print_new = 2.5, 0.5
    power = 0.7  # условные затраты энергии на операцию, руб. (не Кс!)
    c_unit_base = c_print_base + c_op_base + power
    c_unit_new = c_print_new + c_op_new + power
    k_r = K_TOTAL
    e_n = 0.15
    z_isp_base = c_unit_base + e_n * (k_r / a_year) if a_year else c_unit_base
    z_isp_new = c_unit_new + e_n * (k_r / a_year)
    e_isp = round((z_isp_base - z_isp_new) * a_year, 2)
    delta_labor = round((t_op_base - t_op_new) / 60 * hourly * a_year, 2)
    delta_mat = round((c_print_base - c_print_new) * a_year, 2)
    return {
        "a_year": a_year,
        "c_unit_base": round(c_unit_base, 2),
        "c_unit_new": round(c_unit_new, 2),
        "e_isp": e_isp,
        "delta_labor": delta_labor,
        "delta_mat": delta_mat,
    }


def calc_efficiency(z_r: float, c_rozn: float, z_impl: float, op: dict, delta_zek: float, partial: dict) -> dict:
    z_base_year = op["base"]["total"]
    z_new_year = op["new"]["total"]
    # Для внутреннего внедрения в вузе инвестиции — по себестоимости разработки + внедрение
    z_invest = round(z_r + z_impl, 2)
    # Статический эффект (формула 64): базовый процесс минус затраты нового (цена + эксплуатация 1-й год)
    e_static = round(z_base_year - (c_rozn + z_new_year), 2)
    r_pct = round(delta_zek / z_invest * 100, 2) if z_invest else 0
    t_pr = round(z_invest / delta_zek, 2) if delta_zek else 0
    e_n = 0.3
    pz_base = round(z_base_year, 2)
    pz_new = round(z_new_year + e_n * z_invest, 2)
    gee = round(pz_base - pz_new, 2)

    r_disc = 0.20
    years = 3
    flows = []
    cum = 0.0
    for t in range(years + 1):
        if t == 0:
            outflow = z_invest
            inflow = 0.0
        else:
            outflow = z_new_year
            inflow = delta_zek
        net = inflow - outflow
        k_disc = 1 / (1 + r_disc) ** t
        pv = net * k_disc
        cum += pv
        flows.append(
            {
                "year": t,
                "outflow": outflow,
                "inflow": inflow,
                "net": round(net, 2),
                "k_disc": round(k_disc, 4),
                "pv": round(pv, 2),
                "cum": round(cum, 2),
            }
        )
    chdd = round(cum, 2)
    pv_in = sum(f["outflow"] * f["k_disc"] for f in flows)
    pv_out = sum(f["inflow"] * f["k_disc"] for f in flows)
    ir = round(pv_out / pv_in, 2) if pv_in else 0
    t_din = years
    for i, f in enumerate(flows):
        if f["cum"] >= 0 and i > 0:
            prev = flows[i - 1]["cum"]
            denom = f["pv"] if f["pv"] else 1
            t_din = round((i - 1) + abs(prev) / denom, 2)
            break
    return {
        "z_base_year": z_base_year,
        "z_new_year": z_new_year,
        "z_invest": z_invest,
        "delta_zek": delta_zek,
        "e_static": e_static,
        "r_pct": r_pct,
        "t_pr": t_pr,
        "pz_base": pz_base,
        "pz_new": pz_new,
        "gee": gee,
        "flows": flows,
        "chdd": chdd,
        "ir": ir,
        "t_din": t_din,
        "partial": partial,
    }


def main() -> None:
    labor = calc_labor()
    costs = calc_costs(labor.to, labor.stages_adj)
    price = calc_price(costs.z_r)
    impl = calc_impl()
    op = calc_operation()
    comp = calc_competitiveness(price.c_otp_nds, z_base_year=op["base"]["total"])
    comp["k_c"] = round(price.c_otp_nds / comp["z_base_year"], 2)
    comp["k_i"] = round(comp["k_ek"] * comp["k_fv"] * comp["k_n"] / comp["k_c"], 2)
    partial = calc_partial_effects()
    role_effect = calc_role_annual_effect()
    eff = calc_efficiency(costs.z_r, price.c_rozn, impl["total"], op, op["delta"], partial)
    eff["role_effect"] = role_effect
    eff["t_pr_roles"] = round(costs.z_r / role_effect["total"], 2) if role_effect["total"] else 0
    eff["r_pct_roles"] = round(role_effect["total"] / costs.z_r * 100, 2) if costs.z_r else 0

    vy_raw = sum(f[3] for f in FUNCTIONS)
    vy_target = labor.vy
    scale = vy_target / vy_raw if vy_raw else 1.0
    data = {
        "capex": {
            "laptop_byn": K_LAPTOP_BYN,
            "tzr_pct": K_TZR * 100,
            "k_total": K_TOTAL,
        },
        "tariff": {
            "t_st": T_ST_2026,
            "k_tariff": K_TARIFF_2026,
            "c_hour": C_HOUR_DEV,
        },
        "functions": [
            {
                "code": f[0],
                "name": f[1],
                "vo": f[2],
                "vy": max(1, round(f[3] * scale)),
            }
            for f in FUNCTIONS
        ],
        "labor": asdict(labor),
        "costs": asdict(costs),
        "price": asdict(price),
        "competitiveness": comp,
        "implementation": impl,
        "operation": op,
        "efficiency": eff,
        "actual_loc": {"csharp": 9035, "typescript": 5067, "total": 14102},
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "results.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in data.items() if k != "functions"}, ensure_ascii=False, indent=2, default=str))


if __name__ == "__main__":
    main()
