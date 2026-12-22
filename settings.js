// Who can see a room, who can come in, and what they may do there.
// These are only saved for now. Nothing here locks anything until a server checks it.
export const SETTINGS = {
  see: { name: 'Who can see it', options: { nobody: 'Nobody', invited: 'People I invite', everyone: 'Everyone' } },
  enter: { name: 'Who can come in', options: { invite: 'With my invitation', knock: 'If I let them in', pay: 'If they pay', anyone: 'Anyone' } },
  fee: { name: 'Entry fee', when: (s) => s.enter === 'pay', options: { 0.01: '0.01 ZEC', 0.05: '0.05 ZEC', 0.1: '0.1 ZEC', 0.5: '0.5 ZEC' }, first: '0.05' },
  open: { name: 'When it is open', options: { host: 'When I’m there', hours: 'At set hours', always: 'Always' } },
  guests: { name: 'Most guests', options: { 1: '1', 5: '5', 20: '20', 120: '120' } },
  can: { name: 'Guests may', many: true, options: { talk: 'Talk', tv: 'Use the TV', move: 'Move things', build: 'Build' }, first: ['talk'] },
  record: { name: 'Recording', options: { never: 'Never', agreed: 'If everyone agrees' } },
  ai: { name: 'AI in the room', options: { never: 'Never', agreed: 'If everyone agrees' } },
  age: { name: 'Who it is for', options: { adults: 'Adults only', class: 'Supervised class' } },
};
const clock = (h) => `${String(h).padStart(2, '0')}:00`, hour = (v, or) => (Number.isInteger(v) && v >= 0 && v < 24 ? v : or);

// Fills in anything missing or damaged with the most private choice, which is always listed first.
export function cleanSettings(s) {
  const out = {}; s = s && typeof s === 'object' ? s : {};
  for (const [k, q] of Object.entries(SETTINGS)) {
    const names = Object.keys(q.options), first = q.first ?? names[0];
    if (q.many) out[k] = Array.isArray(s[k]) ? names.filter((n) => s[k].includes(n)) : [...first]; else out[k] = names.includes(String(s[k])) ? String(s[k]) : k === 'fee' ? first : k === 'guests' ? '1' : first;
  }
  out.from = hour(s.from, 18); out.to = hour(s.to, 22); if (out.age === 'class' && out.enter === 'anyone') out.enter = 'invite'; return out;
}
// Changes one thing. Returns the new settings, and a note if something else had to change with it.
export function change(old, key, value) {
  const s = cleanSettings(old); let note = '';
  if (key === 'from' || key === 'to') s[key] = (s[key] + 1) % 24;
  else if (SETTINGS[key]?.many) s[key] = s[key].includes(value) ? s[key].filter((v) => v !== value) : [...s[key], value];
  else if (SETTINGS[key]) s[key] = value;
  if (s.age === 'class' && s.enter === 'anyone') { if (key === 'age') { s.enter = 'invite'; note = 'A supervised class cannot be open to anyone, so people now need your invitation.'; } else return { settings: cleanSettings(old), note: 'A supervised class cannot be open to anyone. Choose Adults only first.' }; }
  return { settings: cleanSettings(s), note };
}
export function choices(s) { // the buttons to show
  const out = [];
  for (const [k, q] of Object.entries(SETTINGS)) {
    if (q.when && !q.when(s)) continue;
    const names = k === 'fee' ? Object.keys(q.options).sort((a, b) => a - b) : Object.keys(q.options);
    for (const n of names) out.push({ id: `set:${k}=${n}`, group: q.name, label: q.options[n], words: true, on: q.many ? s[k].includes(n) : s[k] === n });
    if (k === 'open' && s.open === 'hours') out.push({ id: 'set:from=+', group: 'Hours (press for an hour later)', label: `Opens ${clock(s.from)}`, words: true, on: false }, { id: 'set:to=+', group: 'Hours (press for an hour later)', label: `Closes ${clock(s.to)}`, words: true, on: false });
  }
  return out;
}
export function summary(s) {
  const see = { nobody: 'Hidden from everyone', invited: 'Seen only by people you invite', everyone: 'Listed for everyone to see' }[s.see];
  const enter = { invite: 'invitation needed', knock: 'you let people in', pay: `${s.fee} ZEC to come in`, anyone: s.see === 'nobody' ? 'open to anyone with its link' : 'open to anyone' }[s.enter];
  return `${see}; ${enter}.`;
}
export const NOT_YET = 'Not active yet: nobody can visit until there is a server, so these choices are only saved.';
