# -*- coding: utf-8 -*-
"""Экспорт полного раздела 5 и приложений в DOCX."""
from __future__ import annotations

import json
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

DIR = Path(__file__).parent
R = json.loads((DIR / "results.json").read_text(encoding="utf-8"))


def fmt(n: float, d: int = 2) -> str:
    if isinstance(n, int):
        return f"{n:,}".replace(",", " ")
    s = f"{n:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", " ")
    return s


def set_doc_defaults(doc: Document) -> None:
    style = doc.styles["Normal"]
    style.font.name = "Times New Roman"
    style.font.size = Pt(14)
    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(3)
        section.right_margin = Cm(1.5)


def add_heading(doc: Document, text: str, level: int = 1) -> None:
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.name = "Times New Roman"
        run.font.size = Pt(16 if level == 1 else 14)
        run.font.bold = True


def add_para(doc: Document, text: str, bold: bool = False, align_center: bool = False) -> None:
    p = doc.add_paragraph()
    if align_center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    run.font.name = "Times New Roman"
    run.font.size = Pt(14)
    run.bold = bold


def add_table(doc: Document, caption: str, headers: list[str], rows: list[list[str]]) -> None:
    add_para(doc, caption, bold=True)
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    hdr = table.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = h
        for p in hdr[i].paragraphs:
            for r in p.runs:
                r.font.name = "Times New Roman"
                r.font.size = Pt(12)
                r.bold = True
    for ri, row in enumerate(rows):
        cells = table.rows[ri + 1].cells
        for ci, val in enumerate(row):
            cells[ci].text = str(val)
            for p in cells[ci].paragraphs:
                for r in p.runs:
                    r.font.name = "Times New Roman"
                    r.font.size = Pt(12)
    doc.add_paragraph()


