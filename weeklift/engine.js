export const uid = () => crypto.randomUUID();
export const today = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
};
export const atDate = key => new Date(key + 'T12:00:00');
export const dateKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export const addDays = (date, n) => { const copy = new Date(date); copy.setDate(copy.getDate() + n); return copy; };
export const monday = date => addDays(date, -((date.getDay() + 6) % 7));
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const mins = (n, period = '') => {
  const [h, m = 0] = String(n).split(':').map(Number);
  return (period ? h % 12 + (period.toLowerCase() === 'pm' ? 12 : 0) : h) * 60 + m;
};
export const clock = n => (Math.floor(n / 60) % 12 || 12) + ':' + String(n % 60).padStart(2, '0') + (n >= 720 ? ' PM' : ' AM');
const dayPattern = /\b(?:(next|this)\s+)?(sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?)\b/i;
const monthPattern = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i;
const monthNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
export function findDate(text, base = today()) {
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const month = text.match(monthPattern);
  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (iso || month || slash) {
    let [year, m, d] = iso ? iso.slice(1).map(Number) : [Number(month?.[3] || slash?.[3] || base.getFullYear()), month ? monthNames.indexOf(month[1].slice(0, 3).toLowerCase()) + 1 : Number(slash[1]), Number(month?.[2] || slash[2])];
    if (year < 100) year += 2000;
    let candidate = new Date(year, m - 1, d, 12);
    if (candidate.getMonth() !== m - 1 || candidate.getDate() !== d) return null;
    if (!iso && !month?.[3] && !slash?.[3] && (base - candidate) / 86400000 > 120) candidate = new Date(year + 1, m - 1, d, 12);
    return {date: dateKey(candidate), match: (iso || month || slash)[0]};
  }
  const relative = text.match(/\b(today|tomorrow)\b/i);
  if (relative) return {date: dateKey(addDays(base, relative[1].toLowerCase() === 'today' ? 0 : 1)), match: relative[0]};
  const day = text.match(dayPattern);
  if (!day) return null;
  const index = weekdays.findIndex(d => d.toLowerCase().startsWith(day[2].slice(0, 3).toLowerCase()));
  const delta = day[1]?.toLowerCase() === 'next' ? addDays(monday(base), 7 + (index + 6) % 7) : addDays(monday(base), (index + 6) % 7);
  return {date: dateKey(delta), match: day[0]};
}
const timePattern = '(\\d{1,2}(?::\\d{2})?)\\s*(am|pm)?';
export function timeRange(text) {
  const range = text.match(new RegExp('(?:^|\\s)' + timePattern + '\\s*(?:–|—|-|to)\\s*' + timePattern + '(?=\\s|$|[.,;)])', 'i'));
  if (range) {
    let start = mins(range[1], range[2] || range[4]), end = mins(range[3], range[4] || range[2]);
    if (!range[2] && range[4] && end < start) start -= 720;
    if (start >= 0 && end > start && end <= 1440) return {start, end};
  }
  const single = text.match(/\b(?:(?:at|by)\s+)?(\d{1,2}(?::\d{2})?)\s*(am|pm)\b|\b(?:at|by)\s+(\d{1,2}:\d{2})\b/i);
  if (single) {
    const start = mins(single[1] || single[3], single[2]);
    if (start >= 0 && start < 1440) return {start};
  }
  if (/\bmorning\b/i.test(text)) return {start: 540, end: 720};
  if (/\bafternoon\b/i.test(text)) return {start: 720, end: 1020};
  if (/\bevening\b/i.test(text)) return {start: 1020, end: 1200};
  return {};
}
const estimate = kind => kind === 'exam' ? 180 : 90;
const units = {one:1,two:2,three:3,four:4,five:5,six:6,half:.5};
export function duration(text) {
  const m = text.match(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|half)\s*(more\s+|extra\s+)?(h(?:ours?|rs?)?\b|m(?:in(?:utes?)?)?\b)/i);
  return m ? Math.min(2400, Math.max(15, Math.round((Number(m[1]) || units[m[1].toLowerCase()]) * (m[3].toLowerCase()[0] === 'h' ? 60 : 1)))) : null;
}
export function textEntries(text) {
  const entries = [];
  const lines = text.replace(/\r/g,'').replace(/;\s*|\.\s+(?=[A-Z])|,?\s+and\s+(?=(?:I(?:['’]m|\s+(?:have|am))|busy|unavailable|(?:a |an |the )?\w+\s+(?:exam|quiz|assignment))\b)/gi, '\n').split('\n').map(x => x.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dated = findDate(line);
    const busy = /\b(busy|unavailable|out of town|work shift)\b/i.test(line);
    const fixed = busy || /\b(meet(?:ing)?|appointment|office hours|lecture|class|lab session|exhibition|conference|workshop|concert|event|talk|seminar|festival)\b/i.test(line) && !/\b(due|deadline|exam|quiz|reading|syllabus)\b/i.test(line);
    const relevant = /\b(?:assignment|homework|exam|quiz|midterm|final|essay|project|reading|problem set|report|presentation|deliverable|submit|due|deadline|worksheet|review|draft|study|complete|finish|write|prep|chapter|syllabus)\b/i.test(line);
    if (!fixed && !relevant && !dated) continue;
    if (!fixed && !dated && lines[i+1] && /^(?:due|deadline|date)\b/i.test(lines[i+1]) && findDate(lines[i+1])) {
      entries.push(...textEntries(line + ' ' + lines[++i]));
      continue;
    }
    if (!relevant && !fixed && /^(?:week|date|due|deadline|posted|updated|published|today|tomorrow)\b/i.test(line)) continue;
    if (!relevant && !fixed && !line.replace(dated?.match || '', '').replace(/[\s,\-–:]/g,'')) continue;
    const kind = fixed ? busy ? 'busy' : /\b(class|lecture|lab session)\b/i.test(line) ? 'class' : 'meeting' : /\b(exam|quiz|midterm|final exam)\b/i.test(line) ? 'exam' : 'assignment';
    const range = timeRange(line);
    const courseMatch = line.match(/^(PIX|UCRE|IxDF|HAII|HCI|CS\s*\d+|[0-9]{2}-[0-9]{3})\b/i);
    const course = courseMatch ? courseMatch[0].toUpperCase() : '';
    let title = line.replace(/^[-*•\d.)\s]+(?=[A-Za-z])/,'').replace(/^(?:I\s+(?:also\s+)?have|I(?:['’]m| am)|there is|please add|add|schedule)\s+/i,'');
    if (dated) {
      const pos = title.toLowerCase().indexOf(dated.match.toLowerCase());
      if (pos >= 0) title = (title.slice(0,pos).replace(/\s*(?:is\s+due(?:\s+on)?|due(?:\s+on)?|on|by|deadline|[-–:])\s*$/i,'') + (pos < 2 ? ' ' + title.slice(pos + dated.match.length).replace(/^[\s,–:-]+/,'') : '')).trim();
    }
    title = title.replace(/^(?:a|an|the)\s+/i,'').replace(/\s+(?:due|deadline)\s*[:\-]?\s*$/i,'').trim();
    if (/^(assignment|assignments|due|deadline|syllabus|week|exam schedule|schedule|course syllabus|project|upcoming deadlines|today[’']s study plan)[\s:.]*$/i.test(title)) continue;
    if (busy) title = 'Busy';
    if (title.length < 3) continue;
    title = title[0].toUpperCase() + title.slice(1, 140);
    if (fixed) {
      if (!dated) { entries.push({issue: 'Add a date for “' + title + '”.'}); continue; }
      if (range.start === undefined && !busy) { entries.push({issue: 'Add a time for “' + title + '”.'}); continue; }
      const start = range.start ?? 540;
      entries.push({id:uid(), title, kind, course, date:dated.date, start, end: Math.min(1440, range.end ?? (busy && range.start === undefined ? 1200 : start + 60))});
    } else {
      entries.push({id:uid(), title, kind, course, date:dated?.date || '', start:range.start ?? null, ...(kind==='exam' && range.end ? {examMinutes:range.end-range.start} : {}), minutes:duration(line) ?? estimate(kind), estimated:!duration(line)});
    }
  }
  return entries;
}
const norm = s => s.toLowerCase().replace(/\W/g,'');
export function mergeEntries(data, batch) {
  const next = structuredClone(data);
  const found = {assignment:0,exam:0,meeting:0,class:0,busy:0,duplicate:0};
  for (const item of batch.filter(i => !i.issue)) {
    const list = item.minutes ? next.tasks : next.events;
    const duplicate = list.find(old => norm(old.title) === norm(item.title) && (!old.date || !item.date || old.date === item.date) && (item.minutes || old.start === item.start));
    if (duplicate) {
      if (!duplicate.date && item.date) { duplicate.date = item.date; duplicate.start = item.start; }
      if (duplicate.estimated && item.estimated === false) { duplicate.minutes = item.minutes; duplicate.estimated = false; }
      if (!duplicate.shortTitle && item.shortTitle) duplicate.shortTitle = item.shortTitle;
      if (!duplicate.steps?.length && item.steps?.length) duplicate.steps = item.steps;
      found.duplicate++;
      continue;
    }
    const workload = item.estimated && item.course && next.tasks.filter(task => task.estimated === false && task.course.toLowerCase() === item.course.toLowerCase() && task.kind === item.kind);
    const minutes = workload?.length ? Math.round(workload.reduce((sum, task) => sum + task.minutes, 0) / workload.length / 15) * 15 : item.minutes;
    list.push(item.minutes ? {...item,minutes} : item);
    found[item.kind]++;
  }
  return {next,found};
}
function shortProjectTitle(task) {
  const title = task.shortTitle || task.title
    .replace(/^Module\s+\d+\s*\|\s*/i, '')
    .replace(/^Deliverable\s+[\w.-]+\s*:\s*/i, '')
    .replace(/\s*[[(]team[)\]]\s*$/i, '');
  return title.length <= 36 ? title : title.slice(0, 37).replace(/\s+\S*$/, '') + '…';
}

function nameSessions(task, sessions, already) {
  const shortTitle = shortProjectTitle(task);
  const steps = (task.steps || []).filter(step => step.title);
  const weights = steps.map(step => step.minutes || 30);
  const total = weights.reduce((sum, minutes) => sum + minutes, 0);
  let progress = already;
  let previousStep = -1;
  for (const [index, session] of sessions.entries()) {
    const minutes = session.end - session.start;
    const position = (progress + minutes / 2) / task.minutes * total;
    let boundary = 0;
    const naturalStep = weights.findIndex(weight => (boundary += weight) >= position);
    const canUseDistinctSteps = steps.length >= sessions.length && already === 0;
    const stepIndex = canUseDistinctSteps
      ? Math.min(Math.max(previousStep + 1, naturalStep), steps.length - (sessions.length - index))
      : Math.max(0, naturalStep);
    previousStep = stepIndex;
    const fallback = task.kind === 'exam'
      ? ['Review key topics', 'Practice questions', 'Review weak spots']
      : ['Outline the work', 'Develop the draft', 'Review and finalize'];
    session.focus = steps[stepIndex]?.title || (sessions.length === 1
      ? (task.kind === 'exam' ? 'Review & practice' : 'Work on assignment')
      : fallback[Math.round(index * 2 / (sessions.length - 1))]);
    progress += minutes;
  }
  for (const [index, session] of sessions.entries()) {
    const repeats = sessions.filter(block => block.focus === session.focus).length;
    const part = repeats > 1 ? ' (' + sessions.slice(0, index + 1).filter(block => block.focus === session.focus).length + '/' + repeats + ')' : '';
    session.title = session.focus + part + ' · ' + shortTitle;
  }
}

function studyWindows(day, limit, alertFloor, occupied) {
  const windows = [];
  for (const [open, close] of [[540, Math.min(720, limit)], [780, limit]]) {
    let start = Math.max(open, alertFloor);
    for (const block of occupied) {
      if (block.end + 15 <= start) continue;
      if (block.start - 15 >= close) break;
      if (block.start - 15 > start) windows.push({day, start, end: block.start - 15});
      start = Math.max(start, Math.ceil((block.end + 15) / 15) * 15);
      if (start >= close) break;
    }
    if (start < close) windows.push({day, start, end:close});
  }
  return windows;
}

export function plan(data, week, now = new Date(), options = {}) {
  const startOfWeek = dateKey(week), endOfWeek = dateKey(addDays(week, 6)), current = dateKey(now);
  const days = Array.from({length:7}, (_,i) => dateKey(addDays(week, i))).filter(day => day >= current);
  const before = data.sessions.filter(block => block.manual || options.preserveSessions || block.date < startOfWeek || block.date > endOfWeek || block.date < current || (block.date === current && block.start <= now.getHours() * 60 + now.getMinutes()));
  const timedExams = data.tasks.filter(t => t.kind === 'exam' && !t.done && t.date && t.start != null).map(t => ({date:t.date,start:t.start,end:Math.min(1440,t.start+(t.examMinutes||60))}));
  const occupied = [...data.events, ...timedExams, ...before], generated = [], pending = [];
  const queue = data.tasks.filter(t => (!options.taskIds || options.taskIds.includes(t.id)) && !t.done && (!t.date || t.date >= current)).sort((a,b) => (a.date || '9999').localeCompare(b.date || '9999') || (Number(b.kind === 'exam') - Number(a.kind === 'exam')));
  for (const task of queue) {
    const already = before.filter(s => s.taskId === task.id && s.date <= endOfWeek).reduce((sum,s) => sum + s.end-s.start,0);
    let remaining = Math.max(0,task.minutes-already);
    const sessions = [];
    const eligibleDays = days.filter(day => !task.date || day <= task.date);
    const dependencyPending = (task.dependsOn || []).some(id => pending.some(p => p.taskId === id));
    while (remaining && !dependencyPending) {
      const target = Math.min(150, Math.ceil(remaining / Math.ceil(remaining / 150) / 15) * 15);
      const windows = eligibleDays.flatMap(day => {
        const limit = task.date === day && task.start != null ? Math.min(1140, task.start - 15) : 1140;
        const alertFloor = day === current ? Math.ceil((now.getHours() * 60 + now.getMinutes() + 15) / 15) * 15 : 0;
        const blocks = [...occupied, ...generated].filter(block => block.date === day).sort((a,b) => a.start - b.start);
        const budget = 180 - [...before, ...generated].filter(block => block.date === day).reduce((sum,block) => sum + block.end - block.start, 0);
        return studyWindows(day, limit, alertFloor, blocks).map(window => ({
          ...window, length: Math.min(window.end - window.start, budget, target, remaining)
        })).filter(window => window.length >= Math.min(30, remaining));
      });
      const preferred = Math.min(target, remaining);
      const slot = windows.find(window => window.length === preferred)
        || windows.reduce((best, window) => !best || window.length > best.length ? window : best, null);
      if (!slot) break;
      const block = {id:uid(),taskId:task.id,course:task.course,kind:'study',date:slot.day,start:slot.start,end:slot.start+slot.length};
      sessions.push(block);
      generated.push(block);
      remaining -= slot.length;
    }
    sessions.sort((a,b) => a.date.localeCompare(b.date) || a.start - b.start);
    const compacted = [];
    for (const session of sessions) {
      const previous = compacted.at(-1);
      const length = session.end - session.start;
      if (previous && previous.date === session.date && session.start - previous.end === 15
          && previous.end - previous.start + length <= 150) {
        previous.end += length;
        generated.splice(generated.indexOf(session), 1);
      } else {
        compacted.push(session);
      }
    }
    nameSessions(task, compacted, already);
    if (remaining) pending.push({taskId:task.id,title:task.title,minutes:remaining});
  }
  const conflicts = options.preserveSessions ? [...data.events,...timedExams].filter(event => before.some(session => session.date === event.date && session.start < event.end && session.end > event.start)) : [];
  return {sessions:[...before,...generated], generated, pending, conflicts};
}
