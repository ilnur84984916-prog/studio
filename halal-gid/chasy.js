/* «Открыто / закрыто» по времени Грузии (UTC+4), с учётом дней недели из текста режима работы */
const Chasy = (() => {
  const D = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const days = s => { // «пн–вт», «пн и чт», «вс» → [1,2]
    const out = [];
    s.toLowerCase().replace(/(вс|пн|вт|ср|чт|пт|сб)(?:\s*[–-]\s*(вс|пн|вт|ср|чт|пт|сб))?/g, (_, a, b) => {
      let i = D.indexOf(a); out.push(i); if (b) while (i !== D.indexOf(b)) { i = (i + 1) % 7; out.push(i); } });
    return out;
  };
  const min = (h, m) => +h * 60 + +m;
  /* → null (не знаем) или 7 дней: [от, до] | 'closed' | null */
  function week(h) {
    if (!h) return null;
    if (/круглосуточ/i.test(h)) return '24';
    const w = Array(7).fill(null);
    const m = h.match(/(\d{1,2}):(\d{2})\s*(?:[–-]|до)\s*~?(\d{1,2}):(\d{2})/);
    if (m) {
      const a = min(m[1], m[2]); let b = min(m[3], m[4]); if (b <= a) b += 1440;
      const only = h.slice(0, m.index).match(/[а-я]{2}\s*[–-]\s*[а-я]{2}\s*$/i), set = only ? days(only[0]) : [0, 1, 2, 3, 4, 5, 6];
      set.forEach(d => w[d] = [a, b]);
      const ex = h.match(/\(([^)]*?)\s+с\s+(\d{1,2}):(\d{2})\)/);
      if (ex) days(ex[1]).forEach(d => w[d] = [min(ex[2], ex[3]), b]);
    }
    const off = h.match(/закрыт[оа]?\s+([а-я ,–-]+)/i) || h.match(/((?:пн|вт|ср|чт|пт|сб|вс)[а-я ,–-]*?)\s+выходн/i);
    if (off) days(off[1]).forEach(d => w[d] = 'closed');
    return w.some(Boolean) ? w : null;
  }
  const hm = x => { x %= 1440; return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
  function now(date) { const g = new Date((date || new Date()).getTime() + 4 * 3600e3); return { d: g.getUTCDay(), t: g.getUTCHours() * 60 + g.getUTCMinutes() }; }
  /* → {s:'open'|'soon'|'closed'|'', txt} */
  function state(h, date) {
    const w = week(h); if (!w) return { s: '', txt: '' };
    if (w === '24') return { s: 'open', txt: 'открыто' };
    const { d, t } = now(date), y = w[(d + 6) % 7], x = w[d];
    const cur = Array.isArray(y) && t < y[1] - 1440 ? y[1] - 1440 : Array.isArray(x) && t >= x[0] && t < x[1] ? x[1] : null;
    if (cur !== null) return cur - t <= 45 ? { s: 'soon', txt: `закроется в ${hm(cur)}` } : { s: 'open', txt: `открыто до ${hm(cur)}` };
    if (x === null) return { s: '', txt: '' };
    if (Array.isArray(x) && t < x[0]) return { s: 'closed', txt: `закрыто, откроется в ${hm(x[0])}` };
    const n = w[(d + 1) % 7];
    return { s: 'closed', txt: x === 'closed' ? 'сегодня выходной' : Array.isArray(n) ? `закрыто до завтра, ${hm(n[0])}` : 'закрыто' };
  }
  return { state, week, now };
})();
if (typeof module !== 'undefined') module.exports = Chasy;
