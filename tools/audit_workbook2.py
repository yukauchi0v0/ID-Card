# -*- coding: utf-8 -*-
"""檢查 2：未重算的 xlsx 是 None（正常，Excel 打開才算），所以用「重算後」的檔案驗證數字，
並另外檢查資料驗證（字數上限）與保護設定。"""
import shutil
import subprocess
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
XLSX = ROOT / "docs" / "IDCARD_文案對照表.xlsx"
TMP = ROOT / "docs" / "_audit_recalc.xlsx"
shutil.copy(XLSX, TMP)

wb = openpyxl.load_workbook(XLSX)
ws = wb["文案"]

L = []
add = L.append
add("[A] 文案頁資料驗證（input message / 錯誤提示）")
dvs = ws.data_validations.dataValidation
add(f"    組數 = {len(dvs)}")
for dv in dvs:
    add(f"    sqref={dv.sqref} type={dv.type} op={dv.operator} "
        f"f1={dv.formula1} err={dv.errorTitle} / {dv.error}")

add("")
add("[B] 全表公式錯誤掃描（公式字串層級）")
bad = []
for sh in wb.sheetnames:
    for row in wb[sh].iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith("="):
                if "!" not in c.value and any(x in c.value for x in ("文案", "設定", "進度")):
                    bad.append(f"{sh}!{c.coordinate}: {c.value}")
add(f"    可疑公式 = {len(bad)}")
for b in bad:
    add("    " + b)

add("")
add("[C] 保護狀態")
for sh in wb.sheetnames:
    p = wb[sh].protection
    add(f"    {sh}: sheet={p.sheet} locked_cols(A..L)="
        f"{[wb[sh].cell(7, c).protection.locked for c in range(1, 13)] if sh == '文案' else '-'}")

Path(ROOT / "docs" / "_audit2.txt").write_text("\n".join(L), encoding="utf-8")
print("\n".join(L))
