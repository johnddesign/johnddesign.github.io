import {calendarLanes} from './calendar-layout.js';
import {matchTimeChange} from './calendar-request.js?v=delete-demo';
import {blockPalette,projectColors} from './colors.js?v=delete-demo';
import {ACCOUNT_LIMIT,REGISTRY_KEY,workspaceKey,loadAccounts,createAccount,deleteAccount,emptyWorkspace,rollSampleWeek} from './accounts.js?v=delete-demo';
import {today, atDate, addDays, dateKey, monday, weekdays, uid, clock, findDate, timeRange, duration, mergeEntries, plan} from './engine.js?v=delete-demo';
const getAIStatus=async()=>({ready:false});
const intake=async()=>{throw Error('Calendar demo only')}, cloudRequest=intake;
const localStorage=new Map();
localStorage.getItem=k=>localStorage.get(k)??null;
localStorage.setItem=(k,v)=>localStorage.set(k,v);
localStorage.removeItem=k=>localStorage.delete(k);

const $ = id => document.getElementById(id);
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const html = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let accountRegistry=loadAccounts(localStorage);
let key=workspaceKey(accountRegistry.active);
const nice = (date, options) => new Intl.DateTimeFormat('en-US',options).format(date);
const todayKey = () => dateKey(today());
function syncThemeButtons(){
  const current=document.documentElement.dataset.theme || 'light';
  document.querySelectorAll('[data-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===current)));
}
function closeSettings(){
  $('settings-panel').hidden=true;
  $('settings-button').setAttribute('aria-expanded','false');
}
$('settings-button').onclick=()=>{
  const opening=$('settings-panel').hidden;
  $('settings-panel').hidden=!opening;
  $('settings-button').setAttribute('aria-expanded',String(opening));
  syncThemeButtons();
  refreshAIStatus();
};
$('close-settings').onclick=closeSettings;
document.querySelectorAll('[data-theme-choice]').forEach(button=>button.onclick=()=>{
  document.documentElement.dataset.theme=button.dataset.themeChoice;
  try{localStorage.setItem('studyspace-theme',button.dataset.themeChoice);}catch{}
  syncThemeButtons();
  requestAnimationFrame(drawTaskLinks);
});
document.addEventListener('pointerdown',event=>{
  if(!event.target.closest('#settings-panel,#settings-button'))closeSettings();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeSettings();});
syncThemeButtons();
const category = {assignment:'Assignment',exam:'Exam',class:'Class',meeting:'Meeting',busy:'Busy',study:'Study session',deadline:'Deadline'};
let week = monday(today()), view = 'calendar', draft, files = [], detail, drag, toastTimer, busy=false;
let planLocked=false;
let drawerPanel = null, drawerTrigger, editMode = false, unlockedDeadline = '', sidebarExpanded = false;
const drawerPanels = {assistant:['assistant-pane','Planner assistant'],deadlines:['deadlines-pane','Upcoming deadlines']};
function openDrawer(panel, trigger) {
  if(panel==='assistant')return;
  if(panel === 'import') { openInput(); return; }
  drawerPanel = panel;
  requestAnimationFrame(updateNavPills);
  drawerTrigger = trigger || drawerTrigger;
  $('drawer').hidden = false;
  $('drawer-shade').hidden = false;
  $('drawer-title').textContent = drawerPanels[panel][1];
  for (const [name,[id]] of Object.entries(drawerPanels)) $(id).hidden = name !== panel;
  document.querySelectorAll('[data-panel]').forEach(button => button.setAttribute('aria-expanded', String(button.dataset.panel === panel)));
  if (panel === 'assistant') {
    $('chat').scrollTop = $('chat').scrollHeight;
    $('request').focus();
  } else $('close-drawer').focus();
}
function closeDrawer(restoreFocus = true) {
  if (!drawerPanel) return;
  drawerPanel = null;
  requestAnimationFrame(updateNavPills);
  $('drawer').hidden = true;
  $('drawer-shade').hidden = true;
  document.querySelectorAll('.drawer-button:not(#toggle-sidebar)').forEach(button => button.setAttribute('aria-expanded', 'false'));
  if (restoreFocus) drawerTrigger?.focus();
  drawerTrigger = null;
}
function focusProposal() {
  closeDrawer(false);
  closeInput();
  $('apply')?.focus();
}
$('toggle-sidebar').onclick = () => {
  sidebarExpanded = !sidebarExpanded;
  document.body.classList.toggle('sidebar-expanded',sidebarExpanded);
  $('toggle-sidebar').setAttribute('aria-expanded',String(sidebarExpanded));
  $('toggle-sidebar').setAttribute('aria-label',sidebarExpanded?'Collapse sidebar':'Open sidebar');
  $('toggle-sidebar').title=sidebarExpanded?'Collapse sidebar':'Open sidebar';
};
function openInput() {
  $('input-surface').hidden=false;
  $('input-space').classList.add('expanded');
  $('input-trigger').setAttribute('aria-expanded','true');
}
function closeInput() {
  $('input-space').classList.remove('expanded');
  $('input-surface').hidden=true;
  $('input-trigger').setAttribute('aria-expanded','false');
}
$('input-trigger').onpointerenter = e => { if(e.pointerType !== 'touch')openInput(); };
$('input-trigger').onclick = openInput;
$('input-trigger').ondragenter = e => {e.preventDefault();openInput();};
document.addEventListener('pointerdown',e => {
  if(!$('input-space').contains(e.target) && !busy)closeInput();
  if(!e.target.closest('.event[data-type="tasks"]')) {
    unlockedDeadline='';
    calendarGrid?.querySelectorAll('.deadline-unlocked').forEach(el=>el.classList.remove('deadline-unlocked'));
  }
});
$('input-space').addEventListener('dragover',e=>{e.preventDefault();openInput();});
$('input-space').addEventListener('drop',e=>{
  if($('compose').contains(e.target))return;
  e.preventDefault();openInput();acceptDrop(e.dataTransfer);
});
function setEditMode(value) {
  editMode=value;
  unlockedDeadline='';
  document.body.classList.toggle('edit-mode',value);
  $('edit-mode').setAttribute('aria-pressed',String(value));
  $('edit-mode').innerHTML=icon(value?'check':'edit')+'<span>'+(value?'Done editing':view==='tasks'?'Edit assignments':'Edit schedule')+'</span>';
  const motionEnd=performance.now()+500;
  const followLift=()=>{drawTaskLinks();if(performance.now()<motionEnd)requestAnimationFrame(followLift);};
  requestAnimationFrame(followLift);
  document.querySelectorAll('.deadline-unlocked').forEach(el=>el.classList.remove('deadline-unlocked'));
  $('new-block').hidden=!value;
}
$('edit-mode').onclick=()=>setEditMode(!editMode);
$('plan-lock').onclick=()=>{
  planLocked=!planLocked;
  $('plan-lock').setAttribute('aria-pressed',String(planLocked));
  $('plan-lock').innerHTML=icon(planLocked?'lock':'unlock');
  $('plan-lock').title=planLocked?'Existing study sessions are locked':'Allow the whole plan to be adjusted';
  if(draft?.intakeTaskIds)propose(draft.data,undefined,draft.intakeTaskIds);
};
$('drawer').addEventListener('click', e => {
  const button = e.target.closest('[data-open-panel]');
  if (button) openDrawer(button.dataset.openPanel);
});
document.querySelectorAll('[data-panel]').forEach(button => button.onclick = () => drawerPanel === button.dataset.panel ? closeDrawer() : openDrawer(button.dataset.panel, button));
$('close-drawer').onclick = () => closeDrawer();
$('drawer-shade').onclick = () => closeDrawer();
$('view-proposal').onclick = focusProposal;
document.addEventListener('keydown', e => {
  if(e.key==='Escape'){closeInput();unlockedDeadline='';calendarGrid.querySelectorAll('.deadline-unlocked').forEach(el=>el.classList.remove('deadline-unlocked'));}
  if (e.key === 'Escape' && drawerPanel && !$('detail').open && !$('reset-dialog').open) closeDrawer();
});
function seed() {
  const base = monday(today());
  const day = n => dateKey(addDays(base,n));
  const tasks = [
    {id:'pix',title:'Interactive prototype',course:'PIX',kind:'assignment',date:day(2),start:1020,minutes:180,estimated:true},
    {id:'ucre',title:'Interview synthesis',course:'UCRE',kind:'assignment',date:day(4),start:960,minutes:120,estimated:true},
    {id:'ixdf',title:'Interaction design exam',course:'IxDF',kind:'exam',date:day(4),start:660,minutes:120,estimated:true},
    {id:'haii',title:'Concept storyboard',course:'HAII',kind:'assignment',date:day(6),start:null,minutes:90,estimated:true}
  ];
  const events = [
    ['pix-class','PIX studio','PIX','class',0,600,690],['ucre-class','UCRE lecture','UCRE','class',1,540,630],
    ['seminar','Professional seminar','','class',2,600,690],['project','Project check-in','HAII','meeting',2,810,870],
    ['ixdf-class','IxDF studio','IxDF','class',3,630,720],['office-hours','Office hours','','meeting',4,840,900]
  ].map(([id,title,course,kind,d,start,end])=>({id,title,course,kind,date:day(d),start,end}));
  const sessions = [['pix',0,810,870],['pix',1,690,750],['pix',2,900,960],['ucre',1,900,960],['ucre',3,840,900],['ixdf',2,540,600],['ixdf',3,960,1020],['haii',4,930,990],['haii',5,660,690]].map(([taskId,d,start,end],i)=>{
    const {title,course}=tasks.find(t=>t.id===taskId);
    return {id:'sample-'+i,taskId,title,course,kind:'study',date:day(d),start,end};
  });
  return {tasks,events,sessions,sample:true,sampleWeek:dateKey(base),chat:[]};
}
function load() {
  const isAnna = accountRegistry.active === 'anna';
  let workspace;
  try { workspace = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!workspace) return isAnna ? seed() : emptyWorkspace();
  return isAnna && workspace.sample ? rollSampleWeek(workspace,dateKey(monday(today()))) : workspace;
}
let saved = load();
function persist() { try {localStorage.setItem(key,JSON.stringify(saved));localStorage.setItem(REGISTRY_KEY,JSON.stringify(accountRegistry));} catch { toast('This browser could not save your changes.'); } }
function toast(message) { clearTimeout(toastTimer); $('toast').textContent=message; $('toast').hidden=false; toastTimer=setTimeout(()=>$('toast').hidden=true,4000); }
function status(message='') { $('intake-status').textContent=message; $('intake-status').hidden=!message; }
function alertDraft(note) {
  const pending = draft.pending?.reduce((m,p)=>m+p.minutes,0) || 0;
  const count = draft.previewCount ?? draft.generated.length;
  $('proposal').hidden=false;
  $('proposal').innerHTML='<div class="proposal-text"><strong>Your weekly plan is ready</strong><span>'+html(note || count+' proposed study sessions')+(pending ? ' · '+Math.round(pending/60*10)/10+'h couldn’t fit' : '')+'</span></div><div class="proposal-actions"><button id="discard" class="icon" aria-label="Discard proposal" title="Discard proposal">'+icon('close')+'</button><button id="changes" class="quiet">Make changes</button><button id="apply" class="primary">'+icon('check')+'Apply plan</button></div>';
  if(draft.conflicts?.length){
    const warning=document.createElement('span');
    warning.className='plan-conflict';
    warning.textContent='A new commitment overlaps a locked study session. Unlock the plan to replan around it.';
    $('proposal').append(warning);
    $('apply').disabled=true;
  }
  $('apply').onclick=()=>{ const chat=saved.chat; saved={...draft.data,chat,sessions:draft.sessions}; draft=null; setEditMode(false); persist(); render(); toast('Plan applied'); };
  $('discard').onclick=()=>{draft=null; setEditMode(false); render(); toast('Proposal discarded');};
  $('changes').onclick=e=>openDrawer('assistant', e.currentTarget);
}
const active = () => draft ? {...draft.data,sessions:draft.sessions} : saved;
let gridStart=540, gridEnd=1140;
function renderCalendar(data) {
  const colorFor=projectColors(data);
  const calendarScroll=$('calendar-scroll');
  const scrollTop=calendarScroll.scrollTop, scrollLeft=calendarScroll.scrollLeft;
  const start = dateKey(week), finish = dateKey(addDays(week,6));
  const first = nice(week,{month:'long',day:'numeric'}), last = nice(addDays(week,6),{day:'numeric',...(week.getMonth() !== addDays(week,6).getMonth() ? {month:'long'} : {})});
  $('week-title').textContent=first+' – '+last+', '+addDays(week,6).getFullYear();
  const days = Array.from({length:7},(_,i)=>addDays(week,i));
  const schedule = [...data.sessions,...data.events].filter(e=>e.date>=start && e.date<=finish);
  data.tasks.filter(t=>!t.done && t.date>=start && t.date<=finish).forEach(t=>{
    const start=t.start ?? 1140;
    schedule.push({...t,kind:t.kind==='exam' ? 'exam':'deadline',start,end:Math.min(1440,start+(t.kind==='exam'&&t.start!==null?(t.examMinutes||60):30)),task:true});
  });
  const allBlocks=[...data.sessions,...data.events];
  const timedTasks=data.tasks.filter(task=>task.date && !task.done).map(task=>({start:task.start ?? 1140,end:Math.min(1440,(task.start ?? 1140)+(task.kind==='exam'?(task.examMinutes||60):30))}));
  gridStart=Math.min(540,...allBlocks.map(event=>Math.floor(event.start/60)*60),...timedTasks.map(task=>Math.floor(task.start/60)*60));
  gridEnd=Math.max(1200,...allBlocks.map(event=>Math.ceil(event.end/60)*60),...timedTasks.map(task=>Math.ceil(task.end/60)*60));
  let header='<div class="grid-head"><div>Local</div>';
  for(const day of days) header+='<div class="'+(dateKey(day)===todayKey()?'is-today':'')+'"><span class="weekday">'+nice(day,{weekday:'short'})+'</span><span class="daynum">'+day.getDate()+'</span></div>';
  let hours='';
  for(let time=gridStart;time<gridEnd;time+=60) hours+='<div class="hour">'+clock(time).replace(':00','')+'</div>';
  let grid='<div class="grid-body" style="min-height:calc(var(--cell)*'+((gridEnd-gridStart)/60)+')"><div class="hours">'+hours+'</div>';
  for(const day of days) {
    const date=dateKey(day);
    grid+='<div class="day '+(date===todayKey()?'is-today':'')+'" data-date="'+date+'">';
    for(const {item:e,left,width} of calendarLanes(schedule.filter(e=>e.date===date))) {
      const type = e.task ? 'tasks' : e.kind === 'study' ? 'sessions' : 'events';
      const resizable = e.kind !== 'deadline';
      const taskId = e.taskId || (e.task ? e.id : '');
      const label=e.task && data.tasks.find(t=>t.id===e.id)?.start == null ? (e.kind==='exam'?'Time unspecified':'Due date') : clock(e.start);
      const durationMinutes=e.end-e.start;
      const hours=Math.floor(durationMinutes/60), minutes=durationMinutes%60;
      const durationLabel=[hours?hours+'h':'',minutes?minutes+' min':''].filter(Boolean).join(' ');
      const displayLabel=e.task ? (e.kind==='exam'?'Exam · ':'Due · ')+label : type==='events'?clock(e.start)+' – '+clock(e.end):clock(e.start)+' · '+durationLabel;
      const hue=colorFor(e);
      const size=e.end-e.start < 25 ? ' compact micro' : e.end-e.start <= 35 ? ' compact' : '';
      grid+='<button class="event '+e.kind+size+(e.task?' deadline-marker':'')+(unlockedDeadline===e.id?' deadline-unlocked':'')+(draft?.generated.some(g=>g.id===e.id)?' draft':'')+'" data-id="'+html(e.id)+'" data-type="'+type+'" data-task="'+html(taskId)+'" data-placed="'+(e.placedAt||0)+'" data-start="'+e.start+'" data-end="'+e.end+'" style="--event-hue:'+hue+';left:calc('+left+'% + 3px);width:calc('+width+'% - 6px);top:calc(var(--cell)*'+((e.start-gridStart)/60)+' + 2px);height:calc(var(--cell)*'+((e.end-e.start)/60)+' - 3px)" title="'+html(e.title+' · '+label)+'"><strong>'+html(e.title)+'</strong><span class="event-time">'+html(displayLabel)+'</span><span class="event-handle grip" data-handle="move" title="Drag to move" aria-hidden="true"></span>'+(resizable?'<span class="event-handle start" data-handle="start" title="Drag to adjust start" aria-hidden="true"></span><span class="event-handle end" data-handle="end" title="Drag to adjust end" aria-hidden="true"></span>':'')+'</button>';
    }
    grid+='</div>';
  }
  hoveredTask = '';
  focusedTask = '';
  $('week-grid').innerHTML=header+'</div>'+grid+'<canvas class="task-links" aria-hidden="true"></canvas></div>';
  calendarScroll.scrollTop=scrollTop;
  calendarScroll.scrollLeft=scrollLeft;
  requestAnimationFrame(() => drawTaskLinks());
}
function effortLabel(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && hours + 'h', remainder && remainder + ' min'].filter(Boolean).join(' ') || '0 min';
}

