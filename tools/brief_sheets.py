# -*- coding: utf-8 -*-
"""
brief_sheets.py — 每個工作表的樣式與內容（不負責存檔）。
build_sheet_* 回傳下一個可用的列號。
"""

from openpyxl.comments import Comment
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Protection, Side
from openpyxl.utils import column_index_from_string, get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
MINT_DARK = "1F6B4F"

FIELD = "F4FBFF"          # 可輸入格的底色（淺藍）
WRITERS = ("文案人", "設計", "企劃", "客戶")

NAVY, PURPLE, PURPLE_2 = "3B2E5A", "6338E6", "9A6FFF"
LILAC, PINK, MINT, SKY, WARN, GREY, WHITE = (
    "F1EDFF", "FFF0F6", "E9F8F1", "EAF2FF", "FFF4DC", "F5F5F7", "FFFFFF")
LINE, TEXT, MUTED = "D9D5E6", "1F1F1F", "6B6B6B"
FONT = "Microsoft JhengHei"
_thin = Side(style="thin", color=LINE)
_med = Side(style="medium", color=PURPLE_2)
BORDER = Border(_thin, _thin, _thin, _thin)
INPUT_BORDER = Border(_med, _med, _med, _med)
MAX_COPY_ROW = 640


def st(c, size=10, bold=False, color=TEXT, fill=None, wrap=True,
       align="left", fmt=None, locked=True):
    c.font = Font(name=FONT, size=size, bold=bold, color=color)
    if fill:
        c.fill = PatternFill("solid", fgColor=fill)
    c.alignment = Alignment(horizontal=align, vertical="top" if wrap else "center",
                            wrap_text=wrap)
    c.border = BORDER
    if fmt:
        c.number_format = fmt
    c.protection = Protection(locked=locked)
    return c


def band(ws, row, text, span, fill=NAVY, color=WHITE, size=14, h=34):
    for i in range(1, span + 1):
        ws.cell(row=row, column=i).fill = PatternFill("solid", fgColor=fill)
    c = ws.cell(row=row, column=1, value=text)
    c.font = Font(name=FONT, size=size, bold=True, color=color)
    c.alignment = Alignment(vertical="center", indent=1)
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=span)
    ws.row_dimensions[row].height = h
    return row + 1


def section(ws, row, text, span, fill=LILAC):
    for i in range(1, span + 1):
        ws.cell(row=row, column=i).fill = PatternFill("solid", fgColor=fill)
    c = ws.cell(row=row, column=1, value=text)
    c.font = Font(name=FONT, size=11, bold=True, color=PURPLE)
    c.alignment = Alignment(vertical="center", indent=1)
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=span)
    ws.row_dimensions[row].height = 24
    return row + 1


def head(ws, row, headers, fill=PURPLE_2, h=30):
    for i, x in enumerate(headers, 1):
        st(ws.cell(row=row, column=i, value=x), 10, True, WHITE, fill, True, "center")
    ws.row_dimensions[row].height = h
    return row + 1


def widths(ws, spec):
    for k, v in spec.items():
        ws.column_dimensions[k].width = v


def input_cell(ws, row, col, value, fmt=None, title=None, note=None):
    c = st(ws.cell(row=row, column=col, value=value), 11, True, NAVY, WHITE, True,
           "left", fmt, locked=False)
    c.border = INPUT_BORDER
    if note and title:
        c.comment = Comment(note, title, height=90, width=260)
    return c


def dv_int(ws, ref, lo=0, hi=999):
    dv = DataValidation("whole", operator="between", formula1=str(lo), formula2=str(hi),
                        showErrorMessage=True, errorTitle="數字超出範圍",
                        error=f"請輸入 {lo}–{hi} 的整數。", errorStyle="stop")
    ws.add_data_validation(dv)
    dv.add(ref)


def dv_list(ws, ref, opts):
    dv = DataValidation("list", formula1='"' + ",".join(opts) + '"',
                        showErrorMessage=True, errorTitle="請從下拉選單挑選",
                        error="只能選擇表內選項。")
    ws.add_data_validation(dv)
    dv.add(ref)