def build_section(doc: Document) -> None:
    l, c, p = R["labor"], R["costs"], R["price"]
    comp, impl, op, e = R["competitiveness"], R["implementation"], R["operation"], R["efficiency"]
    part = e["partial"]
    capex = R.get("capex", {"laptop_byn": 7500, "k_total": 7950})
    tariff = R.get("tariff", {"t_st": 297, "c_hour": 8.33})
    role_eff = e.get("role_effect", {"rows": [], "total": 0})

    add_heading(doc, "5 ЭКОНОМИЧЕСКОЕ ОБОСНОВАНИЕ ДИПЛОМНОЙ РАБОТЫ", 1)

    add_heading(doc, "5.1 Технико-экономическое обоснование целесообразности разработки программного продукта", 2)
    add_para(
        doc,
        "Внедрение разработанного веб-приложения «Волонтёрский портал университета» в Гомельском "
        "государственном техническом университете им. П. О. Сухого обеспечивает экономический эффект за счёт "
        "автоматизации учёта волонтёрской деятельности, сокращения трудозатрат руководителя, "
        "администратора, деканата и студентов-волонтёров, "
        "снижения риска потери данных и ускорения подготовки отчётности для деканата.",
    )
    add_para(
        doc,
        "Первым источником эффекта является снижение трудозатрат руководителя волонтёров. До внедрения "
        "публикация мероприятий, сбор заявок и сведений о присутствии выполнялись через Telegram-чаты и "
        "электронные таблицы. Централизованный портал сокращает время публикации мероприятия примерно на 14 минут "
        "и высвобождает до 2 ч рабочего времени в день.",
    )
    add_para(
        doc,
        "Вторым источником является автоматизация отчётности. Формирование сводных отчётов Excel и PDF, "
        "ранее занимавшее до 3 ч, выполняется в портале за доли часа за счёт готовых шаблонов и выборки из БД.",
    )
    add_para(
        doc,
        "Третьим источником является повышение качества учёта: единая база PostgreSQL, ролевая модель доступа, "
        "аудит действий и медиаархив мероприятий (MinIO) снижают риск потери сведений о волонтёрах и мероприятиях.",
    )
    add_para(
        doc,
        "Четвёртым источником является экономия времени студентов-волонтёров при регистрации "
        "и учёте участия без переписки в мессенджерах.",
    )
    add_para(
        doc,
        "Пятым источником является разгрузка администратора: поиск волонтёров, ведение списков участников "
        "и кампаний переводятся в структурированные формы веб-интерфейса.",
    )
    add_para(
        doc,
        "Шестым источником является масштабируемость без пропорционального роста затрат: контейнеризация (Docker), "
        "разделение backend (ASP.NET Core) и frontend (React) позволяют подключать новые подразделения без "
        "перестройки процесса учёта.",
    )
    add_para(
        doc,
        "Базовым вариантом принят процесс на основе Telegram и ручных таблиц; проектный вариант — "
        "разрабатываемый портал (ASP.NET Core, React 18, PostgreSQL, MinIO).",
    )

    add_table(
        doc,
        "Таблица 5.1 – Основные показатели сравнительного анализа вариантов",
        ["Показатель", "Ед. изм.", "Базовый", "Проектный", "Изменение"],
        [
            ["Время публикации мероприятия", "мин", "18", "4", "−14"],
            ["Время формирования отчёта", "ч", "3", "0,15", "−2,85"],
            ["Риск потери данных", "балл 1–5", "4", "2", "−2"],
            ["Архив фото/видео", "—", "нет", "да", "+"],
            ["Учёт присутствия", "—", "вручную", "автоматически", "+"],
        ],
    )

    add_heading(doc, "5.1.1 Оценка конкурентоспособности программного продукта", 3)
    add_para(
        doc,
        "Техническая прогрессивность определяется коэффициентом эквивалентности Kэк = Kт.н / Kт.б, "
        f"где Kт.н = {comp['k_t_n']}, Kт.б = {comp['k_t_b']}. Получено Kэк = {comp['k_ek']} (> 1), "
        "следовательно, разрабатываемый продукт технически прогрессивен.",
    )
    comp_rows = []
    for row in comp["params"]:
        comp_rows.append(
            [
                row["name"],
                str(row["beta"]).replace(".", ","),
                str(row["rb"]),
                str(row["rn"]),
                str(row["re"]),
                f"{row['rb_e']:.2f}".replace(".", ","),
                f"{row['rn_e']:.2f}".replace(".", ","),
            ]
        )
    comp_rows.append(["Итого", "1,0", "—", "—", "—", f"{comp['k_t_b']:.2f}".replace(".", ","), f"{comp['k_t_n']:.2f}".replace(".", ",")])
    add_table(
        doc,
        "Таблица 5.2 – Расчёт коэффициента эквивалентности",
        ["Параметр", "β", "Rб", "Rн", "Rэ", "β·Rб/Rэ", "β·Rн/Rэ"],
        comp_rows,
    )

    func_rows = [[name, str(b), str(n)] for name, b, n in comp["func_rows"]]
    b_sum = sum(x[1] for x in comp["func_rows"])
    n_sum = sum(x[2] for x in comp["func_rows"])
    func_rows.append(["Итого", str(b_sum), str(n_sum)])
    add_table(doc, "Таблица 5.3 – Коэффициент функциональных возможностей", ["Показатель", "Базовый", "Новый"], func_rows)
    add_para(doc, f"Kф.в = {n_sum}/{b_sum} = {comp['k_fv']}. Kн = 1. Kц = {comp['k_c']}.")
    add_para(
        doc,
        f"Интегральный коэффициент конкурентоспособности: "
        f"Kи = (Kэк · Kф.в · Kн) / Kц = ({comp['k_ek']} · {comp['k_fv']} · 1) / {comp['k_c']} = {comp['k_i']}. "
        "При внутреннем внедрении в вузе сравнение по полной отпускной цене завышает Kц; техническая и "
        "функциональная прогрессивность (Kэк > 1, Kф.в > 1) подтверждает целесообразность разработки.",
    )

    add_heading(doc, "5.2 Оценка трудоёмкости работ по созданию программного обеспечения", 2)
    vo = sum(f["vo"] for f in R["functions"])
    add_para(doc, "В качестве единицы измерения объёма ПО используется строка исходного кода (LOC).")
    add_para(doc, f"Общий объём по каталогу (формула 5.1): Vо = ΣVi = {vo} LOC.")
    add_para(
        doc,
        f"Уточнённый объём (формула 5.2): Vу = {l['vy']} LOC (C# — {R['actual_loc']['csharp']}, "
        f"TypeScript — {R['actual_loc']['typescript']}). Категория сложности — 3-я.",
    )
    add_para(doc, f"Нормативная трудоёмкость Тн = {l['tn']} чел.-дн. (табл. П.1.3 методических указаний).")
    add_para(
        doc,
        f"Коэффициенты: Кс = {l['ks']} (интерактивный доступ и сложные структуры БД); "
        f"Кн = {l['kn']} (категория новизны В); Кт = {l['kt']} (стадия РП); Кур = {l['kur']} "
        "(C#, TypeScript, локальная среда разработки).",
    )
    sa = l["stages_adj"]
    add_para(
        doc,
        f"Скорректированная трудоёмкость по стадиям: ТЗ — {sa['ТЗ']}, ЭП — {sa['ЭП']}, ТП — {sa['ТП']}, "
        f"РП — {sa['РП']}, ВН — {sa['ВН']} чел.-дн. Общая трудоёмкость То = {int(l['to'])} чел.-дн. (приложение Б).",
    )

    add_heading(doc, "5.3 Расчёт объёма капитальных вложений при создании программного продукта", 2)
    k_ob = capex["laptop_byn"]
    k_total = capex["k_total"]
    add_para(
        doc,
        f"Разработка выполнялась на персональном компьютере стоимостью {fmt(k_ob, 0)} BYN. "
        f"С учётом транспортно-заготовительных расходов 6 %: Kоб = {fmt(k_ob, 0)} · 1,06 = {fmt(k_total, 2)} руб.",
    )
    add_para(doc, "Kна = 0, Kл = 0, Kпр = 0 (используются бесплатные среды: .NET SDK, VS Code, PostgreSQL, Docker).")
    add_para(doc, f"Совокупность капитальных вложений K = {fmt(k_total, 2)} руб.", bold=True)

    add_heading(doc, "5.4 Расчёт затрат на разработку программного продукта", 2)
    add_para(doc, "Суммарные затраты на разработку (формула 5.16):")
    add_para(doc, "Зр = Зтр + Зэт + Зтех + Змв + Змат + Зобщ.пр + Знепр", bold=True)
    add_table(
        doc,
        "Таблица 5.4 – Структура затрат на разработку, руб.",
        ["№", "Статья затрат", "Значение"],
        [
            ["1", "Зтр", fmt(c["z_tr"])],
            ["1.1", "в т.ч. основная ЗП", fmt(c["z_posn"])],
            ["1.2", "дополнительная ЗП", fmt(c["z_dop"])],
            ["1.3", "отчисления", fmt(c["otch"])],
            ["2", "Змв", fmt(c["z_mv"])],
            ["3", "Зэт", "0"],
            ["4", "Зтех", "0"],
            ["5", "Змат", fmt(c["z_mat"], 0)],
            ["6", "Зобщ.пр", fmt(c["z_obsh"])],
            ["7", "Знепр", fmt(c["z_nepr"])],
            ["", "Итого Зр", fmt(c["z_r"])],
        ],
    )
    add_para(
        doc,
        f"Основная заработная плата (формулы 5.5–5.8): ЗПосн = Сср.ч · То · 8 · Кув = "
        f"{tariff['c_hour']} · {int(l['to'])} · 8 · 1,8 = {fmt(c['z_posn'])} руб. "
        f"(один разработчик, 8-й разряд; базовая ставка {int(tariff['t_st'])} руб. с 01.01.2026, "
        "коэффициент 1,57·3,0, фонд 168 ч/мес.).",
    )
    add_para(doc, f"Затраты машинного времени: tэвм = {int(c['t_evm'])} ч, Сч = {fmt(c['s_ch'])} руб./ч, Змв = {fmt(c['z_mv'])} руб.")

    add_heading(doc, "5.5 Формирование цены при создании программного обеспечения", 2)
    add_para(doc, "Цопт = Зр + Пр,  Пр = Зр · Ур / 100,  Ур = 30 %.")
    add_table(
        doc,
        "Таблица 5.5 – Формирование цены программного продукта",
        ["Наименование", "руб."],
        [
            ["Полная себестоимость Зр", fmt(c["z_r"])],
            ["Прибыль", fmt(p["profit"])],
            ["Отпускная цена без НДС", fmt(p["c_opt"])],
            ["НДС 20 %", fmt(p["nds"])],
            ["Отпускная цена с НДС", fmt(p["c_otp_nds"])],
            ["Розничная цена (+10 %)", fmt(p["c_rozn"])],
        ],
    )
    add_para(doc, "Число реализуемых копий N = 1 (единственная инсталляция в вузе).")

    add_heading(doc, "5.6 Расчёт затрат на внедрение и адаптацию программного продукта", 2)
    impl_rows = [[i["role"], str(i["days"]), fmt(i["cost"])] for i in impl["items"]]
    impl_rows.append(["Развёртывание (Docker Compose)", "6 ч", fmt(impl["deploy"])])
    impl_rows.append(["Итого", "—", fmt(impl["total"])])
    add_table(
        doc,
        "Таблица 5.6 – Затраты на внедрение проектного варианта",
        ["Статья", "Трудозатраты", "Сумма, руб."],
        impl_rows,
    )

    add_heading(doc, "5.7 Расчёт затрат на эксплуатацию программного продукта", 2)
    add_table(
        doc,
        "Таблица 5.7 – Годовые эксплуатационные затраты",
        ["Статья", "Базовый, руб.", "Проектный, руб."],
        [
            ["ЗП с отчислениями", fmt(op["base"]["z_zp"]), fmt(op["new"]["z_zp"])],
            ["Амортизация", fmt(op["base"]["c_a"]), fmt(op["new"]["c_a"])],
            ["Электроэнергия", fmt(op["base"]["z_e"]), fmt(op["new"]["z_e"])],
            ["Ремонт", fmt(op["base"]["z_rem"]), fmt(op["new"]["z_rem"])],
            ["Материалы", fmt(op["base"]["z_m"]), fmt(op["new"]["z_m"])],
            ["Накладные расходы", fmt(op["base"]["z_n"]), fmt(op["new"]["z_n"])],
            ["Итого Зэк", fmt(op["base"]["total"]), fmt(op["new"]["total"])],
        ],
    )
    add_para(doc, f"Годовая экономия при переходе на портал: ΔЗэк = {fmt(op['delta'])} руб.")

    add_heading(doc, "5.8 Определение экономической эффективности разработки программного продукта", 2)
    add_heading(doc, "5.8.1 Статическая система оценки", 3)
    add_para(
        doc,
        f"Инвестиции внедрения (внутренний проект): З = Зр + затраты на внедрение = {fmt(e['z_invest'])} руб. "
        f"Рентабельность затрат R = ΔЗэк / З · 100 % = {fmt(e['r_pct'])} %. "
        f"Простой срок окупаемости Тпр = {e['t_pr']} года.",
    )
    add_para(
        doc,
        f"Приведённые затраты (Ен = 0,3): базовый вариант — {fmt(e['pz_base'])} руб., "
        f"проектный — {fmt(e['pz_new'])} руб., разница — {fmt(e['gee'])} руб. "
        "Снижение годовых эксплуатационных затрат (ΔЗэк) подтверждает предпочтительность проектного варианта.",
    )

    add_heading(doc, "5.8.2 Динамическая система оценки (горизонт 3 года, r = 20 %)", 3)
    flow_rows = []
    for f in e["flows"]:
        flow_rows.append(
            [
                str(f["year"]),
                fmt(f["outflow"], 0),
                fmt(f["inflow"], 0),
                fmt(f["net"]),
                str(f["k_disc"]).replace(".", ","),
                fmt(f["pv"]),
                fmt(f["cum"]),
            ]
        )
    add_table(
        doc,
        "Таблица 5.8 – Расчёт чистого дисконтированного дохода",
        ["Год", "Отток", "Приток", "Чистый поток", "Kt", "PV", "Накопленный PV"],
        flow_rows,
    )
    add_para(
        doc,
        f"ЧДД = {fmt(e['chdd'])} руб. (≥ 0 — проект допустим). "
        f"Индекс рентабельности ИР = {e['ir']} (> 1). "
        f"Динамический срок окупаемости Тдин ≈ {e['t_din']} года.",
    )

    add_heading(doc, "5.8.3 Годовая экономия по ролям и частные эффекты", 3)
    if role_eff.get("rows"):
        role_rows = []
        for r in role_eff["rows"]:
            role_rows.append(
                [
                    r["role"],
                    str(r["h_per_day"]).replace(".", ","),
                    str(r["places"]),
                    str(int(r["h_year"])),
                    str(r["hourly"]).replace(".", ","),
                    fmt(r["saving"]),
                ]
            )
        role_rows.append(["Итого годовой эффект", "—", "—", "—", "—", fmt(role_eff["total"])])
        add_table(
            doc,
            "Таблица 5.9 – Расчёт годовой экономической эффективности по ролям (250 раб. дн./год)",
            ["Роль", "Экономия, ч/дн.", "Мест", "Ч/год", "руб./ч", "руб./год"],
            role_rows,
        )
        add_para(
            doc,
            f"По формуле (5.27) при годовом эффекте по ролям: Тпр = Зр / Эгод = {fmt(c['z_r'])} / "
            f"{fmt(role_eff['total'])} = {e.get('t_pr_roles', '—')} года.",
        )
    add_para(
        doc,
        f"Годовая экономия эксплуатационных затрат ΔЗэк = {fmt(op['delta'])} руб. "
        f"(формула методички по сравнению базового и проектного вариантов). "
        f"Срок окупаемости по ΔЗэк: Тпр = {e['t_pr']} года. "
        f"Частный эффект Эисп ≈ {fmt(part['e_isp'], 0)} руб./год; ΔСij ≈ {fmt(part['delta_labor'], 0)} руб.; "
        f"ΔСм ≈ {fmt(part['delta_mat'], 0)} руб.",
    )

    add_table(
        doc,
        "Таблица 5.10 – Технико-экономические показатели проекта",
        ["Показатель", "Ед. изм.", "Значение"],
        [
            ["То", "чел.-дн.", str(int(l["to"]))],
            ["K", "руб.", fmt(k_total, 2)],
            ["Зр", "руб.", fmt(c["z_r"])],
            ["Црозн", "руб.", fmt(p["c_rozn"])],
            ["Зэк (базовый)", "руб./год", fmt(op["base"]["total"])],
            ["Зэк (проектный)", "руб./год", fmt(op["new"]["total"])],
            ["ΔЗэк", "руб./год", fmt(op["delta"])],
            ["Тпр (по ΔЗэк)", "лет", str(e["t_pr"])],
            ["ЧДД (3 года, r=20 %)", "руб.", fmt(e["chdd"])],
            ["N (копий)", "шт.", "1"],
        ],
    )

    add_heading(doc, "Выводы по разделу 5", 2)
    chdd_note = (
        "положителен"
        if e["chdd"] >= 0
        else "отрицателен при горизонте 3 года и ставке 20 % — окупаемость достигается за срок более 3 лет"
    )
    add_para(
        doc,
        "Разработка и внедрение волонтёрского портала в ГГТУ экономически целесообразны: "
        f"годовая экономия эксплуатационных затрат ΔЗэк = {fmt(op['delta'])} руб., "
        f"техническая прогрессивность Kэк = {comp['k_ek']}. "
        f"Инвестиции З = Зр + внедрение = {fmt(e['z_invest'])} руб., простой срок окупаемости — {e['t_pr']} года. "
        f"ЧДД = {fmt(e['chdd'])} руб. ({chdd_note}). "
        "Рекомендуется внедрение проектного варианта взамен Telegram-чатов и электронных таблиц.",
    )

    add_heading(doc, "Список использованных источников", 2)
    for ref in [
        "1. Кожевников, Е. А. Расчет экономической эффективности разработки программных продуктов: метод. указания / "
        "Е. А. Кожевников, Н. В. Ермалинская. – Гомель: ГГТУ им. П. О. Сухого, 2012. – 63 с.",
        "2. Интернет-магазин 21vek.by. – URL: https://www.21vek.by (дата обращения: 20.05.2026).",
        "3. Об установлении расчётной нормы рабочего времени на 2026 год: Постановление Минтруда РБ от 16.09.2025 № 95.",
        "4. О размере базовой ставки: Постановление Совета Министров РБ от 10.12.2025 № 718.",
        "5. Об оплате труда работников бюджетных организаций: Постановление СМ РБ от 28.02.2019 № 138 (ред. 13.11.2025 № 637).",
        "6. Об установлении размера базовой арендной величины: Постановление СМ РБ от 28.03.2026 № 158.",
        "7. Декларация об уровне тарифов на электрическую энергию (бюджетные организации), 2026.",
        "8. Официальные курсы НБ РБ. – URL: https://www.nbrb.by/statistics/rates/ratesdaily (дата обращения: 20.05.2026).",
    ]:
        add_para(doc, ref)


