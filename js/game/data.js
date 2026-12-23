// 開業模擬：遊戲內容的總入口。
import stage1 from "./events.stage1.js";
import stage2 from "./events.stage2.js";
import stage3 from "./events.stage3.js";
import stage4 from "./events.stage4.js";

export const EVENTS = {
  ...stage1,
  ...stage2,
  ...stage3,
  ...stage4
};

export { TAGS } from "./content.js";
export { DIRECTIONS, PHILOSOPHIES, IDENTITIES, STAGES } from "./data.setup.js";

export const GAME_TITLE = "ID CARD 開業模擬";