function assignmentMeta(task) {
  const due = task.date ? nice(atDate(task.date),{month:'short',day:'numeric'}) + (task.start != null ? ' · ' + clock(task.start) : '') : 'No deadline';
  const level = task.minutes <= 60 ? 1 : task.minutes <= 120 ? 2 : task.minutes <= 240 ? 3 : 4;
  const bar = '<span class="effort-meter" role="img" aria-label="Workload '+level+' of 4" title="Workload '+level+' of 4">'+
    Array.from({length:4},(_,index)=>'<i'+(index<level?' class="filled"':'')+'></i>').join('')+'</span>';
  return '<span class="task-meta"><span class="task-due">'+html(task.done?'Complete · '+due:due)+'</span><span class="task-effort">'+
    html((task.estimated?'~':'')+effortLabel(task.minutes)) + bar + '</span></span>';
}
function renderLists(data){
  const upcoming=data.tasks.filter(t=>t.date>=todayKey() && !t.done).sort((a,b)=>a.date.localeCompare(b.date));
  $('deadlines').innerHTML=upcoming.slice(0,5).map(t=>'<button class="deadline-row" data-id="'+t.id+'" data-type="tasks"><span class="date-chip">'+nice(atDate(t.date),{month:'short'})+'<b>'+atDate(t.date).getDate()+'</b></span><span class="deadline-title"><strong>'+html(t.title)+'</strong><span>'+html([t.course,category[t.kind]].filter(Boolean).join(' · '))+'</span></span>'+icon('right')+'</button>').join('')||'<p class="empty">No upcoming deadlines</p><button class="quiet" data-open-panel="import">Add an assignment</button>';
  const colorFor=projectColors(data);
  $('tasks-list').innerHTML=[...data.tasks].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')).map(t=>'<button class="task-row" style="--event-hue:'+colorFor(t)+'" data-id="'+html(t.id)+'" data-type="tasks"><span><strong>'+html(t.title)+'</strong><small>'+html([t.course,category[t.kind]].filter(Boolean).join(' · '))+'</small></span>'+assignmentMeta(t)+'</button>').join('')||'<p class="empty">No assignments yet</p>';
}
function render(){
  const data=active();
  $('generate-label').textContent=(data.tasks.length || data.events.length || data.sessions.length)?'Update your plan':'Generate plan';
  $('edit-mode').hidden=false;
  $('new-block').hidden=!editMode;
  document.body.classList.toggle('empty-workspace',!data.tasks.length&&!data.events.length&&!data.sessions.length);
  $('input-trigger').querySelector('span').textContent=(!data.tasks.length&&!data.events.length&&!data.sessions.length)?'Drop anything here':'Add to your week';
  renderAccounts();
  document.body.classList.toggle('calendar-page',view==='calendar');
  $('calendar-view').hidden=view!=='calendar'; $('tasks-view').hidden=view!=='tasks';
  $('page-heading').textContent=view==='calendar'?'Weekly planner':'Assignments';
  $('edit-mode').querySelector('span').textContent=editMode?'Done editing':view==='calendar'?'Edit schedule':'Edit assignments';
  document.querySelectorAll('.nav[data-view]').forEach(btn=>{btn.classList.toggle('active',btn.dataset.view===view); if(btn.dataset.view===view)btn.setAttribute('aria-current','page'); else btn.removeAttribute('aria-current');});
  $('workspace-switch').hidden=!saved.sample;
  $('workspace-mode').textContent=saved.sample?'Sample schedule':'Personal schedule';
  $('proposal').hidden=!draft;
  $('view-proposal').hidden=!draft;
  if(draft) alertDraft(draft.note);
  renderCalendar(data); renderLists(data);
  requestAnimationFrame(updateNavPills);
}
function switchView(next) {view=next;setEditMode(editMode);render();}
function chat(role,message) {
  saved.chat=[...saved.chat,{role,message}].slice(-24);
  persist(); renderChat();
}
function renderChat(){
  $('chat').innerHTML=saved.chat.length ? saved.chat.map(m=>'<div class="message '+m.role+'">'+html(m.message)+'</div>').join('') : '<div class="welcome">What would you like to change this week?</div>';
  $('suggestions').hidden=!!saved.chat.length;
  $('chat').scrollTop=$('chat').scrollHeight;
}
function propose(data,note,intakeTaskIds) {
  const options=planLocked && intakeTaskIds ? {preserveSessions:true,taskIds:intakeTaskIds} : {};
  const result=plan(data,week,new Date(),options);
  draft={...result,data,note,intakeTaskIds};
  setEditMode(true);
  switchView('calendar');
  return result;
}
function readableSummary(found){
  const labels={assignment:'assignment',exam:'exam',class:'class',meeting:'meeting',busy:'busy block'};
  const list=Object.entries(labels).filter(([k])=>found[k]).map(([k,label])=>found[k]+' '+(k==='class'&&found[k]>1?'classes':label+(found[k]>1?'s':'')));
  return list.length ? 'Found '+new Intl.ListFormat('en-US').format(list)+'.' : 'No new assignments or events found.';
}
$('intake').onsubmit=async(event)=>{
  event.preventDefault();
  if(busy) return;
  const raw=$('source').value.trim(), queued=[...files];
  if(!raw&&!queued.length){
    if(!active().tasks.some(t=>!t.done)){status('Add an assignment or exam to generate a plan.');$('source').focus();return;}
    propose(active(),undefined,[]);focusProposal();return;
  }
  busy=true; $('generate').disabled=true;
  try {
    const result=await intake(raw,queued,status);
    const prior=active();
    const {next,found}=mergeEntries(prior,result.entries);
    const intakeTaskIds=next.tasks.filter(task=>!prior.tasks.some(old=>old.id===task.id)).map(task=>task.id);
    const notes=[readableSummary(found),...(found.duplicate?[found.duplicate+' duplicate'+(found.duplicate===1?'':'s')+' merged.']:[]),...result.warnings].join('\n');
    status(notes);
    if(result.entries.length){
      if($('source').value.trim()===raw) $('source').value='';
      files=files.filter(f=>!queued.includes(f)); renderFiles();
      const current=monday(today());
      if(dateKey(week)<dateKey(current)) week=current;
      const preview=propose(next,undefined,intakeTaskIds);
      chat('assistant',readableSummary(found)+' '+(preview.generated.length ? 'I’ve placed '+preview.generated.length+' study sessions in your preview.':'Your calendar preview is ready.'));
      if(!result.warnings.length) {
        if(drawerPanel === 'import' || !drawerPanel) focusProposal();
        toast(readableSummary(found));
      }
    }
  } catch(error) { status('Could not process these inputs. '+error.message); }
  finally { busy=false; $('generate').disabled=false; }
};
function findTask(request, data) {
  const matches=data.tasks.filter(t=>!t.done).map(t=>{
    const lower=request.toLowerCase();
    const words=t.title.toLowerCase().split(/\W+/).filter(word=>word.length>=4);
    const course=t.course && new RegExp('(?:^|\\W)'+t.course.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|\\W)','i').test(lower);
    return {t,score:lower.includes(t.title.toLowerCase()) ? 100 : words.filter(w=>lower.includes(w)).length*4+(course?2:0)};
  }).filter(a=>a.score).sort((a,b)=>b.score-a.score);
  if(matches.length>1 && matches[0].score===matches[1].score) return {choices:matches.filter(m=>m.score===matches[0].score).map(m=>m.t.title)};
  return {task:matches[0]?.t};
}
function moveBlock(block,date,start,end=start+block.end-block.start,{manual=false,placedAt}={}) {
  const source=active();
  const item=source.tasks.find(t=>t.id===block.taskId);
  if(start<0||end>1440||end<=start) return 'That session needs to fit within one day.';
  if(item?.date && (date>item.date || date===item.date && item.start!==null && end>item.start)) return 'That would put the session after its deadline.';
  if(!manual && ([...source.events,...source.sessions].some(e=>e.id!==block.id&&e.date===date&&start<e.end&&end>e.start) || source.tasks.some(t=>t.kind==='exam'&&!t.done&&t.date===date&&t.start!=null&&start<t.start+(t.examMinutes||60)&&end>t.start))) return 'That time overlaps another calendar block.';
  const data=structuredClone(source);
  const moved={...block,date,start,end,...(manual?{manual:true,placedAt}:{})};
  data.sessions=data.sessions.map(s=>s.id===block.id?moved:s);
  draft={data,sessions:data.sessions,generated:[...(draft?.generated||[]).filter(s=>s.id!==moved.id),moved],pending:draft?.pending||[],previewCount:1,note:block.title+' · '+nice(atDate(date),{weekday:'short'})+', '+clock(start)+' – '+clock(end)};
  return '';
}
function assistant(raw) {
  const request=raw.trim();
  if(!request || busy)return;
  chat('user',request); $('request').value='';
  const source=active(), data=structuredClone(source);
  const date=findDate(request);
  if(/what should i do next|what.s next|next task/.test(request.toLowerCase())){
    const now=new Date(), stamp=dateKey(now), minute=now.getHours()*60+now.getMinutes();
    const next=source.sessions.filter(s=>s.date>stamp || s.date===stamp&&s.end>minute).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)[0];
    const task=[...source.tasks].filter(t=>!t.done).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))[0];
    chat('assistant',next?'Work on '+next.title+' '+(next.date===stamp?'today':nice(atDate(next.date),{weekday:'long'}))+' at '+clock(next.start)+'.':task?'Start with '+task.title+(task.date?' (due '+nice(atDate(task.date),{month:'short',day:'numeric'})+')':'')+'.':'Add an assignment and I’ll suggest where to start.');
    return;
  }
  const extra=duration(request);
  const {task,choices}=findTask(request,data);
  if(choices){chat('assistant','Which assignment should I adjust? '+choices.join(', ')+'.');return;}
  if(/\b(move|reschedule|shift)\b/i.test(request)){
    if(!task||!date){chat('assistant','Which study session should move, and to what day and time?');return;}
    const range=timeRange(request);
    if(range.start===undefined){chat('assistant','What time should '+task.title+' start?');return;}
    const block=source.sessions.filter(s=>s.taskId===task.id && s.date>=todayKey()).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)[0];
    if(!block){chat('assistant','Generate a study session for '+task.title+' first.');return;}
    const error=moveBlock(block,date.date,range.start);
    if(error){chat('assistant',error);return;}
    week=monday(atDate(date.date));switchView('calendar');
    chat('assistant','I’ve previewed the move to '+nice(atDate(date.date),{weekday:'long'})+' at '+clock(range.start)+'.');return;
  }
  if(/\b(busy|unavailable|out of town)\b/i.test(request)) {
    if(!date){chat('assistant','Which day are you unavailable?');return;}
    const time=timeRange(request), start=time.start??540, end=Math.min(1440,time.end??(time.start===undefined?1200:start+60));
    if(!data.events.some(e=>e.kind==='busy'&&e.date===date.date&&e.start===start&&e.end===end)) data.events.push({id:uid(),title:'Busy',kind:'busy',date:date.date,start,end});
    week=monday(atDate(date.date));
    propose(data,'Study sessions adjusted around your busy time');
    chat('assistant','I’ve blocked '+nice(atDate(date.date),{weekday:'long'})+' '+clock(start)+' – '+clock(end)+' and previewed a revised plan.');
    return;
  }
  if(/\b(more|extra|longer|less|shorter|need|increase|reduce)\b/i.test(request)) {
    if(!task){chat('assistant','Which assignment needs a different amount of time?');return;}
    if(task.date && task.date<todayKey()){chat('assistant',task.title+' has a past deadline. Update its deadline in Assignments before replanning.');return;}
    const delta=extra??60, reduce=/\b(less|reduce|shorter)\b/i.test(request);
    task.minutes=Math.max(15,Math.min(2400,task.minutes+(reduce?-delta:delta)));
    task.estimated=!extra;
    if(dateKey(week)<dateKey(monday(today()))) week=monday(today());
    const result=propose(data,'Updated study time for '+task.title);
    const remainder=result.pending.find(i=>i.taskId===task.id)?.minutes;
    chat('assistant','I’ve set '+task.title+' to '+task.minutes+' minutes and previewed the new plan.'+(remainder?' '+remainder+' minutes couldn’t fit before the deadline.':''));
    return;
  }
  if(/\b(plan|organize|schedule)\b/i.test(request)){
    if(!data.tasks.some(t=>!t.done)){chat('assistant','Add an assignment or exam first.');return;}
    week=/next week/i.test(request)?addDays(monday(today()),7):monday(today());
    const result=propose(data);
    chat('assistant','I found room for '+result.generated.length+' study sessions.'+(result.pending.length?' Some work still needs more time.':''));return;
  }
  chat('assistant','Try asking me to plan your week, make time for an assignment, or block out a day.');
}
async function assistantWithAI(raw) {
  const request=raw.trim();
  if(!request || busy)return;
  busy=true;
  try {
    const connection=await getAIStatus();
    if(!connection.ready){busy=false;assistant(raw);return;}
    chat('user',request);$('request').value='';
    const source=active();
    const first=dateKey(week),last=dateKey(addDays(week,6));
    const blocks=[...source.events,...source.sessions,...source.tasks.filter(t=>t.kind==='exam'&&!t.done&&t.start!=null).map(t=>({...t,end:t.start+(t.examMinutes||60)}))]
      .filter(b=>b.date>=first&&b.date<=last)
      .map(b=>({...b,projectTitle:source.tasks.find(t=>t.id===b.taskId)?.title}));
    const result=matchTimeChange(request,blocks,first) || await cloudRequest('/api/assistant',{request,tasks:source.tasks.filter(t=>!t.done),blocks});
    if(result.action==='answer'||result.action==='question'){chat('assistant',result.reply||'Could you clarify the task you want to change?');return;}
    const data=structuredClone(source);
    const task=data.tasks.find(t=>t.id===result.taskId && !t.done);
    if(result.action==='effort'){
      if(!task || result.minutes===null){chat('assistant','Which task should I adjust, and by how much?');return;}
      if(task.date && task.date<todayKey()){chat('assistant','That task has a past deadline. Update it before replanning.');return;}
      task.minutes=Math.max(15,Math.min(2400,result.operation==='set'?result.minutes:task.minutes+result.minutes));task.estimated=false;
    }else if(result.action==='busy'){
      if(!result.date || result.start===null || result.end===null || result.end<=result.start){chat('assistant','What day and time should I keep free?');return;}
      if(!data.events.some(e=>e.kind==='busy'&&e.date===result.date&&e.start===result.start&&e.end===result.end))data.events.push({id:uid(),title:'Busy',kind:'busy',date:result.date,start:result.start,end:result.end});
    }else if(result.action==='move'){
      const block=blocks.find(b=>b.id===result.blockId);
      if(!block||result.start===null){chat('assistant','Which calendar block should I update? Tell me its name, day, and new time.');return;}
      const date=result.date||block.date;
      const end=result.end??result.start+block.end-block.start;
      if(end<=result.start||end>1440){chat('assistant','Choose an end time after the start on the same day.');return;}
      const type=block.kind==='exam'?'tasks':source.events.some(e=>e.id===block.id)?'events':'sessions';
      const error=applyCalendarEdit(type,block,date,result.start,end,'move');
      if(error){chat('assistant',error);return;}
      week=monday(atDate(date));switchView('calendar');chat('assistant','The change is ready to review. Apply the preview to confirm.');return;
    }
    if(!data.tasks.some(t=>!t.done)&&result.action==='plan'){chat('assistant','Add an assignment or exam first.');return;}
    week=monday(atDate(result.date||todayKey()));
    const preview=propose(data,'AI-requested changes — review before applying');
    chat('assistant','Your revised plan is ready to review.'+(preview.pending.length?' Some study time could not fit before the deadlines.':'')+' Apply the preview to confirm.');
  }catch(error){chat('assistant','Could not update the plan. '+error.message);}
  finally{busy=false;}
}
$('assistant-form').onsubmit=e=>{e.preventDefault();assistantWithAI($('request').value);};
$('suggestions').onclick=e=>{const button=e.target.closest('[data-prompt]');if(button)assistantWithAI(button.dataset.prompt);};
$('brand').onclick=()=>{const opening=$('account-menu').hidden;$('account-menu').hidden=!opening;$('brand').setAttribute('aria-expanded',String(opening));renderAccounts();};
function renderAccounts(){
  const current=accountRegistry.accounts.find(a=>a.id===accountRegistry.active);
  $('account-avatar').textContent=current.name[0];$('account-name').textContent=current.name;
  $('account-list').innerHTML=accountRegistry.accounts.map(a=>'<div class="account-entry"><button class="account-row" data-account="'+html(a.id)+'" aria-pressed="'+(a.id===current.id)+'"><span class="mini-avatar">'+html(a.name[0])+'</span><span>'+html(a.name)+'</span>'+(a.id===current.id?icon('check'):'')+'</button>'+(a.id==='anna'?'':'<button type="button" class="icon account-delete" data-delete-account="'+html(a.id)+'" aria-label="Delete '+html(a.name)+'" title="Delete '+html(a.name)+'">'+icon('trash')+'</button>')+'</div>').join('');
  $('new-account').disabled=accountRegistry.accounts.length>=ACCOUNT_LIMIT;
  $('account-limit').textContent='Demo accounts · this browser · '+accountRegistry.accounts.length+'/'+ACCOUNT_LIMIT;
}
function selectAccount(id, saveCurrent=true){
  if(busy||drag){toast('Wait for the current action to finish.');return;}
  if(saveCurrent)persist();
  accountRegistry.active=id;key=workspaceKey(id);saved=load();draft=null;files=[];detail=null;
  week=monday(today());view='calendar';setEditMode(false);closeDrawer(false);closeInput();closeSettings();
  $('account-menu').hidden=true;$('brand').setAttribute('aria-expanded','false');$('source').value='';renderFiles();status();persist();render();renderChat();
}
const deleteDialog=$('delete-account-dialog');
let pendingAccountDeletion;
$('account-list').onclick=e=>{
  const remove=e.target.closest('[data-delete-account]');
  if(remove){
    if(busy||drag){toast('Wait for the current action to finish.');return;}
    pendingAccountDeletion=accountRegistry.accounts.find(a=>a.id===remove.dataset.deleteAccount);
    $('delete-account-title').textContent='Delete '+pendingAccountDeletion.name+'?';
    deleteDialog.showModal();
    return;
  }
  const row=e.target.closest('[data-account]');
  if(row)selectAccount(row.dataset.account);
};
$('cancel-account-delete').onclick=()=>deleteDialog.close();
$('confirm-account-delete').onclick=()=>{
  if(!pendingAccountDeletion || busy || drag)return;
  const {id,name}=pendingAccountDeletion;
  const wasActive=accountRegistry.active===id;
  try{
    accountRegistry=deleteAccount(accountRegistry,localStorage,id);
    deleteDialog.close();
    if(wasActive){selectAccount(accountRegistry.active,false);$('brand').focus();}
    else{renderAccounts();$('new-account').focus();}
    toast(name+' deleted');
  }catch(error){toast(error.message);}
};
deleteDialog.addEventListener('close',()=>{pendingAccountDeletion=null;});
$('new-account').onclick=()=>{
  if(busy||drag){toast('Wait for the current action to finish.');return;}
  try{persist();const next=createAccount(accountRegistry,localStorage,uid());const id=next.active;accountRegistry={...next,active:accountRegistry.active};selectAccount(id);}catch(error){toast(error.message);}
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#account-menu,#brand,#delete-account-dialog')){$('account-menu').hidden=true;$('brand').setAttribute('aria-expanded','false');}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!deleteDialog.open){$('account-menu').hidden=true;$('brand').setAttribute('aria-expanded','false');}});
document.querySelectorAll('.nav[data-view]').forEach(btn=>btn.onclick=()=>{closeDrawer(false);switchView(btn.dataset.view);});
$('today').onclick=()=>{week=monday(today());render();};
$('prev').onclick=()=>{week=addDays(week,-7);render();};
$('next').onclick=()=>{week=addDays(week,7);render();};
$('workspace-switch').onclick=()=>$('reset-dialog').showModal();
$('cancel-reset').onclick=()=>$('reset-dialog').close();
$('reset').onclick=()=>{saved={tasks:[],events:[],sessions:[],sample:false,chat:[]};draft=null;week=monday(today());persist();render();renderChat();status();$('reset-dialog').close();$('source').focus();};
function renderFiles(){
  $('files').hidden=!files.length;
  $('files').innerHTML=files.map((file,i)=>'<span class="file-chip">'+html(file.name)+'<button type="button" data-index="'+i+'" aria-label="Remove '+html(file.name)+'">×</button></span>').join('');
}
function addFiles(list){
  for(const file of list) if(!files.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))files.push(file);
  renderFiles();
}
$('files').onclick=e=>{const btn=e.target.closest('[data-index]');if(btn){files.splice(Number(btn.dataset.index),1);renderFiles();}};
$('attach').onclick=()=>$('file').click();
$('drop-target').onclick=()=>$('file').click();
$('file').onchange=e=>{addFiles(e.target.files);e.target.value='';};
$('paste').onclick=async()=>{
  const box=$('source');box.focus();
  try{
    const clipboard=await navigator.clipboard.readText();
    if(/^https?:\/\//i.test(clipboard.trim())){box.value+=(box.value?'\n':'')+clipboard.trim();return;}
  }catch{}
  status('Paste a link into the input.');
};
$('compose').addEventListener('paste',e=>{const list=[...(e.clipboardData?.items||[])].filter(i=>i.kind==='file').map(i=>i.getAsFile()).filter(Boolean);if(list.length){e.preventDefault();addFiles(list);}});
$('compose').ondragover=e=>{e.preventDefault();$('compose').classList.add('dragging');};
$('compose').ondragleave=e=>{if(!$('compose').contains(e.relatedTarget))$('compose').classList.remove('dragging');};
function acceptDrop(transfer){
  if(transfer.files.length)addFiles(transfer.files);
  const text=transfer.getData('text/plain')||transfer.getData('text/uri-list');
  if(text){$('source').value+=($('source').value?'\n':'')+text;}
}
$('compose').ondrop=e=>{e.preventDefault();e.stopPropagation();$('compose').classList.remove('dragging');acceptDrop(e.dataTransfer);};
let recognition;
$('mic-button').onclick=()=>{
  if(recognition){recognition.stop();return;}
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){status('Voice input isn’t available in this browser. You can paste a transcript.');return;}
  const speech=new Speech();
  recognition=speech; speech.lang='en-US';speech.continuous=true;
  const btn=$('mic-button');
  speech.onresult=e=>{
    const words=[...e.results].slice(e.resultIndex).filter(r=>r.isFinal).map(r=>r[0].transcript.trim()).join(' ');
    if(words)$('source').value+=($('source').value?' ':'')+words;
  };
  speech.onerror=e=>status(e.error==='not-allowed'?'Allow microphone access to use voice input.':'Voice input stopped ('+e.error+').');
  speech.onend=()=>{recognition=null;btn.classList.remove('recording');btn.setAttribute('aria-label','Dictate input');if($('intake-status').textContent==='Listening…')status();};
  try{speech.start();btn.classList.add('recording');btn.setAttribute('aria-label','Stop dictation');status('Listening…');}
  catch{recognition=null;status('Could not start voice input.');}
};
function formField(label,name,value,type='text',options=''){
  return '<label>'+label+'<input name="'+name+'" type="'+type+'" '+options+' value="'+html(value)+'"></label>';
}
const timeValue = minute => minute==null ? '' : String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
const parseTime = value => {const [h,m]=value.split(':').map(Number);return h*60+m;};
const detailDialog=$('detail');
function openDetail(anchor) {
  detailDialog.classList.remove('anchored','opens-left');
  detailDialog.style.removeProperty('--detail-x');
  detailDialog.style.removeProperty('--detail-y');
  detailDialog.showModal();
  if (!anchor.closest('#week-grid') || innerWidth < 620) return;
  const rect=anchor.getBoundingClientRect();
  const width=detailDialog.offsetWidth, height=detailDialog.offsetHeight;
  const gap=14, inset=16;
  const right=innerWidth-rect.right-gap-inset, left=rect.left-gap-inset;
  if (Math.max(left,right)<width) return;
  const opensLeft=right<width;
  const x=opensLeft?rect.left-gap-width:rect.right+gap;
  const y=Math.max(inset,Math.min(innerHeight-height-inset,rect.top+(rect.height-height)/2));
  detailDialog.style.setProperty('--detail-x',x+'px');
  detailDialog.style.setProperty('--detail-y',y+'px');
  detailDialog.classList.add('anchored');
  detailDialog.classList.toggle('opens-left',opensLeft);
}
function showDetail(type,id,anchor){
  const item=active()[type].find(i=>i.id===id);
  if(!item)return;
  detail={item,type};
  $('detail-title').textContent=item.title;
  detailDialog.style.setProperty('--event-hue',projectColors(active())(item));
  const task=type==='sessions'?active().tasks.find(t=>t.id===item.taskId):item;
  if(!editMode){
    const info=task||item;
    const rows=[];
    if(info.course)rows.push('<span class="info-chip">'+html(info.course)+'</span>');
    if(info.date)rows.push('<p class="info-date">'+html(nice(atDate(info.date),{weekday:'long',month:'long',day:'numeric'}))+(info.start!=null?' · '+clock(info.start):'')+'</p>');
    if(type==='sessions'){
      rows.push('<p class="info-date">Study session · '+html(effortLabel(item.end-item.start))+'</p>');
      if(item.focus && task)rows.push('<p class="info-date">'+html(task.title)+'</p>');
    }
    if(info.requirements)rows.push('<h3>What to do</h3><p>'+html(info.requirements)+'</p>');
    if(info.steps?.length)rows.push('<h3>Steps</h3><ol>'+info.steps.map(step=>'<li>'+html(step.title)+(step.minutes?' <span>~'+step.minutes+' min</span>':'')+'</li>').join('')+'</ol>');
    if(info.dateInferred)rows.push('<p class="info-source">Deadline resolved from “'+html(info.dueText)+'” · '+html(info.timezone)+'</p>');
    $('detail-fields').innerHTML='<div class="project-info">'+rows.join('')+'</div>';
    $('save-detail').hidden=true;$('remove').hidden=true;openDetail(anchor);return;
  }
  $('detail-fields').innerHTML=type==='sessions' ? formField('Title','title',item.title,'text','required maxlength="140"')+formField('Day','date',item.date,'date','required')+formField('Start time','start',timeValue(item.start),'time','required')+formField('End time','end',timeValue(item.end),'time','required') : formField('Title','title',item.title,'text','required maxlength="140"')+(type==='tasks' ? formField('Course','course',item.course,'text','maxlength="40"')+formField('Deadline','date',item.date,'date')+formField('Deadline time','start',timeValue(item.start),'time')+formField(item.estimated?'Estimated study time (minutes)':'Study time (minutes)','minutes',item.minutes,'number','required min="15" max="2400"')+'<button type="button" class="quiet" id="toggle-done">'+(item.done?'Mark incomplete':'Mark complete')+'</button>' : formField('Day','date',item.date,'date','required')+formField('Start time','start',timeValue(item.start),'time','required')+formField('End time','end',timeValue(item.end),'time','required'));
  $('detail-fields').insertAdjacentHTML('beforeend','<label>Details<textarea name="requirements" rows="4" maxlength="4000">'+html(item.requirements||'')+'</textarea></label>');
  if(type==='tasks' && (item.requirements || item.dueText)) {
    const notes=document.createElement('div');notes.className='task-extraction';
    if(item.dueText){const date=document.createElement('p');date.textContent='Source deadline: '+item.dueText+(item.dateInferred?' · Resolved to '+item.date+' in '+item.timezone:'');notes.append(date);}
    if(item.courseInferred){const course=document.createElement('p');course.textContent='Course inferred from source context.';notes.append(course);}
    if(item.requirements){const summary=document.createElement('p');summary.textContent=item.requirements;notes.append(summary);}
    if(item.steps?.length){const list=document.createElement('ol');for(const step of item.steps){const row=document.createElement('li');row.textContent=step.title+' · ~'+step.minutes+' min';list.append(row);}notes.append(list);}
    $('detail-fields').append(notes);
  }
  if(type==='tasks') $('toggle-done').onclick=()=>{
    const data=structuredClone(active());
    data.tasks.find(i=>i.id===item.id).done=!item.done;
    if(!item.done)data.sessions=data.sessions.filter(s=>s.taskId!==item.id||s.date<todayKey());
    saveDetailChange(data); $('detail').close();toast(item.done?'Marked incomplete':'Marked complete');
  };
  $('save-detail').hidden=false;
  $('remove').hidden=false;
  openDetail(anchor);
}
function saveDetailChange(data) {
  if(draft){draft={...draft,data,sessions:data.sessions};render();}
  else {saved=data;persist();render();}
}
$('detail-form').onsubmit=e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.currentTarget));
  const {item,type}=detail;
  if(type==='sessions'){
    if(!values.title.trim()){toast('Enter a title.');return;}
    const error=moveBlock(item,values.date,parseTime(values.start),parseTime(values.end),{manual:true,placedAt:Date.now()});
    if(error){toast(error);return;}
    draft.data.sessions=draft.sessions;
    const changed=draft.data.sessions.find(s=>s.id===item.id);if(changed){if(changed.title!==values.title.trim())delete changed.focus;changed.title=values.title.trim();changed.requirements=values.requirements.trim();}draft.sessions=draft.data.sessions;
    week=monday(atDate(values.date));switchView('calendar');$('detail').close();return;
  }
  const data=structuredClone(active());
  const changed=data[type].find(i=>i.id===item.id);
  if(!values.title.trim()){toast('Enter a title.');return;}
  changed.title=values.title.trim();changed.requirements=(values.requirements||'').trim();changed.date=values.date;changed.start=values.start?parseTime(values.start):null;
  if(type==='tasks'){
    changed.course=values.course.trim();changed.minutes=Number(values.minutes);
    if(changed.minutes!==item.minutes)changed.estimated=false;
    data.sessions=data.sessions.filter(s=>s.taskId!==item.id||!changed.date||s.date<changed.date||s.date===changed.date&&(changed.start===null||s.end<=changed.start)).map(s=>s.taskId===item.id?{...s,title:s.focus||s.manual?s.title:changed.title,course:changed.course}:s);
  }else{
    changed.end=parseTime(values.end);
    if(changed.end<=changed.start){toast('End time must be after the start.');return;}
    changed.placedAt=Date.now();
  }
  saveDetailChange(data);$('detail').close();toast('Changes saved');
};
function removeBlock(type,item,fromCalendar=false){
  const data=structuredClone(active());
  const deadlineOnly=fromCalendar && type==='tasks';
  if(deadlineOnly){
    const task=data.tasks.find(t=>t.id===item.id);
    Object.assign(task,{date:'',start:null,dueText:'',dateInferred:false});
  }else{
    data[type]=data[type].filter(entry=>entry.id!==item.id);
    if(type==='tasks')data.sessions=data.sessions.filter(session=>session.taskId!==item.id);
  }
  if(fromCalendar || type==='sessions'){
    draft={
      ...draft,data,sessions:data.sessions,generated:(draft?.generated||[]).filter(session=>session.id!==item.id),
      pending:draft?.pending||[],previewCount:1,
      note:deadlineOnly?'Calendar deadline removed · assignment kept':item.title+' removed'
    };
    render();
  }else saveDetailChange(data);
}
$('remove').onclick=()=>{
  const {item,type}=detail;
  $('detail').close();
  removeBlock(type,item);
};
$('close-detail').onclick=()=>detailDialog.close();
const outsideDetail=event=>{
  if (event.target!==detailDialog) return false;
  const {left,right,top,bottom}=detailDialog.getBoundingClientRect();
  return event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom;
};
let pressedOutsideDetail=false;
detailDialog.addEventListener('pointerdown',e=>{pressedOutsideDetail=outsideDetail(e);});
detailDialog.addEventListener('click',e=>{
  if(pressedOutsideDetail && outsideDetail(e))detailDialog.close();
  pressedOutsideDetail=false;
});
window.addEventListener('resize',()=>{if(detailDialog.open)detailDialog.classList.remove('anchored');});
for(const id of ['week-grid','deadlines','tasks-list']) $(id).addEventListener('click',e=>{
  const button=e.target.closest('[data-type][data-id]');
  if(button && !suppressClick && !e.target.closest('[data-handle]'))showDetail(button.dataset.type,button.dataset.id,button);
});
let suppressClick=false, holdTimer, holdOrigin;
const calendarGrid = $('week-grid');
const minimumDuration = 15;
const trash = $('calendar-trash');
function overTrash(event) {
  const {left,right,top,bottom}=trash.getBoundingClientRect();
  return event.clientX>=left && event.clientX<=right && event.clientY>=top && event.clientY<=bottom;
}
let hoveredTask = '', focusedTask = '', linkFrame;

