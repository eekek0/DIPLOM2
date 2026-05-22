# -*- coding: utf-8 -*-
"""Подстановка расчётных чисел в Word-формулы (oMath), без удаления уравнений."""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

import calculate as calc
from docx.oxml.ns import qn
from fill_curator_template import get_omath_paragraph_indices, paragraph_has_omath

MT_TAG = qn("m:t")

STAGE_PARAS = {70: "ТЗ", 74: "ЭП", 78: "ТП", 82: "РП", 85: "ВН"}
WEIGHT_PARAS = {49: "ТЗ", 53: "ЭП", 57: "ТП", 61: "РП", 65: "ВН"}

# Токен целиком — замена строкой (длинные ключи первыми)
COMPOSITE_KEYS = (
    "00+00+00+00+00=000",
    "0000+0000=0000",
    "(0000+0000)",
    "0000+0000",
    "0000+0000",
    "00+00",
    "0,63=00",
    " 0,63=00",
    "0,63=",
    "00=00000",
    "00∙0,01=",
    "∙0,01=",
    "=29829,08",
    "29829,08",
    "=0000",
    "=424",
    "=0,00",
    "1+0,05",
)


def o_num(v: float | int, decimals: int = 0) -> str:
    if decimals == 0:
        return str(int(round(v)))
    return f"{v:.{decimals}f}".replace(".", ",")


def o_money(v: float) -> str:
    return f"{v:.2f}".replace(".", ",")


def wcoef(v: float) -> str:
    return f"{v:.2f}".replace(".", ",")


def _is_placeholder_token(text: str) -> bool:
    t = text.strip().replace(" ", "")
    if not t:
        return False
    if any(k in t for k in COMPOSITE_KEYS):
        return True
    if re.fullmatch(r"0+([+∙=]0+)*=0*", t):
        return True
    if re.fullmatch(r"0+,\d+", t):
        return True
    if re.fullmatch(r"0+", t):
        return True
    if re.fullmatch(r"\d+,\d+", t) and t.startswith("00"):
        return True
    return False


@dataclass
class OMathCtx:
    labor: dict[str, Any]
    costs: dict[str, Any]
    eff: dict[str, Any]
    sa: dict[str, int]
    stage_w: dict[str, float]


def _stage_reps(stage: str, ctx: OMathCtx) -> dict[str, str]:
    tn = ctx.labor["tn"]
    result = ctx.sa[stage]
    w_s = wcoef(ctx.stage_w[stage])
    reps: dict[str, str] = {
        "000": str(tn),
        "00": str(tn),
        "1,06": "1,07",
        "0,16": w_s,
        "0,35": w_s,
        "0,15": w_s,
        "0,65": "0,65",
        "0,63=00": f"0,63={result}",
        " 0,63=00": f" 0,63={result}",
        "0,63=": f"0,63={result}",
    }
    return reps


