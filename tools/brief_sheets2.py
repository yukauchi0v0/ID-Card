# -*- coding: utf-8 -*-
"""
brief_sheets2.py — 其餘五個工作表（事件、分數、規則、進度、對照）。
"""

from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import PatternFill, Protection

from brief_sheets import (BORDER, GREY, LILAC, LINE, MINT, MUTED, NAVY, PINK,
                          PURPLE, PURPLE_2, SKY, TEXT, WARN, WHITE, band, head,
                          st, section, widths)


def sheet_events(ws, events):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 22, "C": 20, "D": 30, "E": 16, "F": 34, "G": 30, "H": 40})
    r = band(ws, 1, "03 事件｜要抓哪些資料（11 種，全部都有用處）", 8)
    st(ws.cell(row=r, column=2,
               value="不抓滑鼠軌跡、不抓捲動深度；只抓「遇到誰、看哪件、停多久、按什麼」。"),
       10, False, MUTED, wrap=False)
    r += 2
    r = head(ws, r, ["", "事件名稱", "中文名稱", "帶的參數", "誰觸發", "記錄了什麼",
                     "對應段位", "為什麼要抓"], PURPLE_2, 34)
    for name, cn, params, where, what, slots, why in events:
        st(ws.cell(row=r, column=2, value=name), 9, True, PURPLE, WHITE, False)
        st(ws.cell(row=r, column=3, value=cn), 10, True, NAVY)
        st(ws.cell(row=r, column=4, value=params), 9, False, TEXT, SKY)
        st(ws.cell(row=r, column=5, value=where), 9, False, TEXT, WHITE, False, "center")
        st(ws.cell(row=r, column=6, value=what), 9, False, TEXT)
        st(ws.cell(row=r, column=7, value=slots), 9, False, PURPLE, MINT)
        st(ws.cell(row=r, column=8, value=why), 9, False, MUTED)
        ws.row_dimensions[r].height = 40
        r += 1
    r += 1
    r = section(ws, r, "四條埋點規則（工程照這四條就不會亂）", 8, WARN)
    rules = [
        "1. 一筆事件一個物件：{type, station_id, page_id, work_id, action, dwell_ms, ts}，沒有值就放 null，不要省略欄位。",
        "2. 停留用 enter 與 exit 的 ts 相減；分頁切走、返回、手機鎖屏都要補送 exit（pagehide / visibilitychange）。",
        "3. 一個使用者一天一組匿名 ID（localStorage）；報告要能重現，所以要存 report_view 的 score_version。",
        "4. 同一個 NFC 標籤掃兩次＝兩個 nfc_scan 事件，不要合併；重掃是最有力的訊號之一。",
    ]
    for t in rules:
        st(ws.cell(row=r, column=2, value=t), 10, False, TEXT)
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=8)
        ws.row_dimensions[r].height = 22
        r += 1
    return r


def sheet_scores(ws, dims, type_rules):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 14, "C": 14, "D": 52, "E": 34, "F": 24})
    r = band(ws, 1, "04 分數｜四維分數與六型判定（先門檻，後可換座標）", 6)
    r = st(ws.cell(row=r, column=2,
                   value="四維全部標準化成 0–1；可以用「對同場觀眾的百分位」或「固定門檻」。"
                   "預設用門檻，第一次活動結束後再換成百分位。"),
           10, False, MUTED) and r + 2
    r = head(ws, r, ["", "維度", "代號", "怎麼算", "用到的事件", "對應段位"], PURPLE_2)
    for name, code, formula, events, slots in dims:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY, LILAC)
        st(ws.cell(row=r, column=3, value=code), 10, True, PURPLE, WHITE, False, "center")
        st(ws.cell(row=r, column=4, value=formula), 10)
        st(ws.cell(row=r, column=5, value=events), 9, False, TEXT, SKY)
        st(ws.cell(row=r, column=6, value=slots), 9, False, PURPLE, MINT)
        ws.row_dimensions[r].height = 36
        r += 1
    r += 1
    r = section(ws, r, "六型判定（第一版門檻，順序即優先順序：先命中的贏）", 6, PINK)
    r = head(ws, r, ["", "類型", "意象語法", "判定條件", "一句特徵", ""], PURPLE_2)
    type_img = {
        "留下派": "親筆簽名人 × {停留最久站點}",
        "掃描派": "雷達型玩家 × 一疊卡",
        "收集派": "策展人 × 那面陳列牆",
        "探索派": "迷路貓 × 場地地圖",
        "動手派": "做一張的人 × 那面留言牆",
        "共鳴派": "同頻者 × 一句留言",
    }
    for name, cond, feel in type_rules:
        st(ws.cell(row=r, column=2, value=name), 10, True, PURPLE, LILAC)
        st(ws.cell(row=r, column=3, value=type_img[name]), 9, False, TEXT)
        st(ws.cell(row=r, column=4, value=cond), 10, False, TEXT)
        st(ws.cell(row=r, column=5, value=feel), 9, False, MUTED)
        r += 1
    r += 1
    r = section(ws, r, "分數不足 / 資料太少時", 6, WARN)
    st(ws.cell(row=r, column=2,
               value="停留總秒數 < 60 或 碰過站點 < 2 → 不給六型，改用 D 層「資料不足句」，"
               "並照常顯示開場句（幾分鐘、走了幾組）。不要把不完整的資料硬套成一個類型。"),
       10, False, TEXT)
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 34
    return r + 1