function drawTaskLinks() {
  const canvas = calendarGrid.querySelector('.task-links');
  if (!canvas || !canvas.clientWidth) return;
  const {width,height,left,top} = canvas.getBoundingClientRect();
  const ratio = Math.min(2, devicePixelRatio || 1);
  const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  const targets = new Map([...calendarGrid.querySelectorAll('.event[data-type="tasks"]')].map(el => [el.dataset.task,el]));
  const highlighted = hoveredTask || focusedTask;
  for (const block of calendarGrid.querySelectorAll('.event.study[data-task]')) {
    const target = targets.get(block.dataset.task);
    if (!target) continue;
    const source = block.getBoundingClientRect(), due = target.getBoundingClientRect();
    const active = highlighted === block.dataset.task;
    const x1 = source.right - left, x2 = due.left - left;
    const y1 = source.top + source.height / 2 - top, y2 = due.top + due.height / 2 - top;
    const path = new Path2D();
    if (x2 > x1 + 10) {
      const bend = Math.max(12, (x2 - x1) * .42);
      path.moveTo(x1,y1);
      path.bezierCurveTo(x1 + bend,y1,x2 - bend,y2,x2,y2);
    } else {
      const finish = due.right - left;
      const arc = Math.min(width - 2, Math.max(x1,finish) + 14);
      path.moveTo(x1,y1);
      path.bezierCurveTo(arc,y1,arc,y2,finish,y2);
    }
    ctx.strokeStyle = active ? '#ff893b' : highlighted ? '#d8926412' : document.documentElement.dataset.theme==='dark' ? '#dfa57438' : '#b67b4b40';
    ctx.lineWidth = active ? 1.65 : 1.05;
    ctx.shadowColor = active ? '#ff924f' : 'transparent';
    ctx.shadowBlur = active ? 7 : 0;
    ctx.stroke(path);
    ctx.shadowBlur = 0;
    if (active) {
      ctx.strokeStyle = '#fff3d9';
      ctx.lineWidth = 1;
      ctx.setLineDash([3,6]);
      ctx.lineDashOffset = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : -performance.now() / 55;
      ctx.stroke(path);
      ctx.setLineDash([]);
    }
  }
}
function refreshLinks() {
  if (linkFrame) cancelAnimationFrame(linkFrame);
  const selected=hoveredTask||focusedTask;
  for(const el of calendarGrid.querySelectorAll('.event')) {
    const identity=el.dataset.task || el.dataset.id;
    el.classList.toggle('unrelated',!!selected && identity!==selected);
  }
  drawTaskLinks();
  if ((hoveredTask || focusedTask) && !matchMedia('(prefers-reduced-motion: reduce)').matches) linkFrame = requestAnimationFrame(refreshLinks);
}
calendarGrid.addEventListener('pointerover', e => {
  const task = e.target.closest('.event')?.dataset.task || e.target.closest('.event')?.dataset.id || '';
  if (task !== hoveredTask) { hoveredTask = task; refreshLinks(); }
});
calendarGrid.addEventListener('pointerleave', () => { hoveredTask = ''; refreshLinks(); });
calendarGrid.addEventListener('focusin', e => { focusedTask = e.target.dataset.task || e.target.dataset.id || ''; refreshLinks(); });
calendarGrid.addEventListener('focusout', () => { focusedTask = ''; refreshLinks(); });
new ResizeObserver(drawTaskLinks).observe(calendarGrid);

