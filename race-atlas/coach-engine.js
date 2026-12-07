export const QUOTES = [
  { q: 'No human is limited.', a: 'Eliud Kipchoge' },
  { q: 'The miracle isn\u2019t that I finished. The miracle is that I had the courage to start.', a: 'John Bingham' },
  { q: 'If you want to run, run a mile. If you want to experience a different life, run a marathon.', a: 'Emil Z\u00e1topek' },
  { q: 'To give anything less than your best is to sacrifice the gift.', a: 'Steve Prefontaine' },
  { q: 'If you are losing faith in human nature, go out and watch a marathon.', a: 'Kathrine Switzer' },
  { q: 'Only the disciplined ones in life are free.', a: 'Eliud Kipchoge' },
  { q: 'Run when you can, walk if you have to, crawl if you must; just never give up.', a: 'Dean Karnazes' },
  { q: 'Anything is possible.', a: 'IRONMAN finish line' }
];
export const POINTS = { rest: 5, mobility: 5, easy: 10, cross: 12, strength: 15, steady: 15, hard: 25, long: 30, 'race-sim': 30 };
export const LEVELS = [[0, 'Rookie'], [300, 'Contender'], [1000, 'Racer'], [2500, 'Finisher'], [5000, 'Legend']];
export const MIN_WEEKS = { '5K': 4, '10K': 6, 'Half Marathon': 8, 'Marathon': 12, 'Ultra': 16, 'Backyard Ultra': 16, 'IRONMAN 70.3': 12, 'IRONMAN 140.6': 20, 'HYROX': 8 };
export const BEST_KM = { '5K': 5, '10K': 10, 'Half marathon': 21.0975, 'Marathon': 42.195 };

