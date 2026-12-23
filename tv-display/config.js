/* ==========================================================================
   電視展示頁的設定：設計師名單、遊戲題目怎麼對應到公司外觀
   之後題目或設計師定案，只要改這個檔案就好
   ========================================================================== */

// 設計師（顏色是小人衣服的顏色）。likes 是他們喜歡的公司：
//   culture：free 輕鬆 / order 紀律 / hot 熱血；zones：hill 科技山丘、forest 創意森林、lake 輕鬆湖畔、meadow 生活花田、city 效率市區、under 地底洞窟
// strong：設計師自己最強的兩個標籤（補老闆的缺口）；wants：他想找什麼樣的老闆
export const DESIGNERS = [
  { id: "A", name: "設計師 A", color: 0xe2607e, strong: ["創新", "冒險"], wants: "合作", likes: { culture: "free", zones: ["forest", "lake"] } },
  { id: "B", name: "設計師 B", color: 0x4f78c9, strong: ["分析", "穩健"], wants: "冒險", likes: { culture: "order", zones: ["hill", "city"] } },
  { id: "C", name: "設計師 C", color: 0xf0a23b, strong: ["行動", "冒險"], wants: "分析", likes: { culture: "hot", zones: ["hill", "under"] } },
  { id: "D", name: "設計師 D", color: 0x3fae7c, strong: ["合作", "創新"], wants: "行動", likes: { culture: "free", zones: ["meadow", "forest"] } },
  { id: "E", name: "設計師 E", color: 0x8d6be0, strong: ["穩健", "行動"], wants: "創新", likes: { culture: "hot", zones: ["city", "lake"] } },
  { id: "F", name: "設計師 F", color: 0xe5704f, strong: ["分析", "合作"], wants: "冒險", likes: { culture: "order", zones: ["under", "meadow"] } }
];

// 雙向媒合：設計師補上公司最缺的標籤（他幫你），同時公司也有他想找的特質（你也適合他）
// counts = { 創新: 4, 分析: 1, ... } → 回傳 { designer, lack, reasons }
export function matchByTags(counts) {
  const max = Math.max(...Object.values(counts));
  let best = null;
  for (const d of DESIGNERS) {
    const s = d.strong.reduce((a, t) => a + (max - (counts[t] || 0)), 0) + (counts[d.wants] || 0) * 0.5;
    if (!best || s > best.s) best = { d, s };
  }
  const d = best.d;
  const lack = [...d.strong].sort((a, b) => (counts[a] || 0) - (counts[b] || 0));
  return {
    designer: d.id,
    reasons: [
      `你最少選「${lack[0]}」（${counts[lack[0]] || 0} 次）→ ${d.name} 最擅長${d.strong.join("、")}`,
      `${d.name} 想找「${d.wants}」的老闆 → 你選了 ${counts[d.wants] || 0} 次`
    ]
  };
}

// 組員遊戲的第幾題（q_index，從 0 開始）、選了第幾個選項（choice，從 0 開始）→ 公司的哪個部分
// step 0：公司最重視（外型＋落腳區域）  focus 可用：tech adventure create learn life chill play business secret
// step 1：工作氛圍（方塊中層＋配色）    culture 可用：free order hot
// step 2：辦公室配備                  item 可用：nap bar clock pet plant gym
export const QUESTION_MAP = [
  { q: 0, step: 0, key: "focus",   options: ["tech", "create", "life", "secret"] },
  { q: 1, step: 1, key: "culture", options: ["free", "order", "hot", "free"] },
  { q: 2, step: 2, key: "item",    options: ["nap", "bar", "clock", "pet"] }
];

// 公司名稱：先用玩家加入時輸入的暱稱
export const nameOf = (player) => player.nickname || "神秘公司";

// 依玩家的選擇挑出最契合的設計師（雙方都看：文化合不合、區域喜不喜歡）
export function matchDesigner(p, zoneOfFocus) {
  const zone = zoneOfFocus(p.focus);
  let best = DESIGNERS[0], bestScore = -1;
  for (const d of DESIGNERS) {
    const s = (d.likes.culture === p.culture ? 2 : 0) + (d.likes.zones.includes(zone) ? 1 : 0) + Math.random() * 0.5;
    if (s > bestScore) { best = d; bestScore = s; }
  }
  return best.id;
}
