# -*- coding: utf-8 -*-
"""用「Excel 實際算過」的檔案（office_convert 產物）做最終驗證。"""
import sys
from pathlib import Path

import openpyxl

src = Path(sys.argv[1])
out = Path(sys.argv[2])
wb = openpyxl.load_workbook(src, data_only=True)
wf = openpyxl.load_workbook(src)
L = []
add = L.append

ERR = ("#REF!", "#NAME?", "#VALUE!", "#DIV/0!", "#N/A", "#NUM!", "#NULL!")
errs = [f"{sh}!{c.coordinate}={c.value}"
        for sh in wb.sheetnames for row in wb[sh].iter_rows() for c in row
        if isinstance(c.value, str) and any(c.value.startswith(e) for e in ERR)]
add(f"公式錯誤：{errs or '0 個'}")

def v(sh, cell):
    return wb[sh][cell].value

checks = [
    ("總段位 文案!C3", v("文案", "C3")),
    ("總段位 設定!C21", v("設定", "C21")),
    ("總段位 入口!C21", v("入口", "C21")),
    ("總段位 進度!C4", v("進度", "C4")),
    ("必寫 文案!F3", v("文案", "F3")),
    ("必寫 進度!C5", v("進度", "C5")),
    ("已填 進度!C6", v("進度", "C6")),
    ("完成率 進度!C7", v("進度", "C7")),
    ("必寫完成率 進度!C8", v("進度", "C8")),
    ("剩餘工時 進度!C9", v("進度", "C9")),
    ("預估天數 進度!C10", v("進度", "C10")),
    ("設定 N", v("設定", "C13")),
    ("設定 W", v("設定", "C14")),
    ("設定 B", v("設定", "C15")),
    ("設定 Q", v("設定", "C16")),
]
for k, x in checks:
    add(f"{k} = {x!r}")

# 設定頁各項計算列位置可能不同，逐一印出
ws = wb["設定"]
add("設定頁 C12:C18 = " + repr([ws.cell(r, 3).value for r in range(12, 19)]))

# 資料驗證（公式檔）
wsf = wf["設定"]
add(f"設定頁資料驗證組數 = {len(wsf.data_validations.dataValidation)}")
for dv in wsf.data_validations.dataValidation:
    add(f"  {dv.sqref}: {dv.formula1}..{dv.formula2}")
add(f"文案頁條件化格式組數 = {len(wf['文案'].conditional_formatting._cf_rules)}")
out.write_text("\n".join(L), encoding="utf-8")
print("ok")
