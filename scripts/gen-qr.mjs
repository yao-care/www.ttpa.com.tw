// 產生報名 QR Code 圖檔（自託管）。
//
// 為什麼要自己產：原站（Google Sites 內嵌 HTML）的 QR 是即時外連 api.qrserver.com 產生的，
// 而本站設計守門禁止外部 CDN／外連圖片（見 CLAUDE.md 設計規範 4、內容規範「圖片一律自託管」）。
// QR 的內容就是報名表單網址本身，用同一個網址在本地產生，掃出來的結果與原站完全相同。
//
// 用法：node scripts/gen-qr.mjs        （產生下方 TARGETS 全部）
//       node scripts/gen-qr.mjs --check（只驗證現有檔案是否與設定相符，不覆寫）
//
// 報名網址若變更，改這裡再重跑，不要手動換圖——這裡是單一真實來源。
import QRCode from 'qrcode';
import { existsSync, readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

const TARGETS = [
  {
    // .source/23-event-ai-platform.md:35（原站 img alt="08/22 報名 QR Code"）
    out: 'public/img/qr-ai-platform-0822.png',
    data: 'https://docs.google.com/forms/d/e/1FAIpQLSebNvAixSpqjfn1wiaeKQ-HAtnmbUgSqwJQgAvi7hPvWr-BbQ/viewform',
    label: 'AI 醫藥科技媒合平台 08/22 二部曲報名',
  },
];

// 原站 size=160x160；這裡輸出 480px（3x）讓高解析螢幕與實際掃描都清晰，顯示尺寸由 CSS 控制。
const OPTS = { width: 480, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } };

// 產完一定回頭解碼驗證——「有產生圖檔」不等於「掃得出正確網址」，
// 錯的 QR 在畫面上看起來跟對的一模一樣，只能靠解碼證明。
function decode(file) {
  const png = PNG.sync.read(readFileSync(file));
  const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return r ? r.data : null;
}

const checkOnly = process.argv.includes('--check');
let failed = 0;

for (const t of TARGETS) {
  if (!checkOnly) await QRCode.toFile(t.out, t.data, OPTS);

  if (!existsSync(t.out)) {
    console.log(`✗ ${t.out} 不存在（請跑 node scripts/gen-qr.mjs）`);
    failed += 1;
    continue;
  }
  const got = decode(t.out);
  if (got === t.data) {
    console.log(`✓ ${t.out}　←　${t.label}\n    解碼驗證通過：${got}`);
  } else {
    console.log(`✗ ${t.out} 解碼結果與設定不符\n    期望：${t.data}\n    實得：${got ?? '(解不出來)'}`);
    failed += 1;
  }
}

if (failed > 0) process.exit(1);