# ==========================================================================
# 00 入口
# ==========================================================================
def sheet_readme(ws, model, settings):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 20, "C": 62, "D": 30, "E": 18, "F": 18})
    r = band(ws, 1, "IDCARD 相遇體質｜資料 × 文案格子對照表", 6)
    c = st(ws.cell(row=r, column=2, value="給文案人的一頁說明，往下就是全貌。"), 11,
           False, MUTED, wrap=False)
    r += 2
    r = section(ws, r, "一、這份表怎麼用（三段話）", 6)
    for t, body in model.BRIEF:
        st(ws.cell(row=r, column=2, value=t), 10, True, PURPLE, LILAC, True, "left")
        st(ws.cell(row=r, column=3, value=body), 10, wrap=True)
        ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=6)
        ws.row_dimensions[r].height = 30 if len(body) < 60 else 46
        r += 1
    r += 1
    r = section(ws, r, "二、這份表會根據你的設定自動算出「要寫幾段」", 6, PINK)
    stat = [
        ("站點數", settings["stations"], "展場一共幾組（或幾個站點）"),
        ("每組作品數", settings["works"], "平均每組幾件作品"),
        ("每組在場人數", settings["members"], "1–4 人，影響真人卡預留幾個名字"),
        ("按鈕種類數", settings["actions"], "收藏／語音／留言／展開作品…"),
        ("問卷題數", settings["quiz"], "0 = 不做問卷"),
        ("總段位數", "=文案!C3", "改任何一個數字，這格會跟著變"),
    ]
    r = head(ws, r, ["", "設定", "數字", "說明", "", ""], PURPLE_2, 24)
    first_stat = r
    for name, val, desc in stat:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY)
        st(ws.cell(row=r, column=3, value=val), 11, True, PURPLE, SKY, False, "left",
           "#,##0")
        st(ws.cell(row=r, column=4, value=desc), 10, False, MUTED)
        ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=6)
        r += 1
    r += 1
    r = section(ws, r, "三、頁面地圖", 6, MINT)
    pages = [
        ("入口", "你現在看的頁面：一頁說明 + 統計"),
        ("設定", "只改這裡的數字：站點數、作品數、人數、按鈕、問卷"),
        ("文案", "每個段位一列；文案人只填「文案」欄"),
        ("事件", "工程看的：11 種事件、參數、對應哪個段位"),
        ("分數", "四維分數 + 六型判定門檻"),
        ("規則", "權重、字數上限、必寫順序、進度怎麼算"),
        ("進度", "按優先度加總：還差幾段、幾天能寫完"),
        ("對照", "數據真實值 0–1 → 裁切點 → 百分位 → 文案"),
    ]
    r = head(ws, r, ["", "頁面", "用途", "", "", ""], PURPLE_2, 24)
    for a, b in pages:
        st(ws.cell(row=r, column=2, value=a), 10, True, PURPLE)
        st(ws.cell(row=r, column=3, value=b), 10)
        ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=6)
        r += 1
    return r


def _unit_formula(unit):
    """段數欄：N/W/B/Q 換成引用「設定」表的公式，讓改設定就能算出要寫幾段。"""
    ref = {"N": "設定!$C$5", "W": "設定!$C$6", "B": "設定!$C$8",
           "Q": "設定!$C$9"}
    if unit in ref:
        return f"={ref[unit]}"
    return unit