function applyCalendarEdit(type, block, date, start, end, mode, placedAt) {
  if (type === 'sessions') return moveBlock(block,date,start,end,{manual:placedAt!==undefined,placedAt});
  const data = structuredClone(active());
  const entry = data[type].find(item => item.id === block.id);
  if (!entry) return 'This calendar block is no longer available.';
  if (type === 'tasks') {
    const deadlineTime = entry.start == null && mode === 'move' && start === block.start ? null : start;
    const affected = data.sessions.some(s => s.taskId === entry.id && (s.date > date || (s.date === date && deadlineTime != null && s.end > deadlineTime)));
    if (affected) return 'Move the linked study sessions before this deadline first.';
    if (entry.kind === 'exam' && deadlineTime != null) entry.examMinutes = end - start;
    entry.start = deadlineTime;
  } else {
    entry.start = start;
    entry.end = end;
  }
  entry.date = date;
  if(placedAt!==undefined)entry.placedAt=placedAt;
  const isTimeBlock = type === 'events' || (entry.kind === 'exam' && entry.start != null);
  if(isTimeBlock && placedAt===undefined){
    const conflicts=data.sessions.filter(s=>s.date===date&&s.start<end&&s.end>start);
    if(conflicts.length){
      if(conflicts.some(s=>s.manual))return 'That time overlaps a manually placed study block.';
      const affectedIds=new Set(conflicts.map(s=>s.taskId));
      const otherSessions=data.sessions.filter(s=>!conflicts.includes(s));
      const replanned=plan({...data,sessions:otherSessions},monday(atDate(date)),new Date(),{preserveSessions:true,taskIds:[...affectedIds]});
      draft={...replanned,data,previewCount:1+replanned.generated.length,note:entry.title+' updated · study sessions adjusted'};
      return '';
    }
  }
  const interactions = draft || {generated:[],pending:[]};
  draft = {...interactions,data,sessions:data.sessions,previewCount:1,note:entry.title+' · '+nice(atDate(date),{weekday:'short'})+(entry.start == null ? '' : ', '+clock(entry.start))};
  return '';
}