def sheet_rules(ws, routes, slots_count, need_count):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 16, "C": 22, "D": 56, "E": 18, "F": 30})
    r = band(ws, 1, "05 規則｜權重、字數、必寫順序、進度怎麼算", 6)
    r += 1
    r = section(ws, r, "八種路線模式（路線句用模式選句，不寫死站點）", 6)
    r = head(ws, r, ["", "代號", "模式", "怎麼判斷", "對應哪一句", ""], PURPLE_2)
    for code, name, how, slot in routes:
        st(ws.cell(row=r, column=2, value=code), 9, True, PURPLE, WHITE, False, "center")
        st(ws.cell(row=r, column=3, value=name), 10, True, NAVY)
        st(ws.cell(row=r, column=4, value=how), 10)
        st(ws.cell(row=r, column=5, value=slot), 9, False, PURPLE, MINT)
        r += 1
    r += 1
    r = section(ws, r, "寫作優先順序（依此順序寫，可以先上線再補）", 6, PINK)
    order = [
        ("P0", "第一層 六型", "類型名、定義、描述、CTA", "42 段", "結果頁最上層，一定出現"),
        ("P1", "第二層 站點限定", "停留、作品、路線、再相遇", "站點數 × 7", "每組實際出現的句子"),
        ("P2", "第三層 篩選", "偏好、覆蓋、問卷", "最多 26 段", "每次只出 2–3 句"),
        ("P3", "第四層 固定", "標題、開場、結語", "5 段", "一定出現，先寫"),
    ]
    r = head(ws, r, ["", "優先", "層", "內容", "份量", "說明"], PURPLE_2)
    for p, layer, what, amount, why in order:
        st(ws.cell(row=r, column=2, value=p), 11, True, PURPLE, LILAC, False, "center")
        st(ws.cell(row=r, column=3, value=layer), 10, True, NAVY)
        st(ws.cell(row=r, column=4, value=what), 10)
        st(ws.cell(row=r, column=5, value=amount), 10, True, TEXT, SKY)
        st(ws.cell(row=r, column=6, value=why), 9, False, MUTED)
        r += 1
    r += 1
    r = section(ws, r, "字數與語氣上限", 6, MINT)
    tone = [
        ("單句上限", "依「文案」頁字數上限欄；超過會亮粉紅，達標亮淺綠", "文案太長，手機上會擠掉數字"),
        ("一句只放一個數字", "同一句最多兩個數字", "兩個數字都在動，讀者會算不出來"),
        ("第一人稱「你」", "不要寫「我們」「您」", "結果頁是使用者的私人名片"),
        ("不用百分比", "寫組數（9 組），不寫 41%", "百分比像評分，組數像紀錄"),
        ("不寫負面", "「你還沒遇到」可以，「你跳過」不行", "被推薦的人會在同一頁被看到"),
    ]
    r = head(ws, r, ["", "項目", "規則", "原因", "", ""], PURPLE_2)
    for a, b, c in tone:
        st(ws.cell(row=r, column=2, value=a), 10, True, NAVY, GREY)
        st(ws.cell(row=r, column=3, value=b), 10)
        st(ws.cell(row=r, column=4, value=c), 9, False, MUTED)
        ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=6)
        r += 1
    r += 1
    r = section(ws, r, "進度怎麼算（給「進度」頁用）", 6, WARN)
    st(ws.cell(row=r, column=2,
               value="完成率 ＝ 已填段數 ÷ 總段位數（文案!C3）。"
               "預估工時 ＝ 每列「預估分鐘」× 段數（文案頁隱藏欄 P 已依難度填好：輕 4～6、中 8～12、重 15～20）。"),
       10, False, TEXT)
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 30
    return r + 2