# ==========================================================================
# 01 設定
# ==========================================================================
def sheet_settings(ws, settings):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 26, "C": 14, "D": 58})
    r = band(ws, 1, "設定｜只改藍框的數字，其他頁會自動更新", 4)
    r = st(ws.cell(row=r, column=2,
                   value="預設值是一個 22 組、每組 3 件作品的校內展。實際數字以你的活動為準。"),
           10, False, MUTED, wrap=False) and r + 2
    r = head(ws, r, ["", "項目", "數值", "說明"], PURPLE_2)
    items = [
        ("站點數", settings["stations"], "展場一共幾組（或幾個站點）",
         "決定停留句、路線句、遇見句要寫幾份", 1, 200),
        ("每組作品數", settings["works"], "平均每組幾件作品",
         "作品停留句只寫一份模板：作品件數再多也不增加段數，句子裡用〈作品名〉", 0, 50),
        ("每組在場人數", settings["members"], "1–4 人", "真人卡要預留幾個名字", 1, 10),
        ("按鈕種類數", settings["actions"], "收藏／語音／留言／展開作品",
         "偏好句的段數（預設上限 5 段）", 1, 12),
        ("問卷題數", settings["quiz"], "0 = 不做結尾問卷",
         "0 題也能跑；有問卷時多出 Q 段", 0, 5),
    ]
    for name, val, desc, why, lo, hi in items:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY, GREY)
        input_cell(ws, r, 3, val, "#,##0", "可自由修改", desc)
        dv_int(ws, f"C{r}", lo, hi)
        st(ws.cell(row=r, column=4, value=f"{desc}｜{why}"), 10, False, MUTED)
        r += 1
    r = section(ws, r, "選填：語感設定（影響範例句，不影響段數）", 4, WARN)
    extra = [
        ("活動名稱", settings["event"], "例：IDCARD 名片展｜NTUT IXD 期中"),
        ("總結名稱", settings["summary"], "例：你的相遇體質"),
        ("站點叫什麼", settings["station_word"], "例：組 / 站 / 攤 / 人"),
        ("作品叫什麼", settings["work_word"], "例：作品 / 專案 / 卡片"),
    ]
    for name, val, desc in extra:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY, GREY)
        input_cell(ws, r, 3, val)
        st(ws.cell(row=r, column=4, value=desc), 10, False, MUTED)
        r += 1
    r += 1
    r = section(ws, r, "自動計算（唯讀）", 4, MINT)
    calc = [
        ("N 站點數", "=C5", "複製到公式用"),
        ("W 作品數", "=C6", "作品句只算一份模板"),
        ("B 按鈕數", "=C8", "上限 12"),
        ("Q 問卷題數", "=C9", ""),
        ("總段位數", "=文案!C3", "＝六型 + 站點 + 篩選 + 固定"),
        ("必寫段數", "=文案!F3", "第一、二、四層"),
    ]
    for name, formula, desc in calc:
        st(ws.cell(row=r, column=2, value=name), 10, True, PURPLE, MINT)
        st(ws.cell(row=r, column=3, value=formula), 11, True, PURPLE, MINT, False,
           "center", "#,##0")
        st(ws.cell(row=r, column=4, value=desc), 10, False, MUTED)
        r += 1
    return r


