export const blockPalette=[['Orange',18],['Rose',345],['Gold',42],['Mint',155],['Sky blue',195],['Violet',275]];
const palette=[18,345,275,42,195,155,315,220];
export function projectColors(data){
 const tasks=new Map(),courses=new Map(),used=new Set();
 for(const task of data.tasks){
  const course=(task.course||'').toLowerCase();
  const preferred={pix:18,ucre:345,ixdf:275,haii:42}[course];
  let hue=Number.isFinite(task.hue)?task.hue:preferred!==undefined&&!used.has(preferred)?preferred:palette.find(h=>!used.has(h));
  if(hue===undefined)hue=(palette[tasks.size%palette.length]+Math.floor(tasks.size/palette.length)*17)%360;
  tasks.set(task.id,hue);used.add(hue);if(course&&!courses.has(course))courses.set(course,hue);
 }
 return event=>{
  if(Number.isFinite(event.hue))return event.hue;
  const id=event.taskId || event.id;
  if(tasks.has(id))return tasks.get(id);
  const course=(event.course||'').toLowerCase();if(courses.has(course))return courses.get(course);
  let hash=0;for(const c of event.id||event.title||'')hash=(hash*31+c.charCodeAt(0))>>>0;
  return palette[hash%palette.length];
 };
}
