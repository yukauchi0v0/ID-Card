# -*- coding: utf-8 -*-
"""檢視資料驗證與條件化格式的原始碼位置，確認是否寫了卻沒進檔案。"""
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "tools"
for name in ("brief_sheets.py", "brief_sheets2.py"):
    txt = (root / name).read_text(encoding="utf-8")
    lines = [f"{i+1}: {ln.rstrip()}" for i, ln in enumerate(txt.splitlines())
             if "DataValidation" in ln or "data_validations" in ln or "conditional" in ln]
    print(f"=== {name}")
    print("\n".join(lines) or "(none)")
