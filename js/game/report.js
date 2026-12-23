// 最終報告：大螢幕與手機共用同一份 DOM 結構，樣式再依寬度調整。
import { DIRECTIONS } from "./data.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function addRow(list, label, value) {
  const row = node("div", "game-report__row");
  row.append(node("dt", "game-report__label", label), node("dd", "game-report__value", value));
  list.append(row);
}

function directionName(id) {
  const found = DIRECTIONS.find((item) => item.id === id);
  return found ? found.name : id || "—";
}

export function renderFinalReport(container, profile) {
  container.replaceChildren();
  if (!profile) {
    container.append(node("p", "quiz-hint", "這一輪沒有完成，沒有可顯示的報告。"));
    return;
  }

  const article = node("article", "game-report");

  const head = node("header", "game-report__head");
  head.append(node("p", "quiz-eyebrow", "FOUNDER REPORT"));
  head.append(node("h3", "game-report__company", profile.companyName));
  article.append(head);

  const info = node("dl", "game-report__info");
  addRow(info, "創業方向", profile.direction ? profile.direction.name : "—");
  addRow(info, "核心理念", profile.philosophy ? profile.philosophy.name : "—");
  addRow(info, "初始身分", profile.identity ? profile.identity.name : "—");
  article.append(info);

  const maxCount = Math.max(1, ...profile.tags.map((tag) => tag.count));
  const tags = node("section", "game-report__tags");
  tags.append(node("h4", "game-report__subheading", "公司體質"));
  for (const tag of profile.tags) {
    const row = node("div", "game-tag");
    if (tag.name === profile.topTag.name) row.classList.add("game-tag--top");
    if (tag.name === profile.bottomTag.name) row.classList.add("game-tag--bottom");

    const label = node("span", "game-tag__label", tag.name);
    const track = node("span", "game-tag__track");
    const fill = node("span", "game-tag__fill");
    fill.style.width = `${Math.round((tag.count / maxCount) * 100)}%`;
    track.append(fill);
    row.append(label, track, node("span", "game-tag__count", String(tag.count)));
    tags.append(row);
  }
  article.append(tags);

  const profileText = node("section", "game-report__profile");
  profileText.append(node("h4", "game-report__subheading", "公司說明"));
  profileText.append(
    node(
      "p",
      "game-report__line",
      `你的公司最強的是「${profile.topTag.name}」：${profile.strength}`
    )
  );
  profileText.append(
    node(
      "p",
      "game-report__line",
      `最缺的是「${profile.bottomTag.name}」：${profile.gap} 你需要的是：${profile.need}。`
    )
  );
  article.append(profileText);

  const match = node("section", "game-report__match");
  match.append(node("p", "quiz-eyebrow", "MATCH"));
  match.append(node("h3", "game-report__designer", profile.designer.name));
  match.append(
    node(
      "p",
      "game-report__designer-tag",
      `${profile.designer.tag} · ${directionName(profile.designer.direction)}`
    )
  );
  match.append(node("p", "game-report__reason", profile.matchReason));

  const mutual = node("dl", "game-report__info game-report__mutual");
  addRow(mutual, "你的公司需要", profile.bottomTag.name);
  addRow(
    mutual,
    "設計師正在找",
    profile.designer.lookingFor || `需要「${profile.designer.tag}」的公司`
  );
  match.append(mutual);

  match.append(node("p", "game-report__cta", "兩邊都選了對方，去掃設計師的 NFC 名片吧。"));
  article.append(match);

  if (profile.importantEvents.length) {
    const events = node("section", "game-report__events");
    events.append(node("h4", "game-report__subheading", "你的選擇留下了這些事"));
    const list = node("ol", "game-report__event-list");
    for (const event of profile.importantEvents) {
      const item = node("li", "game-report__event");
      item.append(node("span", "game-report__event-number", event.number || "—"));
      item.append(node("span", "game-report__event-title", event.title || ""));
      list.append(item);
    }
    events.append(list);
    article.append(events);
  }

  container.append(article);
}
