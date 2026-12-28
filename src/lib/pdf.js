import { byCategory } from './analysis.js';
import { byDay } from './days.js';
import { CATEGORIES, categoryOf } from './categories.js';
import { dayTitle, money, shortDate, today } from './format.js';
import { listNames } from './names.js';
import { unitList } from './units.js';

// An iPhone or iPad may not open its print screen when asked, so there the app writes the PDF file itself.
// (An iPad says it is a Mac, but a Mac has no touch screen.)
export const makesOwnPdf = ({ userAgent, maxTouchPoints } = navigator) =>
  /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

/** The report as a list of parts, from the top: a title, headings, and rows with smaller lines under them. */
export function reportParts({ group, bal, plan, people, rows, name, together = {}, net }) {
  const cash = (v) => money(v, group.currency);
  const side = (id) => (together[id] ? listNames(together[id].map(name)) : name(id));
  const stands = (v) => (v > 0 ? `gets ${cash(v)}` : v < 0 ? `owes ${cash(-v)}` : 'settled');
  const history = [...rows].reverse(); // oldest first
  const expenses = history.filter((e) => e.type === 'expense');
  const payments = history.filter((e) => e.type === 'payment');
  const total = expenses.reduce((t, e) => t + e.amount, 0);
  const [first, last] = [history[0]?.date, history.at(-1)?.date];
  const row = (left, right = '', ...under) => ({ type: 'row', left, right, under });
  const head = (left, right = '') => ({ type: 'head', left, right });
  const paidBy = (e) => (e.payers ? listNames(Object.entries(e.payers).map(([id, v]) => `${name(id)} paid ${cash(v)}`)) : `${name(e.paidBy)} paid`);
  return [
    { type: 'title', left: group.name },
    ...(first ? [row(first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`)] : []),
    row('Total spent', cash(total)),
    head('Each person'),
    ...Object.entries(people).map(([id, p]) => row(name(id), together[id] ? 'settles together' : stands(bal[id]),
      [`Paid ${cash(p.paid)}`, `share ${cash(p.share)}`, p.sent && `paid back ${cash(p.sent)}`, p.received && `received ${cash(p.received)}`]
        .filter(Boolean).join(', '))),
    ...(unitList(together).length ? [head('Settling together'), ...unitList(together).map((unit) => row(side(unit[0]), stands(net[unit[0]])))] : []),
    head('Who pays whom'),
    ...(plan.length ? plan.map((p) => row(`${side(p.from)} ${together[p.from] ? 'pay' : 'pays'} ${side(p.to)}`, cash(p.amount))) : [row('Everyone is settled up.')]),
    ...(expenses.length ? [
      head('Where the money went'),
      ...byCategory(expenses).map(({ key, value }) => row(CATEGORIES[key][0], cash(value))),
      ...byDay(expenses).flatMap((day) => [
        head(dayTitle(day.date), cash(day.total)),
        ...day.rows.map((e) => row(e.desc, cash(e.amount), `${CATEGORIES[categoryOf(e)][0]}, ${paidBy(e)}`,
          `Split: ${Object.entries(e.splits).map(([id, v]) => `${name(id)} ${cash(v)}`).join(', ')}`)),
      ]),
    ] : []),
    ...(payments.length ? [head('Payments'), ...payments.map((e) => row(`${name(e.paidBy)} paid ${name(Object.keys(e.splits)[0])}`, cash(e.amount), shortDate(e.date)))] : []),
    row('', '', `Made with EvenUp on ${shortDate(today())}`),
  ];
}

// An A4 sheet at 150 dots to the inch.
const [W, H, EDGE] = [1240, 1754, 90];
const STYLES = { title: [600, 52], head: [600, 32], row: [400, 26], under: [400, 21] };

/** Text broken into lines that fit. A word wider than the line is cut. */
export function wrap(text, width, measure) {
  const lines = [''];
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (measure(joined) <= width) { lines[lines.length - 1] = joined; continue; }
    if (lines.at(-1)) lines.push('');
    for (const letter of word) {
      if (lines.at(-1) && measure(lines.at(-1) + letter) > width) lines.push('');
      lines[lines.length - 1] += letter;
    }
  }
  return lines;
}

/** Draws the parts on as many sheets as they need, and gives each sheet as a JPEG. */
function drawSheets(parts) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const sheets = [];
  let y;
  const blank = () => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';
    y = EDGE;
  };
  const finish = () => sheets.push(canvas.toDataURL('image/jpeg', 0.92));
  const use = (style) => {
    const [weight, size] = STYLES[style];
    ctx.font = `${weight} ${size}px Barlow, system-ui, sans-serif`;
    return Math.round(size * 1.35);
  };
  const measure = (text) => ctx.measureText(text).width;
  const room = (height) => { if (y + height > H - EDGE) { finish(); blank(); } };

  blank();
  for (const part of parts) {
    const style = part.type;
    const gap = style === 'head' ? 30 : 0;
    const line = use(style);
    const rightWidth = part.right ? measure(part.right) : 0;
    const left = wrap(part.left, W - 2 * EDGE - (rightWidth ? rightWidth + 30 : 0), measure);
    use('under');
    const under = (part.under ?? []).flatMap((text) => wrap(text, W - 2 * EDGE, measure));
    const height = gap + (part.left || part.right ? left.length * line : 0) + under.length * use('under') + 14;
    // A heading goes to the next sheet if nothing would fit under it.
    room(style === 'head' ? height + 90 : height);
    y += gap;
    use(style);
    ctx.fillStyle = '#14383b';
    if (part.left || part.right) {
      ctx.textAlign = 'right';
      ctx.fillText(part.right ?? '', W - EDGE, y);
      ctx.textAlign = 'left';
      for (const text of left) { room(line); use(style); ctx.fillStyle = '#14383b'; ctx.fillText(text, EDGE, y); y += line; }
    }
    for (const text of under) {
      const small = use('under');
      room(small);
      use('under');
      ctx.fillStyle = '#56696b';
      ctx.textAlign = 'left';
      ctx.fillText(text, EDGE, y);
      y += small;
    }
    y += 14;
    if (style === 'head') { ctx.fillStyle = '#14383b'; ctx.fillRect(EDGE, y - 8, W - 2 * EDGE, 2); }
  }
  finish();
  return sheets;
}

/** A PDF with one picture filling each A4 page. `pictures` are JPEG files as bytes, all `width` by `height` dots. */
export function pdfOfPictures(pictures, width = W, height = H) {
  const chunks = [];
  const offsets = [];
  let size = 0;
  const put = (data) => {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    chunks.push(bytes);
    size += bytes.length;
  };
  const object = (id, ...body) => {
    offsets[id] = size;
    put(`${id} 0 obj\n`);
    body.forEach(put);
    put('\nendobj\n');
  };
  const page = (i) => 3 + i * 3; // each page takes three: the page, what it draws and the picture
  put('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pictures.length} /Kids [${pictures.map((_, i) => `${page(i)} 0 R`).join(' ')}] >>`);
  pictures.forEach((jpeg, i) => {
    const id = page(i);
    const draw = 'q 595 0 0 842 0 0 cm /P Do Q';
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
  });
  const table = size;
  const count = offsets.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) put(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}

/** The group's report as a PDF file. Made all at once, so the browser still counts it as part of the tap. */
export const reportPdf = (facts) =>
  pdfOfPictures(drawSheets(reportParts(facts)).map((url) => Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))));