# ==========================================================================
# 02 文案（主表）
# 錨點：E3 = 總段位數、F3 = 必寫段位數、G3 = 已填段數、H3 = 完成率
# ==========================================================================
def sheet_copy(ws, slots):
    headers = ["段位 ID", "層", "段位名稱", "用哪個資料", "段數", "字數上限",
               "誰寫", "優先度", "文案", "填寫者", "範例（可直接用）", "判準 / 備註"]
    widths(ws, {"A": 10, "B": 5, "C": 20, "D": 34, "E": 6, "F": 8, "G": 8, "H": 10,
                "I": 34, "J": 10, "K": 38, "L": 30})
    r = band(ws, 1, "文案｜只在「文案」欄打字；「範例」可以複製進文案欄", 12)
    st(ws.cell(row=r, column=1,
               value="淡紫列是各層小標；每列的「段數」代表這個段位要寫幾份。"
                     "本頁已鎖定，只有「文案」「填寫者」兩欄能輸入。"),
       10, False, MUTED, wrap=False)
    r += 1

    # ---- 統計列（第 3 列）：數值在 C/F/I/L，標題在下一列的 A/D/G/J ----
    labels = [("總段位數", "C", "D"), ("必寫段位數", "F", "G"),
              ("已填段數", "I", "J"), ("完成率", "L", "J")]
    for text, dcol, lcol in labels:
        st(ws.cell(row=3, column=column_index_from_string(dcol), value=None),
           12, True, PURPLE, SKY, False, "center",
           "0%" if lcol == "J" and text == "完成率" else "#,##0")
        st(ws.cell(row=2, column=column_index_from_string(dcol), value=text),
           9, True, MUTED, GREY, False, "center")
    ws.cell(row=3, column=1).comment = Comment(
        "＝ 六型 + 站點限定 + 篩選 + 固定 的「段數」欄加總", "IDCARD",
        height=70, width=220)
    st(ws.cell(row=4, column=1,
               value="↑ 數字會隨「設定」頁的數字自動更新（公式計算）；"
                     "工時已依難度分級：輕 5 分鐘／段、中 10、重 18（「進度」頁會算總數）"),
       9, False, MUTED, wrap=False)
    r += 2

    # ---- 表頭 ----
    r = head(ws, r, headers, PURPLE, 32)
    for col, mark in ((9, "✎ 可填"), (10, "✎ 可填")):
        st(ws.cell(row=r - 1, column=col, value=mark), 9, True, MINT_DARK, MINT,
           False, "center")
    first_col_row = r
    layer_names = {"A": "第一層｜六型（一定會出現）", "B": "第二層｜站點限定（每組一份）",
                   "C": "第三層｜篩選（每次只出 2–3 句）", "D": "第四層｜固定（一定出現）"}
    last_layer = None
    data_rows = []
    for idx, s_ in enumerate(slots, 1):
        (kind, key, slot, data, unit, maxch, who, prio, example,
         note, minutes) = s_
        if kind != last_layer:
            for col in range(1, 13):
                ws.cell(row=r, column=col).fill = PatternFill("solid", fgColor=LILAC)
            st(ws.cell(row=r, column=1, value=layer_names[kind]), 10, True, PURPLE,
               LILAC, False)
            ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=12)
            last_layer = kind
            r += 1
        sid = f"{kind}{idx:03d}"
        st(ws.cell(row=r, column=1, value=sid), 10, True, PURPLE, WHITE, False, "center")
        st(ws.cell(row=r, column=2, value=kind), 10, False, MUTED, WHITE, False, "center")
        st(ws.cell(row=r, column=3, value=slot), 10, True, NAVY)
        st(ws.cell(row=r, column=4, value=data), 9, False, TEXT)
        is_need = 1 if prio.startswith("必寫") else 0
        st(ws.cell(row=r, column=5,
                   value=f"={_unit_formula(unit)}*{is_need}"), 10, False, TEXT, WHITE,
           False, "center")
        st(ws.cell(row=r, column=16, value=minutes), 10, False, WHITE, WHITE,
           False, "center")
        st(ws.cell(row=r, column=6, value=maxch), 10, False, TEXT, WHITE, False, "center")
        st(ws.cell(row=r, column=7, value=who), 10, False, TEXT, WHITE, False, "center")
        st(ws.cell(row=r, column=8, value=prio), 10, True,
           PURPLE if prio.startswith("必寫") else MUTED, WHITE, False, "center")
        st(ws.cell(row=r, column=9, value=None), 10, False, TEXT, FIELD, True, "left",
           None, locked=False)
        st(ws.cell(row=r, column=10, value=None), 10, False, TEXT, FIELD, False, "center",
           None, locked=False)
        dv_int(ws, f"I{r}", 0, 400)
        dv_list(ws, f"J{r}", WRITERS)
        st(ws.cell(row=r, column=11, value=example), 9, False, MUTED, GREY)
        st(ws.cell(row=r, column=12, value=note), 9, False, MUTED)
        ws.row_dimensions[r].height = 34
        data_rows.append(r)
        r += 1
    last = r - 1
    for rr in data_rows:
        ws.row_dimensions[rr].height = 34
    a, b = data_rows[0], data_rows[-1]
    e3 = f"=SUM(E{a}:E{b})"
    f3 = f"=SUM(E{a}:E{b})"      # E 欄的「可寫」列已乘 0，所以這是必寫段數
    g3 = f'=COUNTIF(I{a}:I{b},"<>")'
    h3 = f'=IFERROR(COUNTIF(I{a}:I{b},"<>")/C3,0)'
    for col, formula, fmt in ((3, e3, "#,##0"), (6, f3, "#,##0"),
                              (9, g3, "#,##0"), (12, h3, "0%")):
        st(ws.cell(row=3, column=col, value=formula), 12, True, PURPLE, SKY,
           False, "center", fmt)
    # 隱藏輔助欄 P（避免未合併區域造成整張工作表無法保護）
    ws.column_dimensions["P"].hidden = True
    # 文案超字數 → 粉紅
    ws.conditional_formatting.add(
        f"I{a}:I{b}",
        FormulaRule(formula=[f'AND(I{a}<>"",LEN(I{a})>F{a})'],
                    fill=PatternFill("solid", fgColor="FFD6D6")))
    # 已填 → 淺綠
    ws.conditional_formatting.add(
        f"I{a}:I{b}",
        FormulaRule(formula=[f'AND(I{a}<>"",LEN(I{a})<=F{a})'],
                    fill=PatternFill("solid", fgColor="EEFBF3")))
    return r, first_col_row, last
