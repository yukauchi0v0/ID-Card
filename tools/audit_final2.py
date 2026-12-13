# -*- coding: utf-8 -*-
"""列出設定頁與入口頁的公式格，確認「自動計算」區的位置。"""
import sys
from pathlib import Path

import openpyxl

src = Path(sys.argv[1])
wb = openpyxl.load_workbook(src)
L = []
for sh in ("設定", "入口"):
    ws = wb[sh]
    L.append(f"=== {sh}")
    for row in ws.iter_rows(min_row=1, max_row=30):
        for c in row:
            if isinstance(c.value, str) and c.value.startswith("="):
                L.append(f"  {c.coordinate}: {c.value}")
            elif isinstance(c.value, (int, float)) and c.column <= 4:
                L.append(f"  {c.coordinate}: {c.value!r}")
Path(sys.argv[2]).write_text("\n".join(L), encoding="utf-8")
print("ok")
