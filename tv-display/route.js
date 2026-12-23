/* ==========================================================================
   遊戲內容（照組員的「分支」企劃）：這次只做「祖傳資產 × 那台老機器」這一條
   - 每個選項：text 選項文字、tags 核心標籤、flag 觸發旗標（電視上會長出對應的東西）
   - DEMO 是示範用的一組選擇；正式版改讀組員後端存的選擇
   ========================================================================== */

// 六個核心標籤（顏色＝方塊土層裡長出來的寶石顏色）
export const TAGS = {
  創新: 0xff7fb0, 分析: 0x4f78c9, 行動: 0xf0a23b,
  合作: 0x3fae7c, 冒險: 0xe5704f, 穩健: 0x8d6be0
};

// 開場三選：創業方向 → 外型＋落腳區域；核心理念 → 方塊中層氛圍；身分 → 特殊物件
export const DIRECTIONS = {
  tech:    { label: "科技研發", focus: "tech" },
  fun:     { label: "娛樂創意", focus: "create" },
  life:    { label: "生活服務", focus: "life" },
  green:   { label: "環境永續", focus: "chill" },
  trade:   { label: "商業貿易", focus: "business" },
  mystery: { label: "神秘產業", focus: "secret" }
};
export const IDEAS = {
  innovate: { label: "創新至上", culture: "hot" },
  stable:   { label: "穩定第一", culture: "order" },
  people:   { label: "人才為本", culture: "free" },
  profit:   { label: "利益優先", culture: "order" },
  good:     { label: "社會共好", culture: "free" },
  freedom:  { label: "自由至上", culture: "hot" }
};
export const IDENTITIES = {
  heir: { label: "祖傳資產", note: "一棟老辦公室、一批不知道用途的設備、一本不能打開的帳本" }
};

export const STAGES = ["創業初期", "公司開始營運", "成長的代價", "最終考驗"];