def sheet_progress(ws, last_copy_row):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 26, "C": 16, "D": 46})
    r = band(ws, 1, "06 進度｜還差幾段、大約幾天寫完", 4)
    r += 1
    r = head(ws, r, ["", "指標", "數值", "說明"], PURPLE_2)
    rows = [
        ("總段位數", "=文案!C3", "全部段位（六型＋站點＋篩選＋固定）"),
        ("必寫段位數", "=文案!F3", "第一、二、四層"),
        ("已填段數", f"=COUNTIF(文案!I7:I{last_copy_row},\"<>\")", "文案欄有字的列"),
        ("完成率", f"=IFERROR(COUNTIF(文案!I7:I{last_copy_row},\"<>\")/文案!C3,0)",
         "已填 ÷ 全部"),
        ("必寫完成率",
         f"=IFERROR(COUNTIFS(文案!H7:H{last_copy_row},\"必寫*\","
         f"文案!I7:I{last_copy_row},\"<>\")/文案!F3,0)",
         "必寫 ÷ 必寫總數"),
        ("預估剩餘工時（分鐘）",
         f"=SUMPRODUCT((文案!I7:I{last_copy_row}=\"\")*1,"
         f"文案!E7:E{last_copy_row},文案!P7:P{last_copy_row})",
         "每列「段數 × 預估分鐘」，只算還沒填的列"),
        ("預估天數（每天 2 小時）",
         f"=ROUNDUP(SUMPRODUCT((文案!I7:I{last_copy_row}=\"\")*1,"
         f"文案!E7:E{last_copy_row},文案!P7:P{last_copy_row})/120,1)",
         "粗估，不代表品質"),
    ]
    first = r
    for name, f, desc in rows:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY, GREY)
        fmt = "0%" if "率" in name else "#,##0.0"
        if name.endswith("數") and "工時" not in name:
            fmt = "#,##0"
        st(ws.cell(row=r, column=3, value=f), 12, True, PURPLE, SKY, False, "center", fmt)
        st(ws.cell(row=r, column=4, value=desc), 10, False, MUTED)
        r += 1
    for ref in (f"C{first}", f"C{first + 1}"):
        ws.conditional_formatting.add(ref, FormulaRule(
            formula=[f"{ref}>0"], fill=PatternFill("solid", fgColor=MINT)))
    return r


