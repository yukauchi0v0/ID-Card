# -*- coding: utf-8 -*-
"""新增：可驗證的輸入格（綠底 + 提示），並在文案頁加「填寫者」下拉。"""
from pathlib import Path

p = Path(__file__).resolve().parent / "brief_sheets.py"
s = p.read_text(encoding="utf-8")

old = """        st(ws.cell(row=r, column=9, value=None), 10, False, TEXT, "FFFDF5", True, "left",
           None, locked=False)
        st(ws.cell(row=r, column=10, value=None), 10, False, TEXT, WHITE, False, "center",
           None, locked=False)"""
new = """        st(ws.cell(row=r, column=9, value=None), 10, False, TEXT, FIELD, True, "left",
           None, locked=False)
        st(ws.cell(row=r, column=10, value=None), 10, False, TEXT, FIELD, False, "center",
           None, locked=False)
        dv_int(ws, f"I{r}", 0, 400)
        dv_list(ws, f"J{r}", WRITERS)"""
assert old in s
s = s.replace(old, new)

# 文案頁表頭也標示可輸入欄
old2 = '''    r = head(ws, r, headers, PURPLE, 32)'''
new2 = '''    r = head(ws, r, headers, PURPLE, 32)
    for col, mark in ((9, "✎ 可填"), (10, "✎ 可填")):
        st(ws.cell(row=r - 1, column=col, value=mark), 9, True, MINT_DARK, MINT,
           False, "center")'''
assert old2 in s
s = s.replace(old2, new2)

# 常數：輸入格底色 / 填寫者選項 / 深色薄荷
old3 = "from openpyxl.worksheet.datavalidation import DataValidation"
new3 = """from openpyxl.worksheet.datavalidation import DataValidation

FIELD = "F4FBFF"          # 可輸入格的底色（淺藍）
WRITERS = ("文案人", "設計", "企劃", "客戶")"""
s = s.replace(old3, new3, 1)

# 顏色表若沒有 MINT_DARK，就退回使用 PURPLE
if "MINT_DARK" not in s.split("def dv_int")[0]:
    s = s.replace("from openpyxl.worksheet.datavalidation import DataValidation",
                  "from openpyxl.worksheet.datavalidation import DataValidation\n"
                  "MINT_DARK = \"1F6B4F\"", 1)

p.write_text(s, encoding="utf-8")
print("patched inputs + validation")