def build_omath_replacements(ctx: OMathCtx) -> dict[int, dict[str, str]]:
    tn = ctx.labor["tn"]
    to = ctx.labor["to"]
    sa = ctx.sa
    c = ctx.costs
    eff = ctx.eff
    trp, tvn = sa["РП"], sa["ВН"]
    t_evm = int(c["t_evm"])
    t_ch = int(to * 8)
    bal = int(c["bal"])

    z_posn = o_money(c["z_posn"])
    z_dop = o_money(c["z_dop"])
    otch = o_money(c["otch"])
    z_tr = o_money(c["z_tr"])
    z_r = o_money(c["z_r"])
    profit = o_money(c["profit"])
    c_opt = o_money(c["c_opt"])
    nds = o_money(c["nds"])
    c_otp = o_money(c["c_otp"])
    s_ch = o_money(c["s_ch"])
    z_mv = o_money(c["z_mv"])
    k_ob = str(int(calc.K_LAPTOP_BYN))
    k_tot = o_money(calc.K_TOTAL)
    tpr_s = str(eff["t_pr"]).replace(".", ",")
    r_s = o_money(eff["r_pct"]) if eff["r_pct"] != int(eff["r_pct"]) else str(int(eff["r_pct"]))

    maps: dict[int, dict[str, str]] = {
        27: {"000": str(tn)},
        89: {
            "00+00+00+00+00=000": (
                f"{sa['ТЗ']}+{sa['ЭП']}+{sa['ТП']}+{sa['РП']}+{sa['ВН']}={to}"
            )
        },
        107: {
            "0000": k_ob,
            "1+0,05": "1+0,06",
            "=0000": f"={k_tot}",
        },
        110: {"0000": "0", "=0000": "=0"},
        161: {"000": str(t_ch)},
        177: {"0000+0000": f"{z_posn}+{z_dop}", "0000": otch},
        181: {"0000": z_tr},
        276: {"00+00": f"{trp}+{tvn}", "=424": f"={t_evm}"},
        278: {f"∙00=": f"∙{s_ch.split(',')[0]}=", "00=00000": f"{s_ch.split(',')[0]}={z_mv.split(',')[0]}"},
        300: {"=29829,08": f"={z_r}", "29829,08": z_r},
        321: {"0000+0000=0000": f"{z_r}+{profit}={c_opt}"},
        329: {"(0000+0000)": f"({z_r}+{profit})", "0000": nds},
        334: {"0000+0000": f"{c_opt}+{nds}", "0000": c_otp},
        359: {"=0,00": f"={tpr_s}"},
        367: {"0000": o_money(eff["annual"]), "000": z_r},
    }

    for idx, stage in WEIGHT_PARAS.items():
        w = wcoef(ctx.stage_w[stage])
        maps[idx] = {"0,16": w, "0,35": w, "0,15": w}

    for idx, stage in STAGE_PARAS.items():
        maps[idx] = _stage_reps(stage, ctx)

    maps["_seq"] = {
        169: [z_posn, z_dop],
        177: [otch],
        181: [z_posn, z_dop, otch, z_tr],
        227: [str(bal), o_money(c["z_am"])],
        247: [str(bal), z_mv],
        255: [str(bal), o_money(c["z_tr_rep"])],
        263: [str(bal), o_money(c["z_pr_other"])],
        267: [s_ch, z_mv],
        288: [o_money(c["z_obsh"])],
        296: [o_money(c["z_nepr"])],
        300: [z_tr, "0", z_mv, o_money(c["z_mat"]), o_money(c["z_obsh"]), o_money(c["z_nepr"]), z_r],
        315: [z_r, profit],
        359: [z_r, o_money(eff["annual"]), tpr_s],
        367: [o_money(eff["annual"]), z_r, r_s],
    }
    return maps


def patch_paragraph_omath(paragraph, replacements: dict[str, str]) -> int:
    if not replacements or not paragraph_has_omath(paragraph):
        return 0
    ordered = sorted(replacements.items(), key=lambda x: -len(x[0]))
    n = 0
    for el in paragraph._element.iter():
        if el.tag != MT_TAG:
            continue
        if el.text is None:
            continue
        text = el.text
        for old, new in ordered:
            if old not in text:
                continue
            el.text = text.replace(old, new, 1)
            n += 1
            break
    return n


def fix_stage_trailing_equals(paragraph, result: int) -> None:
    """Если в конце формулы стадии остался пустой «=», дописать результат."""
    mt = [el for el in paragraph._element.iter() if el.tag == MT_TAG]
    for el in reversed(mt):
        t = (el.text or "").strip()
        if "0,63=" in t or t.endswith("=00") or re.search(r"=\d", t):
            return
        if t == "=":
            el.text = f"={result}"
            return


def fill_paragraph_sequence(paragraph, values: list[str]) -> int:
    if not values or not paragraph_has_omath(paragraph):
        return 0
    vi = 0
    n = 0
    for el in paragraph._element.iter():
        if el.tag != MT_TAG:
            continue
        if el.text is None or vi >= len(values):
            continue
        if _is_placeholder_token(el.text):
            el.text = values[vi]
            vi += 1
            n += 1
    return n


def fill_document_omath(doc, ctx: OMathCtx, template_path=None) -> int:
    maps = build_omath_replacements(ctx)
    seq = maps.pop("_seq", {})
    total = 0
    for idx in get_omath_paragraph_indices(template_path):
        if idx >= len(doc.paragraphs):
            continue
        para = doc.paragraphs[idx]
        if idx in maps:
            total += patch_paragraph_omath(para, maps[idx])
        if idx in seq:
            total += fill_paragraph_sequence(para, seq[idx])
        if idx in STAGE_PARAS:
            fix_stage_trailing_equals(para, ctx.sa[STAGE_PARAS[idx]])
    return total


def build_ctx(
    labor: dict,
    costs: dict,
    eff: dict,
    sa: dict[str, int],
    stage_w: dict[str, float],
) -> OMathCtx:
    return OMathCtx(labor=labor, costs=costs, eff=eff, sa=sa, stage_w=stage_w)
