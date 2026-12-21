/**
 * 用 vendor/qrcode.min.js（全域 qrcode）畫出 QR code 的 SVG 字串。
 *
 * 只回傳字串、不碰 DOM，頁面再自行塞進容器。
 */
export function renderQrSvg(text, cellSize = 8, margin = 2) {
  const factory = typeof window !== "undefined" ? window.qrcode : null;
  if (typeof factory !== "function") return "";
  const qr = factory(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount() + margin * 2;
  const size = count * cellSize;
  let path = "";
  for (let row = 0; row < qr.getModuleCount(); row += 1) {
    for (let col = 0; col < qr.getModuleCount(); col += 1) {
      if (qr.isDark(row, col)) {
        path += `M${(col + margin) * cellSize} ${(row + margin) * cellSize}h${cellSize}v${cellSize}h-${cellSize}z`;
      }
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code">` +
    `<rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
  );
}
