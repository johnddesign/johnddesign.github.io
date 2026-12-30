import {atDate, findDate, timeRange} from './engine.js?v=planner-qa';

// Match an explicit old → new range against the visible calendar.
export function matchTimeChange(request, blocks, week){
  const match=request.match(/\bfrom\s+(.+?)\s+(?:should\s+be|instead\s+make\s+it|change\s+to|instead\s+be)\s+(.+)/i);
  if(!match)return null;
  const old=timeRange(match[1]), next=timeRange(match[2]);
  if(old.end==null||next.end==null)return null;
  const date=findDate(request,atDate(week))?.date;
  const words=(match.input.slice(0,match.index).toLowerCase().match(/[a-z0-9]+/g)||[]);
  const candidates=blocks.filter(block=>{
    if(date&&block.date!==date)return false;
    if(block.start%720!==old.start%720||block.end-block.start!==old.end-old.start)return false;
    if(/[ap]m\b/i.test(match[1])&&block.start!==old.start)return false;
    const title=block.title.toLowerCase().match(/[a-z0-9]+/g)||[];
    return title.length>0&&title.every(word=>words.includes(word));
  });
  if(candidates.length!==1)return null;
  const block=candidates[0];
  const offset=/[ap]m\b/i.test(match[2])||next.start>=720?0:block.start-old.start;
  if(next.start+offset<0||next.end+offset>1440)return null;
  return {action:'move',blockId:block.id,date:block.date,start:next.start+offset,end:next.end+offset};
}
