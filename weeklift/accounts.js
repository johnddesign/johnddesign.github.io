import {addDays,atDate,dateKey,monday} from './engine.js';

export function rollSampleWeek(workspace, currentWeek) {
 const reference = workspace.sampleWeek || workspace.events.find(event => event.id === 'pix-class')?.date
   || workspace.tasks.find(task => task.id === 'pix')?.date;
 const previousWeek = reference ? dateKey(monday(atDate(reference))) : currentWeek;
 const days = (Date.parse(currentWeek) - Date.parse(previousWeek)) / 86400000;
 const shift = entries => entries.map(entry => entry.date && days
   ? {...entry,date:dateKey(addDays(atDate(entry.date),days))}
   : entry);
 return {...workspace,sampleWeek:currentWeek,tasks:shift(workspace.tasks),events:shift(workspace.events),sessions:shift(workspace.sessions)};
}

export const ACCOUNT_LIMIT=5;
export const REGISTRY_KEY='studyspace-demo-accounts-v1';
export const ANNA_KEY='studyspace-planner-v1';
export const emptyWorkspace=()=>({tasks:[],events:[],sessions:[],chat:[],sample:false});
export const workspaceKey=id=>id==='anna'?ANNA_KEY:'studyspace-demo-'+id;
export function loadAccounts(storage){
 try{const value=JSON.parse(storage.getItem(REGISTRY_KEY));if(value?.accounts?.some(a=>a.id==='anna') && value.accounts.length<=ACCOUNT_LIMIT){if(!value.accounts.some(a=>a.id===value.active))value.active='anna';return value;}}catch{}
 return {active:'anna',accounts:[{id:'anna',name:'Anna'}]};
}
export function createAccount(registry,storage,id){
 if(registry.accounts.length>=ACCOUNT_LIMIT)throw Error('You can keep up to 5 demo accounts in this browser.');
 let number=1;
 while(registry.accounts.some(account=>account.name==='Demo '+number))number++;
 const account={id,name:'Demo '+number};
 const next={active:id,accounts:[...registry.accounts,account]};
 storage.setItem(workspaceKey(id),JSON.stringify(emptyWorkspace()));
 storage.setItem(REGISTRY_KEY,JSON.stringify(next));
 return next;
}

export function deleteAccount(registry,storage,id){
 if(id==='anna' || !registry.accounts.some(account=>account.id===id))throw Error('This account cannot be deleted.');
 const next={active:registry.active===id?'anna':registry.active,accounts:registry.accounts.filter(account=>account.id!==id)};
 storage.setItem(REGISTRY_KEY,JSON.stringify(next));
 storage.removeItem(workspaceKey(id));
 return next;
}
