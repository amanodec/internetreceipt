import { canonicalSite } from './site';

// One owner-authorized attachment. The duration labels are the recovered file's
// displayed precision. They are never accepted intervals or recorded totals.
export type RecoveryRow={key:string;visits:number;foreground:string|null;estimate:string|null};
export type RecoveredReceipt={version:1;date:string;zone:string;foreground:string|null;estimate:string|null;rows:RecoveryRow[]};
function exactRecord(value:unknown,keys:string[]):value is Record<string,unknown>{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype&&
    Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
}
function label(value:unknown):value is string|null{
  return value===null||typeof value==='string'&&/^(<1m|(?:0|[1-9]\d{0,5})m|[1-9]\d{0,4}h (?:[0-9]|[1-5][0-9])m)$/.test(value);
}
export function validRecovery(value:unknown):value is RecoveredReceipt{
  if(!exactRecord(value,['version','date','zone','foreground','estimate','rows'])||value.version!==1||
    typeof value.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.date)||!Number.isFinite(Date.parse(value.date))||
    new Date(value.date).toISOString().slice(0,10)!==value.date||typeof value.zone!=='string'||value.zone.length>100||
    !label(value.foreground)||!label(value.estimate)||!Array.isArray(value.rows)||!value.rows.length||value.rows.length>500)return false;
  try{new Intl.DateTimeFormat('en',{timeZone:value.zone});}catch{return false;}
  const keys=new Set<string>();
  return value.rows.every(row=>{
    if(!exactRecord(row,['key','visits','foreground','estimate'])||typeof row.key!=='string'||canonicalSite('https://'+row.key)!==row.key||
      keys.has(row.key)||!Number.isSafeInteger(row.visits)||Number(row.visits)<1||Number(row.visits)>1000000||
      !label(row.foreground)||!label(row.estimate))return false;
    keys.add(row.key);return true;
  });
}