function pointerPosition(event, gesture) {
  const {block, mode, initialY, initialTop, column} = gesture;
  const columns = [...calendarGrid.querySelectorAll('.day')];
  const target = mode === 'move' ? columns.find(day => {
    const {left,right} = day.getBoundingClientRect();
    return event.clientX >= left && event.clientX < right;
  }) : column;
  if (!target) return null;
  const bounds = target.getBoundingClientRect();
  const minuteDelta = Math.round((event.clientY - initialY - bounds.top + initialTop) / bounds.height * (gridEnd - gridStart) / 15) * 15;
  let {start,end} = block;
  if (mode === 'move') {
    start = Math.max(gridStart,Math.min(gridEnd - (block.end - block.start),start + minuteDelta));
    end = start + block.end - block.start;
  } else if (mode === 'start') {
    start = Math.max(gridStart,Math.min(end - minimumDuration,start + minuteDelta));
  } else {
    end = Math.min(gridEnd,Math.max(start + minimumDuration,end + minuteDelta));
  }
  return {target,date:target.dataset.date,start,end};
}
calendarGrid.addEventListener('contextmenu',e=>{
  if(e.target.closest('.event'))e.preventDefault();
});
calendarGrid.addEventListener('pointerdown',e=>{
  const block=e.target.closest('.event');
  if(!block || e.button!==0 || (editMode && block.dataset.type!=='tasks'))return;
  holdOrigin={x:e.clientX,y:e.clientY};
  holdTimer=setTimeout(()=>{
    if(!editMode)setEditMode(true);
    if(block.dataset.type==='tasks'){
      unlockedDeadline=block.dataset.id;
      calendarGrid.querySelectorAll('.deadline-unlocked').forEach(el=>el.classList.remove('deadline-unlocked'));
      block.classList.add('deadline-unlocked');
    }
    suppressClick=true;
  },550);
});
calendarGrid.addEventListener('pointermove',e=>{
  if(holdOrigin && Math.hypot(e.clientX-holdOrigin.x,e.clientY-holdOrigin.y)>7){clearTimeout(holdTimer);holdOrigin=null;}
});
for(const event of ['pointerup','pointercancel','pointerleave'])calendarGrid.addEventListener(event,()=>{
  clearTimeout(holdTimer);holdOrigin=null;setTimeout(()=>suppressClick=false,0);
});
calendarGrid.addEventListener('pointerdown', e => {
  const handle = e.target.closest('[data-handle]');
  const element=e.target.closest('.event');
  if (!element || e.button !== 0 || drag) return;
  const column=element.closest('.day');
  if(element.dataset.type==='tasks' ? unlockedDeadline!==element.dataset.id : !editMode) return;
  const {id,type,start,end} = element.dataset;
  const entry = active()[type].find(item => item.id === id);
  if (!entry) return;
  drag = {
    element,column,type,mode:handle?.dataset.handle || 'move',pointer:e.pointerId,initialX:e.clientX,initialY:e.clientY,
    placedAt:Date.now(),initialTop:column.getBoundingClientRect().top,block:{...entry,start:Number(start),end:Number(end)}
  };
});
calendarGrid.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!drag.ghost && Math.hypot(e.clientX - drag.initialX,e.clientY - drag.initialY) < 4) return;
  if (!drag.ghost) {
    calendarGrid.setPointerCapture(e.pointerId);
    hoveredTask='';focusedTask='';refreshLinks();
    drag.ghost = document.createElement('div');
    drag.ghost.className = 'event edit-ghost ' + drag.element.classList[1];
    if(drag.type==='tasks')drag.ghost.classList.add('deadline-marker');
    drag.ghost.style.setProperty('--event-hue',drag.element.style.getPropertyValue('--event-hue'));
    drag.element.classList.add('editing');
    drag.ghost.setAttribute('aria-hidden','true');
    if(drag.mode==='move')trash.classList.add('visible');
  }
  const discarding = drag.mode==='move' && overTrash(e);
  trash.classList.toggle('armed',discarding);
  const position = discarding ? null : pointerPosition(e,drag);
  if (!position) { drag.ghost.remove(); previewCalendarLanes(drag,null); return; }
  const {target,start,end} = position;
  if (drag.ghost.parentElement !== target) target.append(drag.ghost);
  drag.ghost.style.top = 'calc(var(--cell)*'+((start-gridStart)/60)+' + 2px)';
  drag.ghost.style.height = 'calc(var(--cell)*'+((end-start)/60)+' - 3px)';
  previewCalendarLanes(drag,position);
  drag.ghost.textContent = clock(start)+(drag.element.classList.contains('deadline') ? '' : ' – '+clock(end));
});
function previewCalendarLanes(gesture,position) {
  const nextColumn=position?.target;
  const columns=new Set([gesture.column,gesture.previewColumn,nextColumn].filter(Boolean));
  for(const column of columns){
    const items=[...column.querySelectorAll('.event[data-id]')].filter(el=>el!==gesture.element || !position).map(el=>({
      el,start:Number(el.dataset.start),end:Number(el.dataset.end),placedAt:Number(el.dataset.placed)
    }));
    if(column===nextColumn)items.push({el:gesture.ghost,start:position.start,end:position.end,placedAt:gesture.placedAt});
    for(const {item:{el},left,width} of calendarLanes(items)){
      el.style.left='calc('+left+'% + 3px)';
      el.style.width='calc('+width+'% - 6px)';
    }
  }
  gesture.previewColumn=nextColumn;
  requestAnimationFrame(drawTaskLinks);
}
function finishPointerEdit(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  const gesture = drag;
  const shouldRemove = e.type==='pointerup' && gesture.ghost && gesture.mode==='move' && overTrash(e);
  trash.classList.remove('visible','armed');
  drag = null;
  if(gesture.ghost){suppressClick=true;setTimeout(()=>suppressClick=false,0);}
  gesture.element.classList.remove('editing');
  gesture.ghost?.remove();
  if (!gesture.ghost) return;
  if (shouldRemove) {removeBlock(gesture.type,gesture.block,true);return;}
  if (e.type !== 'pointerup') {previewCalendarLanes(gesture,null);return;}
  const edited = pointerPosition(e,gesture);
  const {block,mode,type} = gesture;
  if (!edited || edited.date === block.date && edited.start === block.start && edited.end === block.end) {previewCalendarLanes(gesture,null);return;}
  const error = applyCalendarEdit(type,block,edited.date,edited.start,edited.end,mode,gesture.placedAt);
  if (error) {previewCalendarLanes(gesture,null);toast(error);}
  else render();
}
for (const name of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(name,finishPointerEdit);
function openNewBlock(date=(dateKey(week)===dateKey(monday(today()))?todayKey():dateKey(week)),start=540){
  if(!editMode)return;
  const form=$('create-form');form.reset();form.elements.kind.value=view==='tasks'?'assignment':'study';form.elements.title.value='Untitled';form.elements.date.value=date;form.elements.start.value=timeValue(start);form.elements.end.value=timeValue(Math.min(1439,start+60));
  $('create-error').hidden=true;syncBlockFields();$('create-dialog').showModal();form.elements.title.focus();
}
function syncBlockFields(){
  const task=['assignment','exam'].includes($('create-form').elements.kind.value);
  $('block-effort').hidden=!task;$('create-form').elements.end.closest('label').hidden=task;
  $('create-form').elements.start.closest('label').firstChild.textContent=task?'Deadline time':'Start';
  $('create-form').elements.date.required=!task;$('create-form').elements.start.required=!task;$('create-form').elements.end.required=!task;
  $('create-heading').textContent=task?'New assignment':'New block';
}
$('new-block').onclick=()=>openNewBlock();
$('new-block').draggable=true;
$('new-block').ondragstart=e=>{e.dataTransfer.setData('application/x-studyspace-block','new');e.dataTransfer.effectAllowed='copy';document.body.classList.add('placing-block');};
$('new-block').ondragend=()=>document.body.classList.remove('placing-block');
calendarGrid.addEventListener('dragover',e=>{if(editMode&&e.dataTransfer.types.includes('application/x-studyspace-block')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
calendarGrid.addEventListener('drop',e=>{
 if(!editMode||!e.dataTransfer.types.includes('application/x-studyspace-block'))return;
 e.preventDefault();const day=e.target.closest('.day');if(!day)return;
 const cell=calendarGrid.querySelector('.hour')?.getBoundingClientRect().height||62;
 const start=Math.max(0,Math.min(1380,Math.round((gridStart+(e.clientY-day.getBoundingClientRect().top)/cell*60)/15)*15));
 openNewBlock(day.dataset.date,start);
});
$('block-colors').insertAdjacentHTML('beforeend',[['Auto',''],...blockPalette].map(([label,hue])=>
  '<label class="block-swatch" title="'+label+'"><input type="radio" name="hue" value="'+hue+'" aria-label="'+label+'"'+(hue===''?' checked':'')+'><span style="--swatch-hue:'+(hue===''?18:hue)+'">'+(hue===''?'A':'')+'</span></label>'
).join(''));
$('close-create').onclick=()=>$('create-dialog').close();
$('create-form').elements.kind.onchange=syncBlockFields;
$('create-form').onsubmit=e=>{
 e.preventDefault();if(!editMode)return;
 const values=Object.fromEntries(new FormData(e.currentTarget));const task=['assignment','exam'].includes(values.kind);
 const start=values.start?parseTime(values.start):null,end=values.end?parseTime(values.end):null;
 let error='';
 if(!task&&(!values.date||start===null||end===null||end<=start))error='Choose a date and an end time after the start.';
 const data=structuredClone(active());

 if(error){$('create-error').textContent=error;$('create-error').hidden=false;return;}
 const item={id:uid(),title:values.title.trim()||'Untitled',course:values.course.trim(),kind:values.kind,date:values.date,start,requirements:values.requirements.trim(),placedAt:Date.now(),...(values.hue?{hue:Number(values.hue)}:{})};
 if(task)data.tasks.push({...item,minutes:Math.max(15,Math.min(2400,Number(values.minutes)||60)),estimated:false});
 else if(item.kind==='study')data.sessions.push({...item,end,taskId:'',manual:true});
 else data.events.push({...item,end});
 if(draft){draft={...draft,data,sessions:data.sessions,generated:[...draft.generated,...(!task&&item.kind==='study'?[{...item,end}]:[])]};}
 else{saved=data;persist();}
 if(values.date)week=monday(atDate(values.date));$('create-dialog').close();render();toast(task?'Assignment added':'Block added');
};


function updateNavPills(){
 const rail=$('navigation-sidebar'),top=rail.getBoundingClientRect().top+rail.clientTop;
 for(const [id,selector] of [['workspace-pill','.nav[data-view].active'],['panel-pill','.nav[data-panel][aria-expanded="true"]']]){
  let pill=$(id);if(!pill){pill=document.createElement('span');pill.id=id;pill.className='sliding-pill';pill.setAttribute('aria-hidden','true');rail.prepend(pill);}
  const selected=rail.querySelector(selector);pill.classList.toggle('visible',!!selected);if(!selected)continue;
  const y=selected.getBoundingClientRect().top-top;
  pill.style.transform='translateY('+y+'px)';
 }
}
window.addEventListener('resize',updateNavPills);
render();renderChat();

