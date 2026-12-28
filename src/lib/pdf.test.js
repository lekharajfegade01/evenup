import { describe, expect, it } from 'vitest';
import { balances, personTotals, settlePlan } from './money.js';
import { makesOwnPdf, pdfOfPictures, reportParts, wrap } from './pdf.js';

const people = { a: 'Ravi', b: 'सैम' };
const entries = [{ type: 'expense', desc: 'Hotel', amount: 90000, paidBy: 'a', splits: { a: 45000, b: 45000 }, mode: 'equal', date: '2026-12-20' }];
const bal = balances(Object.keys(people), entries);
const facts = { group: { name: 'Goa', currency: 'INR' }, bal, plan: settlePlan(bal), people: personTotals(Object.keys(people), entries), rows: entries, name: (id) => people[id] };

describe('the PDF file', () => {
  it('holds the same sums as the report on screen', () => {
    const parts = reportParts(facts);
    expect(parts[0]).toMatchObject({ type: 'title', left: 'Goa' });
    expect(parts[1].items).toEqual([['Total spent', '₹900'], ['Expenses', '1'], ['People', '2']]);
    expect(parts).toContainEqual({ type: 'row', left: 'सैम pays Ravi', right: '₹450', under: [] });
    expect(parts).toContainEqual({ type: 'row', left: 'Ravi', right: 'gets ₹450', under: ['Paid ₹900, share ₹450'], tone: 'plus' });
    expect(parts.find((p) => p.type === 'bar')).toMatchObject({ right: '₹900', size: 1 });
  });

  it('breaks long text between words, and cuts a word that is too long by itself', () => {
    const letters = (t) => t.length;
    expect(wrap('one two three', 7, letters)).toEqual(['one two', 'three']);
    expect(wrap('abcdefgh ij', 3, letters)).toEqual(['abc', 'def', 'gh', 'ij']);
  });

  it('points at every object where it really starts', async () => {
    const text = new TextDecoder('latin1').decode(await pdfOfPictures([new Uint8Array([255, 216, 255]), new Uint8Array([255, 217])]).arrayBuffer());
    const table = Number(text.match(/startxref\n(\d+)/)[1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(8);
    offsets.forEach((at, i) => expect(text.slice(at).startsWith(`${i + 1} 0 obj`)).toBe(true));
    expect(text).toContain('/Count 2');
  });

  it('is made by the app only on an iPhone or iPad', () => {
    expect(makesOwnPdf({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 })).toBe(true);
    expect(makesOwnPdf({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5 })).toBe(true);
    expect(makesOwnPdf({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 0 })).toBe(false);
    expect(makesOwnPdf({ userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 })).toBe(false);
  });
});
