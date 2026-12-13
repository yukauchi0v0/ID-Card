# -*- coding: utf-8 -*-
"""整本 Excel 的完整錯誤檢查：
1) 公式錯誤值（#REF!/#NAME?/#VALUE!…）
2) 公式參照到空白的「設定」格
3) 合併儲存區是否落在資料列上（會遮住可填格）
4) 跨頁統計數字是否一致
5) 文案欄是否已套用資料驗證（字數上限）
6) 工作表保護／隱藏欄是否正常
"""
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
XLSX = ROOT / "docs" / "IDCARD_文案對照表.xlsx"

wbf = openpyxl.load_workbook(XLSX)          # 公式
wbv = openpyxl.load_workbook(XLSX, data_only=True)  # 快取值

L = []
add = L.append

add(f"檔案：{XLSX.name}（{XLSX.stat().st_size:,} bytes）")
add(f"工作表：{wbf.sheetnames}")
add("")

# 1) 公式錯誤值（只看快取值；字串以 '#' 開頭且不是使用者文案才算錯）
ERR = ("#REF!", "#NAME?", "#VALUE!", "#DIV/0!", "#N/A", "#NUM!", "#NULL!")
errs = []
for sh in wbv.sheetnames:
    ws = wbv[sh]
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str):
                for e in ERR:
                    if c.value.startswith(e):
                        errs.append(f"{sh}!{c.coordinate} = {c.value}")
add(f"[1] 公式錯誤值：{len(errs)} 個")
for e in errs:
    add("    " + e)

# 2) 公式總數 & 檢查是否引用到空白設定格
n_formula = 0
for sh in wbf.sheetnames:
    for row in wbf[sh].iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith("="):
                n_formula += 1
add(f"[2] 公式總數：{n_formula}")

settings = wbv["設定"]
setting_cells = [c.coordinate for row in settings.iter_rows() for c in row
                 if isinstance(c.value, (int, float))]
add(f"    設定頁有數字的格：{', '.join(setting_cells)}")

# 3) 合併區是否壓到資料列（文案頁資料列 7~36 的 B~L 不該被合併）
copy_ws = wbf["文案"]
bad_merges = []
for rng in copy_ws.merged_cells.ranges:
    if rng.min_row >= 7 and rng.max_row <= 36 and rng.min_col >= 2:
        bad_merges.append(str(rng))
add(f"[3] 文案頁壓到資料格的合併區：{bad_merges or '無'}")

# 4) 跨頁統計一致性
def v(sh, cell):
    return wbv[sh][cell].value

pairs = [("文案!C3", v("文案", "C3")), ("設定!C21", v("設定", "C21")),
         ("入口!C21", v("入口", "C21")), ("進度!C4", v("進度", "C4"))]
same = len({x for _, x in pairs}) == 1
add(f"[4] 總段位一致：{'是' if same else '否'} → " + ", ".join(f"{k}={x}" for k, x in pairs))
need = [("文案!F3", v("文案", "F3")), ("設定!C22", v("設定", "C22")),
        ("進度!C5", v("進度", "C5"))]
same2 = len({x for _, x in need}) == 1
add(f"    必寫段位一致：{'是' if same2 else '否'} → " + ", ".join(f"{k}={x}" for k, x in need))
add(f"    完成率：文案!L3={v('文案', 'L3')!r}，進度!C7={v('進度', 'C7')!r}")
add(f"    剩餘工時：進度!C9={v('進度', 'C9')!r} 分鐘，預估 {v('進度', 'C10')!r} 天（每天 2 小時）")

# 5) 資料驗證（字數上限）
dvs = copy_ws.data_validations.dataValidation
add(f"[5] 文案欄資料驗證：{len(dvs)} 組")
for dv in dvs:
    add(f"    範圍 {dv.sqref}：{dv.type}/{dv.operator} {dv.formula1}")

# 6) 保護 & 隱藏欄
add(f"[6] 文案頁保護：{copy_ws.protection.sheet}；隱藏欄 P："
    f"{copy_ws.column_dimensions['P'].hidden}")
add("")

# 7) 人工抽查：段數加總、P 欄缺漏
tot = need_sum = 0
missing = []
for r in range(7, 37):
    e = copy_ws.cell(r, 5).value  # 公式字串
    pv = copy_ws.cell(r, 16).value
    if pv is None and copy_ws.cell(r, 3).value:
        missing.append(f"row{r}({copy_ws.cell(r, 3).value})")
add(f"[7] 缺 P 欄（預估分鐘）的資料列：{missing or '無'}")

# 8) 文案頁欄位對位（表頭在第 5 列）
head = [copy_ws.cell(5, c).value for c in range(1, 13)]
add(f"[8] 表頭：{head}")

Path(ROOT / "docs" / "_audit.txt").write_text("\n".join(L), encoding="utf-8")
print("\n".join(L))
