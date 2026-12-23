// 最終媒合用的設計師資料。
// 目前是佔位名單：之後把 name、direction、lookingFor 換成真實的組員資料即可，引擎不用改。
// 每位設計師的 tag 對應六個核心標籤，用來承接「公司最缺的那一塊」；
// lookingFor 則寫出設計師這一端也在找什麼，讓媒合是雙向的。
export const DESIGNERS = [
  { id: "A", name: "設計師 A", tag: "創新", direction: "ent", lookingFor: "需要「創新」的公司" },
  { id: "B", name: "設計師 B", tag: "分析", direction: "tech", lookingFor: "需要「分析」的公司" },
  { id: "C", name: "設計師 C", tag: "行動", direction: "biz", lookingFor: "需要「行動」的公司" },
  { id: "D", name: "設計師 D", tag: "合作", direction: "life", lookingFor: "需要「合作」的公司" },
  { id: "E", name: "設計師 E", tag: "冒險", direction: "mystery", lookingFor: "需要「冒險」的公司" },
  { id: "F", name: "設計師 F", tag: "穩健", direction: "env", lookingFor: "需要「穩健」的公司" }
];
