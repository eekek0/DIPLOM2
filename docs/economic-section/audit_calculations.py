# -*- coding: utf-8 -*-
"""Проверка формул экономического раздела на арифметику и согласованность."""
from __future__ import annotations

import calculate as c
from fill_curator_template import calc_costs_detail

issues: list[str] = []
warnings: list[str] = []


def check(name: str, expected, actual, tol: float = 0.02) -> None:
    if abs(float(expected) - float(actual)) > tol:
        issues.append(f"{name}: ожидалось {expected}, в коде {actual}")


# --- Кс ---
check("Кс = 1+0.07", 1.07, 1 + 0.07)
labor = c.calc_labor()
check("Ks в calc_labor", 1.07, labor.ks)

# --- Тариф ---
check("K_TOTAL", 7950, round(7500 * 1.06, 2))
check("C_HOUR_DEV", round(297 * 1.57 * 3 / 168, 2), c.C_HOUR_DEV)
check("C_HOUR_STUDENT", round(297 / 168, 2), c.C_HOUR_STUDENT)

# --- Стадии (веса методички) ---
w = c.STAGE_W_METHODICHKA
check("сумма весов стадий", 1.0, sum(w.values()))
tn = labor.tn
for stage, kw in w.items():
    t = tn * kw * labor.ks * labor.kn
    if stage == "РП":
        t *= labor.kt
    else:
        t *= labor.kur
    check(f"стадия {stage}", labor.stages_adj[stage], round(t))

# --- Затраты: calculate vs fill_curator ---
costs_py = c.calc_costs(labor.to, labor.stages_adj)
costs_doc = calc_costs_detail(labor.to, labor.stages_adj)
for key in ("z_tr", "z_mv", "z_r", "s_ch", "t_evm"):
    check(f"costs.{key}", getattr(costs_py, key), costs_doc[key])

# --- Цена ---
price = c.calc_price(costs_py.z_r)
check("profit 30%", round(costs_py.z_r * 0.3, 2), price.profit)
check("НДС 20%", round(price.c_opt * 0.2, 2), price.nds)
check("Цотп", round(price.c_opt + price.nds, 2), price.c_otp_nds)

# --- Роли: годовая экономия ---
roles = c.build_annual_effect_roles()
manual = 0.0
for r in roles:
    h_y = r["h_per_day"] * c.WORK_DAYS_YEAR * r["places"]
    sav = round(h_y * r["hourly"], 2)  # без округления h_year
    if abs(sav - r["saving"]) > 0.02:
        issues.append(
            f"роль {r['role']}: saving {r['saving']} != {h_y}·{r['hourly']} = {sav}"
        )
    manual += r["saving"]
check("Эгод итого", round(manual, 2), round(sum(r["saving"] for r in roles), 2))

# --- z_ep: формула как у Дуброва (5.14) ---
z_ep_expected = round(0.065 * 0.4759 * 0.8 * 1713.6, 2)
check("z_ep (э/э)", z_ep_expected, costs_py.z_ep)

# --- Кт vs текст «37 %» ---
# Kn=0.63 даёт снижение на 37%; Kt=0.65 — отдельный коэфф. стандартных модулей (только РП)
if abs(labor.kn - 0.63) < 0.001:
    warnings.append(
        "Текст «снижение на 37 %» относится к Кн=0,63 (новизна В), не к отдельному вычитанию 37 % из Тн"
    )

# --- Конкурентоспособность: z_base_year ---
op = c.calc_operation()
comp = c.calc_competitiveness(100000, z_base_year=op["base"]["total"])
if comp["z_base_year"] != op["base"]["total"]:
    issues.append("z_base_year не совпадает с эксплуатацией base")

# --- Веса куратора vs методички ---
from fill_curator_template import STAGE_W as STAGE_CURATOR

if STAGE_CURATOR != c.STAGE_W_METHODICHKA:
    warnings.append(
        f"fill_curator STAGE_W={STAGE_CURATOR} != методичка {c.STAGE_W_METHODICHKA} "
        "(файл zapolneno - другие веса стадий)"
    )

print("=== ОШИБКИ ===")
for x in issues:
    print("!", x)
print("=== ЗАМЕЧАНИЯ ===")
for x in warnings:
    print("?", x)
print("=== СВОДКА ===")
print(f"Тн={labor.tn}, То={labor.to}, Зр={costs_py.z_r}, Эгод={sum(r['saving'] for r in roles):.2f}")
print(f"Тпр={costs_py.z_r / sum(r['saving'] for r in roles):.2f}")
if not issues:
    print("Критических расхождений формул не найдено.")
