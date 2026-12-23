// 開業模擬：共用的內容小工具與六個核心標籤。
// 內容來源：C:/Users/user/Desktop/IDCARD選擇分支.txt（老師的選擇分支腳本）。

export const TAGS = [
  {
    name: "創新",
    style: "實驗傾向",
    strength: "你願意嘗試還沒有人做過的事，對新方法、新工具和新市場保持好奇。",
    gap: "你可能太快跳到新做法，還沒驗證完就換下一個方向。",
    need: "能把發想變成穩定流程的夥伴"
  },
  {
    name: "分析",
    style: "研究傾向",
    strength: "你習慣先弄清楚問題，蒐集資訊、拆解原因，再決定下一步。",
    gap: "你可能想得太久，錯過需要快速行動的時機。",
    need: "願意先動手驗證的夥伴"
  },
  {
    name: "行動",
    style: "執行傾向",
    strength: "你重視效率，決定後就往前衝，能把想法很快變成做法。",
    gap: "你可能衝得太快，還沒看清楚方向就開始執行。",
    need: "能幫你踩煞車、看清楚全局的夥伴"
  },
  {
    name: "合作",
    style: "協調傾向",
    strength: "你重視溝通與團隊關係，能讓不同的人一起把事情做成。",
    gap: "你可能太在意大家的感受，對必要衝突與取捨比較猶豫。",
    need: "能明確做決定、把方向說清楚的夥伴"
  },
  {
    name: "冒險",
    style: "機會傾向",
    strength: "你願意承擔不確定性，看到機會就願意先試試看。",
    gap: "你可能低估風險，備案想得還不夠完整。",
    need: "能幫你評估風險、準備退路的夥伴"
  },
  {
    name: "穩健",
    style: "風險控管傾向",
    strength: "你重視秩序與資源管理，會先想清楚風險和成本。",
    gap: "你可能太保守，對需要冒險的機會會慢半拍。",
    need: "敢帶著你跨出舒適圈的夥伴"
  }
];

// 選項：text 是選項文字、tags 是兩個核心標籤（以「、」分隔），hint 是只有大螢幕顯示的補充。
export const o = (text, tags, hint = "") => ({
  text,
  tags: tags.split("、"),
  ...(hint ? { hint } : {})
});

// 事件：number 是事件編號，kicker 是給觀眾看的事件類型。
export const event = (id, number, kicker, title, narrative, options) => ({
  id,
  number,
  kicker,
  title,
  narrative,
  options
});
