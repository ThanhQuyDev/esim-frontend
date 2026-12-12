// Tìm câu tiếng Việt của trang tài liệu API chưa có bản tiếng Anh.
// Chạy: node scripts/check-api-docs-en.mjs (thoát mã 1 khi còn câu sót)
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';

const dir = fileURLToPath(new URL('../public/api-docs/', import.meta.url));
const window = {};
for (const f of ['data.js', 'en.js']) new Function('window', readFileSync(dir + f, 'utf8'))(window);

const dict = window.ESIM_API_DOCS_EN;
const BLOCK = /(<\/?(?:p|ul|ol|li|table|thead|tbody|tr|td|th|h3|h4|div|dl|dt|dd|pre)\b[^>]*>|\n)/;
const VI = /[À-ɏẠ-ỹ]/;
const missing = new Set();

const walk = (v) => {
  if (typeof v === 'string') {
    for (const part of v.split(BLOCK)) {
      const t = part.trim();
      if (t && VI.test(t) && !(t in dict)) missing.add(t);
    }
  } else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === 'object')
    for (const k of Object.keys(v)) {
      const sample = k === 'json' || k === 'bodyExample' || (k === 'body' && !Array.isArray(v[k]));
      if (!sample) walk(v[k]);
    }
};
walk(window.ESIM_API_DOCS);
for (const m of readFileSync(dir + 'app.js', 'utf8').matchAll(/\btr\('([^']+)'\)/g)) if (!(m[1] in dict)) missing.add(m[1]);

for (const m of missing) console.log('THIẾU:', m);
console.log(`${Object.keys(dict).length} câu đã dịch, thiếu ${missing.size}`);
process.exit(missing.size ? 1 : 0);
