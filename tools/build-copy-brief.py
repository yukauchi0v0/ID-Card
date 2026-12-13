# -*- coding: utf-8 -*-
"""
build-copy-brief.py — 生成「IDCARD 相遇體質｜資料 × 文案格子對照表」Excel。

用法（在 IDCard 資料夾下）：
    python tools/build-copy-brief.py [輸出檔名.xlsx]

輸出：docs/IDCARD_文案對照表.xlsx（或指定路徑）
"""

import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Protection

sys.path.insert(0, str(Path(__file__).resolve().parent))

import brief_model as M          # noqa: E402
import brief_sheets as S          # noqa: E402
import brief_sheets2 as S2        # noqa: E402

DEFAULT_SETTINGS = {
    "stations": 22,
    "works": 3,
    "members": 3,
    "actions": 4,
    "quiz": 0,
    "event": "IDCARD 名片展｜NTUT IXD",
    "summary": "你的相遇體質",
    "station_word": "組",
    "work_word": "作品",
}


def build(out_path: Path):
    wb = Workbook()
    wb.remove(wb.active)

    # 頁面順序：入口 → 設定 → 文案 → 事件 → 分數 → 規則 → 進度 → 對照
    ws00 = wb.create_sheet("入口")
    ws01 = wb.create_sheet("設定")
    ws02 = wb.create_sheet("文案")
    ws03 = wb.create_sheet("事件")
    ws04 = wb.create_sheet("分數")
    ws05 = wb.create_sheet("規則")
    ws06 = wb.create_sheet("進度")
    ws07 = wb.create_sheet("對照")

    S.sheet_readme(ws00, M, DEFAULT_SETTINGS)
    S.sheet_settings(ws01, DEFAULT_SETTINGS)
    _, first, last = S.sheet_copy(ws02, M.SLOTS)
    S2.sheet_events(ws03, M.EVENTS)
    S2.sheet_scores(ws04, M.DIMS, M.TYPE_RULES)
    S2.sheet_rules(ws05, M.ROUTES, len(M.SLOTS), 0)
    S2.sheet_progress(ws06, last)
    S2.sheet_map(ws07)

    # 文案頁：鎖定、篩選、凍結、列高、條件格式
    ws02.protection.sheet = True
    ws02.protection.formatColumns = False
    ws02.protection.freeze_panes = False
    ws02.freeze_panes = f"A{first}"
    ws02.auto_filter.ref = f"A{first - 1}:L{last}"
    ws02.sheet_properties.tabColor = "6338E6"
    ws00.sheet_properties.tabColor = "3B2E5A"
    ws01.sheet_properties.tabColor = "9A6FFF"
    for w in (ws03, ws04, ws05, ws06, ws07):
        w.sheet_properties.tabColor = "C9BFFF"
    ws01.protection.sheet = True
    for row in ws01.iter_rows(min_row=5, max_row=9, min_col=3, max_col=3):
        for c in row:
            c.protection = Protection(locked=False)

    # 統一列高：沒有特別設定的列不設（避免高度怪異）
    for ws in wb.worksheets:
        ws.sheet_view.zoomScale = 90
        for r in list(ws.row_dimensions.keys()):
            if ws.row_dimensions[r].height == 0:
                pass
        ws.print_options.horizontalCentered = False

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_path)
    return out_path


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("docs/IDCARD_文案對照表.xlsx")
    p = build(target)
    print(f"saved: {p}  ({p.stat().st_size} bytes)")
    print(f"slots: {len(M.SLOTS)}  events: {len(M.EVENTS)}")
