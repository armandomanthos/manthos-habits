(() => {
  'use strict';
  const APP = 'mh31', PATH = 'manthos_v34_path', FORMAT = 'manthos-habits-backup';
  const MAX = 12 * 1024 * 1024;
  const areas = ['Fysiek', 'Relaties', 'Ontwikkeling'];
  const paths = {warrior:'De Krijger',guardian:'De Hoeder',craftsman:'De Vakman'};
  const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const shape = (x, required, optional = []) => obj(x) && required.every(k => Object.hasOwn(x,k)) && Object.keys(x).every(k => required.includes(k) || optional.includes(k));
  const str = (x,n) => typeof x === 'string' && x.length <= n;
  const int = (x,min,max) => Number.isSafeInteger(x) && x >= min && x <= max;
  const id = x => typeof x === 'string' && /^(?:Fysiek|Relaties|Ontwikkeling)[A-Za-z0-9._-]{1,132}$/.test(x);
  const day = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
  const iso = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x;
  const media = x => {
    if (x === null) return true;
    if (!str(x, 10 * 1024 * 1024)) return false;
    const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(x);
    if (!m || m[2].length % 4) return false;
    if (m[1] === 'jpeg') return m[2].startsWith('/9j/');
    if (m[1] === 'png') return m[2].startsWith('iVBORw0KGgo');
    const header=atob(m[2].slice(0, 16));
    return header.startsWith('RIFF') && header.slice(8,12) === 'WEBP';
  };
  const bag = (x, max, check) => obj(x) && Object.keys(x).length <= max && Object.entries(x).every(([k,v])=>check(k,v));
  function pathRecord(x, top) {
    return shape(x,['path','anchor','action','frequency','extras','start','end','cycles'],top?['habitId','history']:['habitId']) &&
      typeof x.path === 'string' && Object.hasOwn(paths,x.path) && str(x.anchor,2048) && str(x.action,2048) && int(x.frequency,1,7) &&
      Array.isArray(x.extras) && x.extras.length <= 30 && x.extras.every(v=>str(v,256)) &&
      iso(x.start) && iso(x.end) && x.start <= x.end && int(x.cycles,1,100000) &&
      (!Object.hasOwn(x,'habitId') || id(x.habitId)) &&
      (!Object.hasOwn(x,'history') || (Array.isArray(x.history) && x.history.length <= 1000 && x.history.every(v=>pathRecord(v,false))));
  }
  function validate(x) {
    if (!shape(x,['format','version','savedAt','tracker','path']) || x.format !== FORMAT || x.version !== 1 || !iso(x.savedAt)) return false;
    const s=x.tracker, seen=new Set();
    return shape(s,['goals','habits','logs','journal','avatar'],['weekFocus']) &&
      shape(s.goals,['30','90','365']) && Object.values(s.goals).every(v=>str(v,65536)) &&
      shape(s.habits,areas) && areas.every(area=>{
        const hs=s.habits[area];
        return Array.isArray(hs) && hs.length <= 2000 && hs.every(h=>{
          if (!shape(h,['id','name','target'],['v34Primary','v34Extra']) || !id(h.id) || !h.id.startsWith(area) || seen.has(h.id) ||
              !str(h.name,8192) || !int(h.target,1,1000000) || ['v34Primary','v34Extra'].some(k=>Object.hasOwn(h,k)&&typeof h[k]!=='boolean')) return false;
          seen.add(h.id); return true;
        });
      }) && bag(s.logs,24000,(date,n)=>day(date)&&bag(n,6000,(key,value)=>id(key)&&int(value,0,1000000000))) &&
      bag(s.journal,24000,(date,n)=>day(date)&&shape(n,['text','photo'])&&str(n.text,MAX)&&media(n.photo)) && media(s.avatar) &&
      (!Object.hasOwn(s,'weekFocus') || (shape(s.weekFocus,['week','text'])&&typeof s.weekFocus.week==='string'&&/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(s.weekFocus.week)&&str(s.weekFocus.text,65536))) &&
      (x.path === null || pathRecord(x.path,true));
  }
  function download() {
    const data={format:FORMAT,version:1,savedAt:new Date().toISOString(),tracker:JSON.parse(localStorage.getItem(APP)),path:JSON.parse(localStorage.getItem(PATH))};
    if (!validate(data)) throw new Error('schema');
    const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
    if (blob.size > MAX) throw new RangeError('size');
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download='manthos-backup-'+data.savedAt.slice(0,10)+'.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function restore(data) {
    const tracker=JSON.stringify(data.tracker), path=data.path===null?null:JSON.stringify(data.path);
    const before=localStorage.getItem(PATH);
    const setPath=value=>value===null?localStorage.removeItem(PATH):localStorage.setItem(PATH,value);
    setPath(path);
    try { localStorage.setItem(APP,tracker); }
    catch (error) { setPath(before); throw error; }
  }
  const quantity=(n,one,many)=>n+' '+(n===1?one:many);
  const downloadError=e=>e instanceof RangeError?'Deze back-up is te groot om als bestand te bewaren.':'De lokale gegevens konden niet veilig worden geëxporteerd.';
  function openRestore() {
    if (document.getElementById('mh-backup-dialog')) return;
    const modal=document.createElement('dialog');
    modal.id='mh-backup-dialog';modal.className='mh-backup-dialog';modal.setAttribute('aria-labelledby','mh-backup-title');
    modal.innerHTML=`<h2 id="mh-backup-title">Back-up terugzetten</h2>
      <p>Kies een Manthos-back-upbestand. De app stuurt niets naar een server.</p>
      <label class="mh-backup-file">Back-upbestand <input type="file" accept=".json,application/json"></label>
      <p role="status" class="mh-backup-status" data-status></p>
      <section data-preview hidden aria-label="Inhoud van de back-up">
        <p data-summary></p>
        <p><strong>Let op:</strong> hiermee vervang je je huidige pad, doelen, gewoontes, registraties, notities en foto’s. De app voegt niets samen. Sluit eventuele andere geopende vensters van de tracker.</p>
        <button type="button" class="mh-backup-button" data-save>Download eerst een back-up van dit apparaat</button>
        <label class="mh-backup-check"><input type="checkbox"> Ik wil mijn huidige gegevens vervangen.</label>
      </section>
      <div class="mh-backup-actions"><button class="mh-backup-button" type="button" data-cancel>Annuleren</button><button type="button" class="mh-backup-button mh-backup-primary" data-restore disabled>Back-up terugzetten</button></div>`;
    const file=modal.querySelector('[type=file]'), check=modal.querySelector('[type=checkbox]'), status=modal.querySelector('[data-status]');
    const preview=modal.querySelector('[data-preview]'), finish=modal.querySelector('[data-restore]');
    let candidate=null, request=0;
    file.onchange=async()=>{
      const attempt=++request;
      candidate=null;check.checked=false;finish.disabled=true;preview.hidden=true;status.textContent='';
      const picked=file.files[0];if (!picked) return;
      if (picked.size > MAX) { status.textContent='Dit bestand is groter dan 12 MB. Er is niets gewijzigd.'; return; }
      status.textContent='Bestand controleren…';
      try {
        const data=JSON.parse(await picked.text());
        if (attempt!==request||!modal.open) return;
        if (!validate(data)) throw new Error('schema');
        candidate=data;
        const s=data.tracker, habits=Object.values(s.habits).reduce((n,list)=>n+list.length,0);
        const dates=Object.values(s.logs).filter(log=>Object.values(log).some(n=>n>0)).length;
        const savedAt=new Date(data.savedAt).toLocaleString('nl-NL',{dateStyle:'medium',timeStyle:'short'});
        modal.querySelector('[data-summary]').textContent=`${savedAt} · ${data.path?paths[data.path.path]:'Geen pad'} · ${quantity(habits,'gewoonte','gewoontes')} · ${quantity(dates,'dag','dagen')} met registraties · ${quantity(Object.keys(s.journal).length,'dagnotitie','dagnotities')}`;
        preview.hidden=false;status.textContent='Bestand gecontroleerd. Er is nog niets gewijzigd.';
      } catch { if (attempt===request&&modal.open) status.textContent='Dit is geen geldige Manthos-back-up, of het bestand is beschadigd. Er is niets gewijzigd.'; }
    };
    check.onchange=()=>{finish.disabled=!candidate||!check.checked;};
    modal.querySelector('[data-cancel]').onclick=()=>modal.close();
    modal.querySelector('[data-save]').onclick=()=>{
      try { download();status.textContent='De download is gestart. Bewaar het bestand op een plek die jij kiest.'; }
      catch (e) { status.textContent=downloadError(e); }
    };
    finish.onclick=()=>{
      if (!candidate||!check.checked) return;
      finish.disabled=true;
      try { restore(candidate); }
      catch (e) { finish.disabled=false;status.textContent=e.name==='QuotaExceededError'?'Niet genoeg opslagruimte. Je huidige gegevens zijn niet vervangen.':'Terugzetten is niet gelukt. Controleer of deze browser lokale opslag toestaat.'; return; }
      status.textContent='Back-up teruggezet. De app wordt opnieuw geopend.';
      setTimeout(()=>window.location.reload(),250);
    };
    modal.addEventListener('close',()=>{++request;modal.remove();},{once:true});
    document.body.append(modal);modal.showModal();
  }
  function mount() {
    const target=document.getElementById('manthos-backup');
    if (!target||target.querySelector('.mh-backup')) return;
    const card=document.createElement('details');card.className='mh-backup';
    card.innerHTML=`<summary>Back-up van je gegevens</summary><p>Bewaar je pad, doelen, gewoontes, registraties, opgeslagen notities en foto’s in één bestand. Het bestand is niet versleuteld. Bewaar het op een plek die alleen jij kunt openen.</p>
      <div class="mh-backup-actions"><button type="button" class="mh-backup-button" data-save>Back-up downloaden</button><button type="button" class="mh-backup-button" data-open>Back-up terugzetten</button></div>
      <p role="status" class="mh-backup-status"></p>`;
    card.querySelector('[data-save]').onclick=()=>{
      const status=card.querySelector('[role=status]');
      try { download();status.textContent='De download is gestart. Bewaar het bestand voor je volgende telefoon of browser.'; }
      catch (e) { status.textContent=downloadError(e); }
    };
    card.querySelector('[data-open]').onclick=openRestore;
    target.append(card);
  }
  window.MANTHOS_BACKUP=Object.freeze({openRestore});
  mount();
  new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
})();