// 這條路線會遇到的事件（依序）
export const EVENTS = [
  { id: "1", stage: 0, title: "開業第一天", options: [
    { text: "購買高級設備", tags: ["行動", "穩健"] },
    { text: "大量投入廣告", tags: ["行動", "冒險"] },
    { text: "舉辦員工慶祝派對", tags: ["合作", "冒險"] },
    { text: "什麼都不買，全部存起來", tags: ["分析", "穩健"] }] },
  { id: "2", stage: 0, title: "AI 助理覺得自己才是創辦人", options: [
    { text: "關閉系統，重新設定", tags: ["行動", "穩健"] },
    { text: "跟它談判，和平共處", tags: ["合作"] },
    { text: "讓它管理公司看看", tags: ["冒險", "分析"] },
    { text: "包裝成新產品發表會", tags: ["創新", "行動"] }] },
  { id: "3", stage: 0, title: "星期三不要喝咖啡", options: [
    { text: "全公司禁止喝咖啡", tags: ["穩健"] },
    { text: "完全不相信，照常喝", tags: ["冒險"] },
    { text: "找一位員工先試喝", tags: ["分析"] },
    { text: "辦「星期三無咖啡日」", tags: ["創新", "行動"] }] },
  { id: "4", stage: 0, title: "第一位員工的 38 頁條件", options: [
    { text: "同意，尊重每個人", tags: ["合作"] },
    { text: "拒絕，制度不能改", tags: ["穩健"] },
    { text: "協商成彈性休息", tags: ["合作", "分析"] },
    { text: "內心對話變新商機", tags: ["創新", "冒險"] }] },
  { id: "5", stage: 1, title: "第一位客戶忘了為什麼要睡覺", options: [
    { text: "先接下，邊做邊想", tags: ["行動", "冒險"] },
    { text: "仔細問清楚原因", tags: ["分析", "合作"] },
    { text: "設計睡覺理由提醒器", tags: ["創新"] },
    { text: "不在服務範圍內", tags: ["穩健"] }] },
  { id: "6", stage: 1, title: "印表機像企鵝，公司爆紅", options: [
    { text: "趁熱推出企鵝周邊", tags: ["創新", "冒險"], flag: "penguin" },
    { text: "發聲明說明實際業務", tags: ["行動", "穩健"] },
    { text: "經營企鵝人設", tags: ["合作", "創新"], flag: "penguin" },
    { text: "先觀察網路風向", tags: ["分析", "穩健"] }] },
  { id: "7", stage: 1, title: "「明天再說有限公司」合作邀約", options: [
    { text: "直接答應", tags: ["冒險", "行動"] },
    { text: "先要完整合約", tags: ["分析", "穩健"] },
    { text: "協商爭取更多資訊", tags: ["合作"] },
    { text: "反過來主導合作", tags: ["創新", "行動"] }] },
  { id: "身分", stage: 1, title: "倉庫裡的東西不能亂動", options: [
    { text: "立刻關掉機器", tags: ["行動", "穩健"] },
    { text: "研究機器與紙條", tags: ["分析"] },
    { text: "直接啟動機器", tags: ["冒險"], flag: "machineOn" },
    { text: "改造成新產品", tags: ["創新", "行動"] }] },
  { id: "8", stage: 2, title: "公司突然需要擴編", options: [
    { text: "立刻招募新人", tags: ["行動", "冒險"] },
    { text: "先分析工作流程", tags: ["分析", "穩健"] },
    { text: "全部交給 AI 自動化", tags: ["創新", "冒險"] },
    { text: "現有員工兼任", tags: ["行動", "穩健"] }] },
  { id: "9", stage: 2, title: "星期五要穿恐龍裝？", options: [
    { text: "制定完整規範", tags: ["穩健", "行動"] },
    { text: "員工投票決定", tags: ["合作"] },
    { text: "不設限制，自由安排", tags: ["冒險", "合作"] },
    { text: "恐龍裝星期五", tags: ["創新", "行動"] }] },
  { id: "10", stage: 2, title: "客戶說公司的影子不專業", options: [
    { text: "正式回覆評論", tags: ["合作", "分析"] },
    { text: "連影子一起改善", tags: ["行動", "穩健"] },
    { text: "推出影子品牌", tags: ["創新", "冒險"] },
    { text: "不理會，專注業務", tags: ["穩健", "行動"] }] },
  { id: "11-E", stage: 2, title: "倉庫的機器寄來求職信", needs: "machineOn", options: [
    { text: "正式聘用它", tags: ["合作", "冒險"], flag: "machineHired" },
    { text: "先安排測試", tags: ["分析", "穩健"] },
    { text: "改造成自動化設備", tags: ["行動", "創新"] },
    { text: "拒絕，叫它回倉庫", tags: ["行動", "穩健"] }] },
  { id: "12", stage: 3, title: "公司內部出現不同聲音", options: [
    { text: "老闆決定，照著做", tags: ["穩健", "行動"] },
    { text: "開會找共識", tags: ["合作", "分析"] },
    { text: "員工提案試行一週", tags: ["冒險", "合作"] },
    { text: "睡衣日也納入制度", tags: ["創新", "穩健"] }] },
  { id: "13", stage: 3, title: "奇怪的收購邀請", options: [
    { text: "接受收購", tags: ["行動", "穩健"] },
    { text: "研究收購條件", tags: ["分析", "穩健"] },
    { text: "提出合作方案", tags: ["創新", "合作"] },
    { text: "拒絕，維持自主", tags: ["冒險", "行動"] }] },
  { id: "14-D", stage: 3, title: "祖傳機器要求升職和分紅", needs: "machineHired", options: [
    { text: "升它當部門主管", tags: ["合作", "冒險"], flag: "machineBoss" },
    { text: "評估績效再決定", tags: ["分析", "穩健"] },
    { text: "成立自動化部門", tags: ["創新", "行動"] },
    { text: "拒絕升職", tags: ["穩健", "行動"] }] }
];

// 示範用的一組選擇（每個事件選第幾個選項，從 0 開始）
export const DEMO = {
  name: "百年老鋪科技", direction: "tech", idea: "people", identity: "heir",
  picks: { "1": 2, "2": 1, "3": 3, "4": 0, "5": 0, "6": 0, "7": 2, "身分": 2, "8": 2, "9": 1, "10": 2, "11-E": 0, "12": 1, "13": 3, "14-D": 0 }
};