export const parseT = s => { if (!s) return null; const p = String(s).trim().split(':').map(Number); if (p.some(isNaN)) return null; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null; };
export const fmtT = s => { if (s == null || !isFinite(s)) return '\u2014'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const cutoffSec = c => { const m = String(c || '').match(/(\d+(?:\.\d+)?)\s*h\s*(\d+)?/); return m ? (+m[1]) * 3600 + (m[2] ? +m[2] * 60 : 0) : null; };
export const isRun = cat => ['5K', '10K', 'Half Marathon', 'Marathon', 'Ultra'].includes(cat);

export function paces(p) {
  const d = BEST_KM[p.bestDist] || 5, t = parseT(p.bestTime);
  if (!t) return null;
  const t5 = t * Math.pow(5 / d, 1.06), k = t5 / 5;
  const f = x => fmtT(k * x) + '/km';
  return { interval: f(1.0), tempo: f(1.08), steady: f(1.15), easy: f(1.28), long: f(1.32), t5 };
}

export function project(p, r, qualityDone) {
  const t = parseT(p.bestTime), d = BEST_KM[p.bestDist] || 5;
  if (!t || !r.km || !isRun(r.cat)) return null;
  let T = t * Math.pow(r.km / d, r.km > 42.3 ? 1.1 : 1.06);
  const wk = +p.weeklyKm || 0;
  if (r.km >= 42) T *= wk < 30 ? 1.08 : wk < 50 ? 1.04 : 1;
  const gain = 1 - 0.002 * Math.min(qualityDone || 0, 25);
  return { start: T, now: T * gain };
}

export function verify(entry, cat, today) {
  const out = [], days = entry.date ? Math.round((new Date(entry.date + 'T00:00:00') - today) / 864e5) : null;
  if (cat) out.push({ s: 'ok', t: 'Found in the Race Atlas', d: cat.name + ' \u00b7 ' + [cat.city, cat.country].filter(Boolean).join(', ') });
  else out.push({ s: 'warn', t: 'Not in our race database yet', d: 'We\u2019ll train you for it and check the details with the organiser.' });
  if (!entry.date) out.push({ s: 'err', t: 'Race date missing', d: 'Add the date so we can count the weeks.' });
  else if (cat && cat.date && cat.date !== entry.date) out.push({ s: 'warn', t: 'Date differs from the official calendar', d: 'Official date: ' + cat.date + '. You entered ' + entry.date + '.' });
  else if (cat && cat.date) out.push({ s: 'ok', t: 'Date matches the official calendar', d: cat.status });
  else if (cat) out.push({ s: 'warn', t: 'Official date not published yet', d: 'Typical window: ' + cat.window + '. Confirm on the race site.' });
  if (days != null) {
    if (days < 0) out.push({ s: 'err', t: 'This race date has passed', d: 'Pick the next edition.' });
    else {
      const need = MIN_WEEKS[entry.cat] || 8, wk = Math.floor(days / 7);
      out.push(wk >= need ? { s: 'ok', t: wk + ' weeks to prepare', d: 'Enough for a full build (we recommend ' + need + '+ for this distance).' } : { s: 'warn', t: 'Short build: ' + wk + ' weeks', d: 'We recommend ' + need + '+. Your plan will focus on sharpening and a smart taper.' });
    }
  }
  const g = parseT(entry.goal), c = cutoffSec(cat && cat.cutoff);
  if (g && c) out.push(g < c ? { s: 'ok', t: 'Goal is inside the cutoff', d: 'Goal ' + fmtT(g) + ' vs cutoff ' + cat.cutoff + '.' } : { s: 'err', t: 'Goal is beyond the cutoff', d: 'Cutoff is ' + cat.cutoff + '. Set a goal under it.' });
  else if (!g) out.push({ s: 'warn', t: 'No goal time yet', d: 'We\u2019ll suggest one from your stats.' });
  return out;
}

const S = (day, type, title, minutes, outdoor, indoor) => ({ day, type, title, minutes, outdoor, indoor });
function template(cat, pc) {
  const P = pc || { interval: '5K pace', tempo: 'threshold', steady: 'steady', easy: 'easy', long: 'easy' };
  if (/IRONMAN/.test(cat)) return [
    S('Mon', 'rest', 'Recovery + mobility', 20, { desc: 'Walk and mobility.', ex: ['15 min walk', 'Hip and thoracic mobility, 10 min'] }, { desc: 'Mobility in the gym.', ex: ['Foam roll 10 min', 'Hip flexor and T-spine mobility'] }),
    S('Tue', 'hard', 'Swim CSS intervals', 60, { desc: 'Open-water if safe, with a buddy.', ex: ['400 m easy', '8 \u00d7 100 m at CSS, 15 s rest', 'Sighting every 6 strokes', '200 m easy'] }, { desc: 'Pool session.', ex: ['400 m warm-up', '10 \u00d7 100 m at CSS, 15 s rest', '4 \u00d7 50 m drill', '200 m cool-down'] }),
    S('Wed', 'steady', 'Bike sweet-spot', 75, { desc: 'Rolling road ride.', ex: ['15 min easy', '3 \u00d7 12 min at 88\u201393% FTP, 5 min easy', 'Cadence 85\u201395'] }, { desc: 'Smart trainer.', ex: ['15 min easy', '3 \u00d7 12 min at 88\u201393% FTP', '60\u201390 g carbs/h practice'] }),
    S('Thu', 'steady', 'Run tempo + strength', 60, { desc: 'Tempo run.', ex: ['15 min easy', '20 min at ' + P.tempo, '10 min easy', 'Bodyweight: squats, lunges, planks'] }, { desc: 'Treadmill + gym.', ex: ['Treadmill 20 min at ' + P.tempo + ', 1% incline', 'Goblet squat 3\u00d710', 'Romanian deadlift 3\u00d78', 'Calf raises 3\u00d715'] }),
    S('Fri', 'easy', 'Easy swim technique', 40, { desc: 'Relaxed swim.', ex: ['1,500 m easy with drills'] }, { desc: 'Pool technique.', ex: ['Catch-up drill', 'Pull buoy 4 \u00d7 200 m'] }),
    S('Sat', 'long', 'Long ride + brick run', 180, { desc: 'Long outdoor ride, then run off the bike.', ex: ['2.5\u20133 h ride at endurance', 'Practise race fuelling', '20 min run at race effort'] }, { desc: 'Trainer long ride + treadmill brick.', ex: ['2 h trainer endurance', '20 min treadmill at race effort'] }),
    S('Sun', 'long', 'Long run', 90, { desc: 'Long easy run.', ex: ['75\u201390 min at ' + P.long, 'Gel every 30 min'] }, { desc: 'Treadmill long run.', ex: ['75 min at ' + P.long + ', 1% incline'] })
  ];
  if (cat === 'HYROX') return [
    S('Mon', 'rest', 'Recovery + mobility', 20, { desc: 'Easy walk.', ex: ['20 min walk', 'Hip and ankle mobility'] }, { desc: 'Mobility.', ex: ['Foam roll', 'Couch stretch, 90/90 hips'] }),
    S('Tue', 'hard', 'Compromised running', 60, { desc: 'Run + station substitutes in a park.', ex: ['8 \u00d7 (1 km at race pace + 20 walking lunges)', '30 s burpee broad jumps after rounds 4 and 8'] }, { desc: 'Treadmill + stations.', ex: ['4 rounds: 1 km run + 25 m sled push', '1 km run + 25 m sled pull', '1 km run + 50 wall balls'] }),
    S('Wed', 'strength', 'Strength for stations', 50, { desc: 'Bodyweight + carries.', ex: ['Sandbag or backpack carry 4 \u00d7 100 m', 'Push-ups 4\u00d712', 'Bulgarian split squats 3\u00d710'] }, { desc: 'Gym strength.', ex: ['Back squat 4\u00d76', 'Deadlift 4\u00d75', 'Farmers carry 4 \u00d7 50 m', 'Row 4 \u00d7 250 m hard'] }),
    S('Thu', 'easy', 'Easy run', 40, { desc: 'Conversational.', ex: ['40 min at ' + P.easy] }, { desc: 'Treadmill.', ex: ['40 min at ' + P.easy] }),
    S('Fri', 'hard', 'Engine: SkiErg + row', 45, { desc: 'Hill repeats.', ex: ['10 \u00d7 60 s uphill hard, walk down'] }, { desc: 'Erg intervals.', ex: ['5 \u00d7 (500 m SkiErg + 500 m row), 2 min rest'] }),
    S('Sat', 'race-sim', 'Half simulation', 60, { desc: 'Outdoor race-sim.', ex: ['4 \u00d7 1 km at race pace', 'Lunges, burpees, carries between'] }, { desc: 'Half HYROX sim.', ex: ['4 runs + SkiErg, sled push, sled pull, burpee broad jumps at race weight'] }),
    S('Sun', 'long', 'Long aerobic run', 60, { desc: 'Long easy run.', ex: ['60 min at ' + P.long] }, { desc: 'Treadmill.', ex: ['60 min at ' + P.long] })
  ];
  const ultra = /Ultra/.test(cat);
  return [
    S('Mon', 'rest', 'Rest + mobility', 20, { desc: 'Walk and stretch.', ex: ['20 min walk', 'Hip and calf mobility'] }, { desc: 'Mobility.', ex: ['Foam roll 10 min', 'Hip flexor and hamstring mobility'] }),
    S('Tue', 'hard', ultra ? 'Hill repeats' : 'Intervals', 55, { desc: ultra ? 'Find a 4\u20136% hill.' : 'Track or flat road.', ex: ultra ? ['15 min easy', '8 \u00d7 2 min uphill hard, jog down', '10 min easy'] : ['15 min easy', '6 \u00d7 800 m at ' + P.interval + ', 400 m jog', '10 min easy'] }, { desc: 'Treadmill.', ex: ultra ? ['8 \u00d7 2 min at 8% incline, hard', '2 min flat jog between'] : ['6 \u00d7 3 min at ' + P.interval + ', 1% incline', '2 min jog between'] }),
    S('Wed', 'strength', 'Easy run + strength', 50, { desc: 'Easy run then bodyweight circuit.', ex: ['30 min at ' + P.easy, 'Squats 3\u00d715', 'Lunges 3\u00d712', 'Single-leg calf raises 3\u00d715', 'Plank 3 \u00d7 45 s'] }, { desc: 'Gym strength.', ex: ['Goblet squat 3\u00d710', 'Romanian deadlift 3\u00d78', 'Step-ups 3\u00d710', 'Calf raises 3\u00d715', 'Dead bugs 3\u00d712'] }),
    S('Thu', 'steady', 'Tempo', 50, { desc: 'Sustained threshold.', ex: ['15 min easy', '20 min at ' + P.tempo, '10 min easy'] }, { desc: 'Treadmill tempo.', ex: ['20 min at ' + P.tempo + ', 1% incline'] }),
    S('Fri', 'cross', 'Easy cross-training', 40, { desc: 'Bike or swim, easy.', ex: ['40 min easy ride or swim'] }, { desc: 'Low-impact cardio.', ex: ['40 min elliptical, bike or rower, easy'] }),
    S('Sat', 'easy', 'Easy + strides', 40, { desc: 'Relaxed run.', ex: ['35 min at ' + P.easy, '6 \u00d7 20 s strides'] }, { desc: 'Treadmill.', ex: ['35 min easy', '6 \u00d7 20 s fast'] }),
    S('Sun', 'long', ultra ? 'Long trail run' : 'Long run', ultra ? 150 : 90, { desc: ultra ? 'Time on feet on race-like terrain.' : 'Long run, race-day fuel.', ex: [(ultra ? '2.5 h' : '75\u201395 min') + ' at ' + P.long, 'Gel or food every 30\u201340 min', 'Last 15 min at steady'] }, { desc: 'Treadmill long run.', ex: ['75 min at ' + P.long + ', vary incline 1\u20134%'] })
  ];
}

export function phases(days) {
  const w = Math.max(1, Math.ceil(days / 7)), taper = w >= 8 ? 2 : 1, peak = Math.max(1, Math.round(w * 0.15)), build = Math.max(1, Math.round(w * 0.35));
  const base = Math.max(0, w - taper - peak - build);
  return [['Base', base, 'Aerobic engine, form and consistency.'], ['Build', build, 'Race-specific sessions and longer long runs.'], ['Peak', peak, 'Hardest weeks. Race-pace work and fuel rehearsal.'], ['Taper', taper, 'Cut volume, keep intensity, arrive fresh.']].filter(p => p[1] > 0).map(([name, weeks, focus]) => ({ name, weeks, focus }));
}

export function fallbackPlan(p, r, days) {
  const pc = paces(p);
  return { source: 'built-in', summary: 'A ' + Math.ceil(days / 7) + '-week plan for ' + r.name + ', built around ' + (p.where === 'Gym' ? 'gym sessions' : p.where === 'Outdoor' ? 'outdoor sessions' : 'both gym and outdoor options') + '.', phases: phases(days), week: template(r.cat, pc), raceDay: ['Start 10\u201315 s/km slower than goal pace for the first 5 km.', 'Fuel on schedule from the first aid station, before you feel you need it.', 'Nothing new on race day: shoes, kit, breakfast and gels all tested.', 'Break the last third into small targets. Run the mile you\u2019re in.'], coachNote: 'Show up, stack the days, and let the plan do its work.' };
}

export function prompt(p, r, days) {
  const pc = paces(p);
  return `Athlete: age ${p.age}, ${p.sex}, ${p.weight} kg, experience ${p.level}. Best recent effort: ${p.bestDist} in ${p.bestTime}. Weekly running ${p.weeklyKm} km. ${p.sessions} sessions/week. Prefers ${p.where}. Long-session day: ${p.longDay}. Notes/injuries: ${p.notes || 'none'}.
${pc ? `Derived paces: interval ${pc.interval}, tempo ${pc.tempo}, easy ${pc.easy}, long ${pc.long}.` : ''}
Race: ${r.name} (${r.cat}, ${r.km || '?'} km) on ${r.date}, ${days} days away. Terrain: ${r.terrain || 'n/a'}. Elevation: ${r.elev || 'n/a'}. Conditions: ${r.cond || 'n/a'}. Goal: ${r.goal || 'none set'}.
Return ONLY JSON: {"summary": string (2 sentences, motivating), "phases":[{"name":string,"weeks":int,"focus":string}] (weeks sum to ${Math.ceil(days / 7)}), "week":[7 items Mon..Sun: {"day":"Mon","type":"rest|easy|steady|hard|long|strength|cross|race-sim","title":string,"minutes":int,"outdoor":{"desc":string,"ex":[3-5 short strings with paces/reps]},"indoor":{"desc":string,"ex":[3-5 short strings for a gym/treadmill]}}], "raceDay":[4 short race-day tactics], "coachNote": string (one punchy sentence)}. Put the long session on ${p.longDay}. Respect ${p.sessions} training days; others are rest/mobility.`;
}

export function parsePlan(txt) {
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { const j = JSON.parse(txt.slice(a, b + 1)); if (Array.isArray(j.week) && j.week.length === 7 && Array.isArray(j.phases)) { j.source = 'claude'; return j; } } catch (e) {}
  return null;
}