def build_appendices(doc: Document) -> None:
    doc.add_page_break()
    add_heading(doc, "ПРИЛОЖЕНИЕ А", 1)
    add_para(doc, "(справочное)", align_center=True)
    add_para(doc, "Каталог функций программного обеспечения", bold=True, align_center=True)
    rows = [[f["code"], f["name"], str(f["vo"]), str(f["vy"])] for f in R["functions"]]
    vo = sum(f["vo"] for f in R["functions"])
    rows.append(["", "Итого", str(vo), str(R["labor"]["vy"])])
    add_table(
        doc,
        "Таблица А.1 – Каталог функций волонтёрского портала",
        ["Код", "Наименование функции", "Vо, LOC", "Vу, LOC"],
        rows,
    )
    add_para(
        doc,
        f"Фактический объём кода: {R['actual_loc']['total']} LOC (C# — {R['actual_loc']['csharp']}, "
        f"TS/TSX — {R['actual_loc']['typescript']}).",
    )

    doc.add_page_break()
    add_heading(doc, "ПРИЛОЖЕНИЕ Б", 1)
    l = R["labor"]
    sn, sa = l["stages_norm"], l["stages_adj"]
    add_table(
        doc,
        "Таблица Б.1 – Расчёт общей трудоёмкости разработки ПО",
        ["Показатель", "ТЗ", "ЭП", "ТП", "РП", "ВН", "Итого"],
        [
            ["Vо, LOC", "—", "—", "—", "—", "—", str(sum(f["vo"] for f in R["functions"]))],
            ["Vу, LOC", "—", "—", "—", "—", "—", str(l["vy"])],
            ["Тн, чел.-дн.", "—", "—", "—", "—", "—", str(l["tn"])],
            ["Нормативная", str(int(sn["ТЗ"])), str(int(sn["ЭП"])), str(int(sn["ТП"])), str(int(sn["РП"])), str(int(sn["ВН"])), str(l["tn"])],
            ["Скорректированная", str(sa["ТЗ"]), str(sa["ЭП"]), str(sa["ТП"]), str(sa["РП"]), str(sa["ВН"]), str(int(l["to"]))],
        ],
    )

    doc.add_page_break()
    add_heading(doc, "ПРИЛОЖЕНИЕ В", 1)
    add_para(doc, "(справочное)", align_center=True)
    add_table(
        doc,
        "Таблица В.1 – Параметры расчёта производственных затрат",
        ["Параметр", "Ед. изм.", "Значение"],
        [
            ["Базовая тарифная ставка", "руб.", "297 (2026)"],
            ["Разряд разработчика", "—", "8"],
            ["Тарифный коэффициент", "—", "1,57·3,0"],
            ["Сср.ч", "руб./ч", str(R.get("tariff", {}).get("c_hour", 8.33)).replace(".", ",")],
            ["Кув", "—", "1,8"],
            ["Ндоп", "%", "15"],
            ["Нзп", "%", "34,6"],
            ["Qэвм", "шт.", "1"],
            ["Стоимость ПЭВМ", "руб.", fmt(R.get("capex", {}).get("k_total", 7950), 2)],
            ["Зтех, Зэт", "руб.", "0"],
        ],
    )

    doc.add_page_break()
    add_heading(doc, "ПРИЛОЖЕНИЕ Г", 1)
    c, p = R["costs"], R["price"]
    add_table(
        doc,
        "Таблица Г.1 – Калькуляция разработки",
        ["Статья", "руб."],
        [
            ["Зр", fmt(c["z_r"])],
            ["Цопт с НДС", fmt(p["c_otp_nds"])],
            ["Црозн", fmt(p["c_rozn"])],
        ],
    )

    doc.add_page_break()
    add_heading(doc, "ПРИЛОЖЕНИЕ Д", 1)
    add_para(doc, "Технико-экономические показатели проекта (лист графического материала)", bold=True, align_center=True)
    c, p = R["costs"], R["price"]
    e, op, comp, l, impl = R["efficiency"], R["operation"], R["competitiveness"], R["labor"], R["implementation"]
    add_table(
        doc,
        "Таблица Д.1 – Технико-экономические показатели",
        ["№", "Показатель", "Ед. изм.", "Базовый", "Проектный"],
        [
            ["1", "Ки", "—", "—", str(comp["k_i"])],
            ["2", "То", "чел.-дн.", "—", str(int(l["to"]))],
            ["3", "K", "руб.", "—", fmt(R.get("capex", {}).get("k_total", 7950), 2)],
            ["4", "Зр", "руб.", "—", fmt(c["z_r"])],
            ["5", "Црозн", "руб.", "—", fmt(p["c_rozn"])],
            ["6", "Зэк", "руб./год", fmt(op["base"]["total"]), fmt(op["new"]["total"])],
            ["7", "ΔЗэк", "руб./год", "—", fmt(op["delta"])],
            ["8", "Тпр", "лет", "—", str(e["t_pr"])],
            ["9", "ЧДД", "руб.", "—", fmt(e["chdd"])],
        ],
    )


def main() -> None:
    global R
    import calculate

    calculate.main()
    R = json.loads((DIR / "results.json").read_text(encoding="utf-8"))

    doc = Document()
    set_doc_defaults(doc)
    build_section(doc)
    build_appendices(doc)
    out = DIR / "Section_5_Economic_Full.docx"
    doc.save(out)
    print(f"Saved: {out}")


if __name__ == "__main__":
    main()
