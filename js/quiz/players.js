/** 一輪只讓最早加入的人操作；其他人是觀眾。 */
export function activePlayer(players) {
  if (!players || !players.length) return null;
  const sorted = [...players].sort((a, b) => {
    const byTime = String(a.joined_at || "").localeCompare(String(b.joined_at || ""));
    if (byTime !== 0) return byTime;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  return sorted[0] || null;
}