def sheet_map(ws):
    ws.sheet_view.showGridLines = False
    widths(ws, {"A": 3, "B": 22, "C": 32, "D": 12, "E": 10, "F": 10, "G": 36})
    r = band(ws, 1, "對照｜從真實數字到文案（以「停留」維度示範）", 7)
    st(ws.cell(row=r, column=2,
               value="黃色格可以改數字，藍色格是公式：原始秒數 → 除以平均 → 裁切 0–1 "
                     "→ 對全場排名 → 選段位 → 挑文案。"),
       10, False, MUTED)
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=7)
    r += 2

    # ① 原始數字：D 欄的值，下面一律用 D$n 引用
    r = section(ws, r, "① 這位使用者的原始數字（可改）", 7, WARN)
    r = head(ws, r, ["", "項目", "怎麼來", "數值", "單位", "", "備註"], PURPLE_2, 24)
    raws = [
        ("停留總秒數", "各 station_page_exit.dwell_ms 加總 ÷ 1000", 720, "秒", "整場待在站點頁的時間"),
        ("全站平均停留秒數", "所有使用者平均", 480, "秒", "第一次活動後換成實際值"),
        ("最長單站秒數", "MAX(單站停留)", 161, "秒", "他在哪一組最投入"),
        ("碰過站點數", "distinct nfc_scan 的 station_id", 9, "組", "真正遇到幾組"),
        ("總點擊＋留言", "card_action + station_stamp 次數", 26, "次", "動手程度"),
    ]
    row_of = {}
    for name, how, val, unit, note in raws:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY, GREY)
        st(ws.cell(row=r, column=3, value=how), 9, False, MUTED)
        c = st(ws.cell(row=r, column=4, value=val), 11, True, NAVY, WARN, False, "center",
               "#,##0.0")
        c.protection = Protection(locked=False)
        st(ws.cell(row=r, column=5, value=unit), 10, False, TEXT, WHITE, False, "center")
        st(ws.cell(row=r, column=7, value=note), 9, False, MUTED)
        ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
        row_of[name] = r
        r += 1
    L = f"D{row_of['停留總秒數']}"
    AVG = f"D{row_of['全站平均停留秒數']}"
    MX = f"D{row_of['最長單站秒數']}"
    ST = f"D{row_of['碰過站點數']}"
    ACT = f"D{row_of['總點擊＋留言']}"
    r += 1

    # ② 分數
    r = section(ws, r, "② 公式：把上面數字換成 0–1 的分數（藍色＝自動計算）", 7, MINT)
    r = head(ws, r, ["", "分數", "公式（看得到怎麼算）", "結果", "解讀", "", ""], PURPLE_2, 24)
    scored = [
        ("停留指數", f"=IFERROR(ROUND(MIN(1,MAX(0,({MX}-{AVG})/{AVG})),2),0)",
         "最長一站比平均多幾成；1.0 以上＝非常投入"),
        ("掃描指數", f"=IFERROR(ROUND(MIN(1,MAX(0,{ST}/設定!$C$5)),2),0)",
         "碰過站點 ÷ 總站點"),
        ("互動指數", f"=IFERROR(ROUND(MIN(1,MAX(0,{ACT}/MAX({ST},1)/3)),2),0)",
         "每組平均互動 ÷ 3（每組最多算 3 次）"),
        ("路線跳躍度", "=0.5", "相鄰站編號差的平均；先手動填，之後由 route_step 算出"),
    ]
    score_rows = {}
    for name, f, note in scored:
        st(ws.cell(row=r, column=2, value=name), 10, True, NAVY, LILAC)
        st(ws.cell(row=r, column=3, value=f), 9, False, TEXT, WHITE, False, "left")
        st(ws.cell(row=r, column=4, value=f), 12, True, PURPLE, SKY, False, "center", "0.00")
        st(ws.cell(row=r, column=5, value=note), 9, False, MUTED)
        ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=7)
        score_rows[name] = r
        r += 1
    S0 = f"D{score_rows['停留指數']}"
    r += 1

    # ③ 裁切點
    r = section(ws, r, "③ 裁切點：分數落在哪一段，就挑哪一句（門檻可改）", 7, PINK)
    r = head(ws, r, ["", "分數區間", "挑哪個段位", "範例句", "", "", ""], PURPLE_2, 24)
    bands_tbl = [
        ("0.00 – 0.25", "B010 單看句", "你只花了 8 秒就離開〈站點名〉，大概第一眼就有答案"),
        ("0.25 – 0.50", "不特別出句", "只出開場句＋覆蓋句，不硬套"),
        ("0.50 – 0.75", "B008 停留句（一般）", "你在〈站點名〉停了 2 分 41 秒，比多數人久一點"),
        ("0.75 – 1.00", "B008 停留句（最長）", "你在〈站點名〉停了 2 分 41 秒，比多數人多了一倍"),
    ]
    for a, d, e in bands_tbl:
        st(ws.cell(row=r, column=2, value=a), 10, True, PURPLE, WHITE, False, "center")
        st(ws.cell(row=r, column=3, value=d), 10, True, NAVY, WHITE, False, "left")
        st(ws.cell(row=r, column=4, value=e), 9, False, TEXT)
        ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=7)
        r += 1
    r += 1

    # ④ 自動判斷
    r = section(ws, r, "④ 自動判斷：這位使用者會選到哪一句", 7, LILAC)
    st(ws.cell(row=r, column=2, value="挑到的段位"), 10, True, NAVY, LILAC)
    pick = (f'=IF({S0}>=0.75,"B008 停留句（最長）",IF({S0}>=0.5,"B008 停留句（一般）",'
            f'IF({S0}>=0.25,"不特別出句","B010 單看句")))')
    st(ws.cell(row=r, column=3, value=pick), 11, True, PURPLE, MINT)
    ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=7)
    r += 1
    st(ws.cell(row=r, column=2, value="順序說明"), 10, True, NAVY, LILAC)
    st(ws.cell(row=r, column=3,
               value="六型先用「停留 / 掃描 / 互動 / 路線」四維決定（見「分數」頁）；"
                     "站點限定句再用這張表逐站挑。先定型，再挑細節句。"),
       9, False, TEXT)
    ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=7)
    ws.row_dimensions[r].height = 28
    return r + 1
