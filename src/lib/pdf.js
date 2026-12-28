import { biggestOf, byCategory, overTime } from './analysis.js';
import { byDay } from './days.js';
import { CATEGORIES, categoryOf } from './categories.js';
import { dayTitle, money, shortDate, today, when } from './format.js';
import { SPLIT, listNames, paidByText } from './names.js';
import { unitList } from './units.js';

// An iPhone or iPad may not open its print screen when asked, so there the app writes the PDF file itself.
// (An iPad says it is a Mac, but a Mac has no touch screen.)
export const makesOwnPdf = ({ userAgent, maxTouchPoints } = navigator) =>
  /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

/** The report as a list of parts, from the top: a title, boxed totals, headings, bars, and rows with smaller lines under them. */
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
  const head = (left) => ({ type: 'head', left });
  const tone = (v) => (v > 0 ? 'plus' : v < 0 ? 'minus' : undefined);
  const spent = byCategory(expenses);
  const times = overTime(expenses).filter((t) => t.value);
  const most = Math.max(...times.map((t) => t.value));
  const paid = (e) => paidByText(e, name, cash);
  return [
    { type: 'title', left: group.name, under: first ? (first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`) : '' },
    { type: 'totals', items: [['Total spent', cash(total)], ['Expenses', String(expenses.length)], ['People', String(Object.keys(people).length)]] },
    head('Each person'),
    ...Object.entries(people).map(([id, p]) => ({
      ...row(name(id), together[id] ? 'settles together' : stands(bal[id]),
        [`Paid ${cash(p.paid)}`, `share ${cash(p.share)}`, p.sent && `paid back ${cash(p.sent)}`, p.received && `received ${cash(p.received)}`]
          .filter(Boolean).join(', ')),
      tone: together[id] ? undefined : tone(bal[id]),
    })),
    ...(unitList(together).length ? [head('Settling together'),
      ...unitList(together).map((unit) => ({ ...row(side(unit[0]), stands(net[unit[0]])), tone: tone(net[unit[0]]) }))] : []),
    head('Who pays whom'),
    ...(plan.length ? plan.map((p) => row(`${side(p.from)} ${together[p.from] ? 'pay' : 'pays'} ${side(p.to)}`, cash(p.amount))) : [row('Everyone is settled up.')]),
    ...(expenses.length ? [
      head('Where the money went'),
      ...spent.map(({ key, value }) => ({ type: 'bar', left: `${CATEGORIES[key][1]} ${CATEGORIES[key][0]}`, right: cash(value), size: value / spent[0].value })),
      head('When'),
      ...times.map((t) => ({ type: 'bar', left: when(t.key), right: cash(t.value), size: t.value / most })),
      ...(expenses.length > 1 ? [head('Biggest expenses'), ...biggestOf(expenses).map((e) => row(e.desc, cash(e.amount), `${shortDate(e.date)} • ${paid(e)}`))] : []),
      head('Day by day'),
      ...byDay(expenses).flatMap((day) => [
        { type: 'day', left: dayTitle(day.date), right: cash(day.total) },
        ...day.rows.map((e) => row(e.desc, cash(e.amount), CATEGORIES[categoryOf(e)][0], `${paid(e)} • ${SPLIT[e.mode]}`,
          `Shares: ${Object.entries(e.splits).map(([id, v]) => `${name(id)} ${cash(v)}`).join(', ')}`)),
      ]),
    ] : []),
    ...(payments.length ? [head('Payments'), ...payments.map((e) => row(`${name(e.paidBy)} paid ${name(Object.keys(e.splits)[0])}`, cash(e.amount), shortDate(e.date)))] : []),
    { type: 'note', left: `Made with EvenUp on ${shortDate(today())}` },
  ];
}

// An A4 sheet at 150 dots to the inch.
const [W, H, EDGE] = [1240, 1754, 80];
const INK = '#14383b';
const SOFT = '#5b7174';
const TEAL = '#2f696d';
const DEEP = '#143539';
const AMBER = '#f5b82e';
const PALE = '#eaf2f1';
const TONES = { plus: '#1d7a4c', minus: '#b4432f' };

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
function drawSheets(parts, logo) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const sheets = [];
  let y;
  const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px Barlow, system-ui, sans-serif`; };
  const measure = (text) => ctx.measureText(text).width;
  const write = (text, x, top, color = INK, align = 'left') => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, top);
  };
  // A filled rectangle with round corners.
  const box = (x, top, width, height, color, r = 14) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + r, top);
    ctx.arcTo(x + width, top, x + width, top + height, r);
    ctx.arcTo(x + width, top + height, x, top + height, r);
    ctx.arcTo(x, top + height, x, top, r);
    ctx.arcTo(x, top, x + width, top, r);
    ctx.fill();
  };
  const blank = () => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';
    y = EDGE;
  };
  const finish = () => {
    font(20);
    write(`${sheets.length + 1}`, W / 2, H - 50, SOFT, 'center');
    sheets.push(canvas.toDataURL('image/jpeg', 0.92));
  };
  const room = (height) => { if (y + height > H - EDGE) { finish(); blank(); } };

  blank();
  for (const part of parts) {
    if (part.type === 'title') {
      font(62, 600);
      const lines = wrap(part.left, W - 2 * EDGE - 180, measure);
      const height = Math.max(270, 130 + lines.length * 74);
      const shade = ctx.createLinearGradient(0, 0, 0, height);
      shade.addColorStop(0, TEAL);
      shade.addColorStop(1, DEEP);
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, W, height);
      ctx.fillStyle = AMBER;
      ctx.fillRect(0, height, W, 10);
      if (logo?.complete && logo.naturalWidth) ctx.drawImage(logo, W - EDGE - 130, 60, 130, 130);
      y = 62;
      font(62, 600);
      for (const text of lines) { write(text, EDGE, y, '#fff'); y += 74; }
      font(28);
      write(part.under, EDGE, y + 8, '#cfe0de');
      y = height + 45;
    } else if (part.type === 'totals') {
      const width = (W - 2 * EDGE - 40) / 3;
      part.items.forEach(([label, value], i) => {
        const x = EDGE + i * (width + 20);
        box(x, y, width, 130, PALE);
        font(22);
        write(label, x + width / 2, y + 24, SOFT, 'center');
        font(42, 600);
        write(value, x + width / 2, y + 60, INK, 'center');
      });
      y += 130;
    } else if (part.type === 'head') {
      room(190); // a heading goes to the next sheet if little would fit under it
      y += 34;
      box(EDGE, y + 4, 10, 36, AMBER, 4);
      font(34, 600);
      write(part.left, EDGE + 26, y);
      y += 62;
    } else if (part.type === 'day') {
      room(180);
      y += 10;
      box(EDGE, y, W - 2 * EDGE, 54, PALE, 10);
      font(26, 600);
      write(part.left, EDGE + 18, y + 12);
      write(part.right, W - EDGE - 18, y + 12, INK, 'right');
      y += 68;
    } else if (part.type === 'bar') {
      room(82);
      font(26);
      write(part.left, EDGE, y);
      font(26, 600);
      write(part.right, W - EDGE, y, INK, 'right');
      box(EDGE, y + 42, W - 2 * EDGE, 16, PALE, 8);
      box(EDGE, y + 42, Math.max(16, (W - 2 * EDGE) * part.size), 16, AMBER, 8);
      y += 80;
    } else if (part.type === 'note') {
      room(70);
      y += 30;
      font(21);
      write(part.left, W / 2, y, SOFT, 'center');
      y += 30;
    } else {
      font(26, 600);
      const rightWidth = part.right ? measure(part.right) : 0;
      font(26);
      const left = wrap(part.left, W - 2 * EDGE - (rightWidth ? rightWidth + 30 : 0), measure);
      font(21);
      const under = part.under.flatMap((text) => wrap(text, W - 2 * EDGE, measure));
      // Kept on one sheet, unless it is longer than a sheet.
      room(Math.min(left.length * 35 + under.length * 29 + 24, H - 2 * EDGE));
      font(26, 600);
      write(part.right, W - EDGE, y, TONES[part.tone] ?? INK, 'right');
      for (const text of left) { room(35); font(26); write(text, EDGE, y); y += 35; }
      for (const text of under) { room(29); font(21); write(text, EDGE, y, SOFT); y += 29; }
      ctx.fillStyle = '#dde7e6';
      ctx.fillRect(EDGE, y + 9, W - 2 * EDGE, 2);
      y += 24;
    }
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
export const reportPdf = (facts, logo) =>
  pdfOfPictures(drawSheets(reportParts(facts), logo).map((url) => Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))));
