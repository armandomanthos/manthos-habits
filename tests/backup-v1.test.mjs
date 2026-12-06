import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const source=(await readFile(new URL('../backup-v1.js',import.meta.url),'utf8'))
  .replace('  window.MANTHOS_BACKUP=', '  globalThis.testAPI={validate,restore};\n  window.MANTHOS_BACKUP=');
const now='2026-12-06T09:00:00.000Z';
const makeBackup=()=>({
  format:'manthos-habits-backup',version:1,savedAt:now,
  tracker:{
    goals:{30:'Start',90:'Groei',365:'Groeien'},
    habits:{Fysiek:[{id:'Fysiek0',name:'Wandelen',target:3}],Relaties:[],Ontwikkeling:[]},
    logs:{'2026-12-06':{Fysiek0:1}},journal:{'2026-12-06':{text:'Mijn notitie',photo:null}},avatar:null
  },
  path:{path:'warrior',anchor:'Wandelen',action:'Wandelen',habitId:'Fysiek0',frequency:3,extras:[],start:now,end:'2027-01-05T09:00:00.000Z',cycles:1,history:[]}
});
function runtime(fail=false){
  const values=new Map([['mh31','tracker before'],['manthos_v34_path','path before'],['manthos.habits.reminder.v1','preference before']]);
  const localStorage={
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>{if(fail&&k==='mh31')throw new Error('quota');values.set(k,v)},
    removeItem:k=>values.delete(k)
  };
  const ctx={localStorage,window:{},document:{getElementById:()=>null},MutationObserver:class{observe(){}},atob};
  runInNewContext(source,ctx);
  return {...ctx.testAPI,values};
}
test('accepts a legacy path and rejects corrupt, unsafe or foreign data',()=>{
  const {validate}=runtime();
  const valid=makeBackup();
  assert.equal(validate(valid),true);
  delete valid.path.habitId;
  assert.equal(validate(valid),true);
  for(const change of [
    d=>d.version=2,
    d=>d.path.path=['warrior'],
    d=>d.tracker.avatar='https://example.invalid/avatar',
    d=>d.tracker.avatar='data:image/svg+xml;base64,PHN2Zz4=',
    d=>d.tracker.habits.Fysiek[0].id="Fysiek0'",
    d=>d.tracker.logs['2026-12-06'].Fysiek0=-1,
    d=>d.tracker.logs['2026-02-31']={Fysiek0:1},
    d=>d.tracker.token='not backup data'
  ]){
    const fixture=makeBackup();change(fixture);
    assert.equal(validate(fixture),false);
  }
});
test('failed storage restores the previous path; success does not touch reminder preferences',()=>{
  const data=makeBackup(), failed=runtime(true), ok=runtime();
  assert.throws(()=>failed.restore(data),/quota/);
  assert.equal(failed.values.get('mh31'),'tracker before');
  assert.equal(failed.values.get('manthos_v34_path'),'path before');
  ok.restore(data);
  assert.deepEqual(JSON.parse(ok.values.get('mh31')),data.tracker);
  assert.deepEqual(JSON.parse(ok.values.get('manthos_v34_path')),data.path);
  assert.equal(ok.values.get('manthos.habits.reminder.v1'),'preference before');
});
