(()=>{
const COMMUNITY='https://manthos.mn.co';
const MEMBERSHIP='https://www.manthos.nl/?utm_source=manthos_habits&utm_medium=app&utm_campaign=gratis_lid';
const goalPeriods=[['30','30 dagen'],['90','90 dagen'],['365','1 jaar']];
const NU_IMG='assets/navigation/Manthos-nu.png';
const baseReview=window.review;
const reviewDrafts=new Map();
const baseChange=window.chg;
const inviteKey='manthos.habits.member-invite-shown.v1';
const inviteDayKey='manthos.habits.member-invite-day.v2';
let inviteDay='';
const anyLogs=()=>Object.values(S.logs).some(log=>Object.values(log||{}).some(n=>Number(n)>0));
function stored(k){try{return localStorage.getItem(k);}catch{return null;}}
function shouldOfferFirstInvite(){return !inviteDay&&!stored(inviteDayKey)&&stored(inviteKey)!=='1'&&!anyLogs();}
function rememberFirstInvite(){
  inviteDay=key();
  try{localStorage.setItem(inviteDayKey,inviteDay);}catch{ /* Registration is already saved. */ }
}
function offerToday(){return (inviteDay||stored(inviteDayKey))===key()&&anyLogs();}
const pathState=()=>window.MANTHOS_PATHS?.state?.();
const pathMeta=()=>{const s=pathState();return s?window.MANTHOS_PATHS.paths[s.path]:null};
const dateStamp=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
function inPartialStartWeek(s,day=new Date()){
  if(!s?.start)return false;
  const start=new Date(s.start);
  if(!Number.isFinite(+start))return false;
  const first=monday(start);
  return key(start)!==key(first)&&key(first)===key(monday(day));
}
function weekOverview(s,weekly,target){
  const partial=inPartialStartWeek(s);
  return partial
    ? `<p class="mh-progress-line"><b>Startweek:</b> ${weekly?weekly+'× gedaan.':'Begin vandaag.'} Eerste volle week start maandag.</p>`
    : `<p class="mh-progress-line"><b>Deze week:</b> ${weekly} van ${target} keer${weekly>=target?' <span class="mh-goal-done" aria-label="Weekdoel gehaald">✓</span>':''}</p>`;
}
const fullDayNo=()=>{
  const start=new Date(pathState()?.start||new Date());
  const elapsed=Math.round((dateStamp(new Date())-dateStamp(start))/86400000);
  return Number.isFinite(elapsed)?Math.max(1,elapsed+1):1;
};
const dayNo=()=>Math.min(30,fullDayNo());
const cycleDone=()=>fullDayNo()>30;
const ico={today:'<span class="navico navico-dot"></span>',progress:'<span class="navico navico-bars"><i></i><i></i><i></i></span>',path:'<svg class="navico navico-mountain" viewBox="0 0 28 20" aria-hidden="true"><path d="M2 18 10 7l4 5 3-4 9 10H2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m8.5 9 1.5-2 2 2" fill="none" stroke="currentColor" stroke-width="2"/></svg>'};
function openCommunity(){window.open(COMMUNITY,'_blank','noopener,noreferrer')}
function buildHeader() {
  const top=document.querySelector('.top'),avatar=top?.querySelector('.avatar'),logo=top?.querySelector('.word');
  if(!top||!avatar||!logo)return;
  if(logo.tagName==='IMG'||!logo.classList.contains('mh-dashboard-button')){
    const button=document.createElement('button');
    button.type='button';button.className='word v34-dashboard-logo mh-dashboard-button';
    button.innerHTML='<img src="./assets/navigation/Dashboard.png" alt=""><span>Dashboard</span>';
    button.onclick=()=>openDashboard(true);
    logo.replaceWith(button);
  }
  avatar.setAttribute('role','button');avatar.setAttribute('tabindex','0');avatar.setAttribute('aria-label','Profielfoto kiezen');
  avatar.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();avatar.click()}};
  let wrap=document.getElementById('v34TopActions');
  if(!wrap){wrap=document.createElement('div');wrap.id='v34TopActions';wrap.className='v34-topactions';top.insertBefore(wrap,avatar)}
  let b=document.getElementById('v34Agora');
  if(!b){b=document.createElement('button');b.type='button';b.id='v34Agora';b.className='v34-agora';b.onclick=openCommunity;wrap.appendChild(b)}
  b.innerHTML='<img src="'+NU_IMG+'" alt="">';b.classList.add('mh-manthos-link');b.setAttribute('aria-label','Manthos ledenplatform openen');b.title='Ledenplatform openen';
  if(avatar.parentElement!==wrap)wrap.appendChild(avatar);
}
function setActive(i){
  const dash=document.querySelector('.v34-dashboard-logo');
  if(i===-1)dash?.setAttribute('aria-current','page');else dash?.removeAttribute('aria-current');
  [...document.querySelectorAll('.nav')].forEach((el,j)=>{
    el.classList.toggle('v34-active',j===i);
    j===i?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current');
  });
}
function focusHeading(){
  window.scrollTo(0,0);
  const heading=document.querySelector('#main h1');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
}
function openToday(focus=false){trackerV34();if(focus)focusHeading()}
function updateBottom(){const n=[...document.querySelectorAll('.nav')];if(n.length<3)return;n[0].innerHTML=`${ico.today}<b>VANDAAG</b>`;n[0].onclick=()=>openToday(true);n[1].innerHTML=`${ico.progress}<b>VOORTGANG</b>`;n[1].onclick=()=>{progressReview();focusHeading()};n[2].innerHTML=`${ico.path}<b>MIJN PAD</b>`;n[2].onclick=()=>{myPath();focusHeading()};n[0].parentElement?.classList.add('v34-navstrip');n[0].parentElement?.setAttribute('aria-label','Tracker navigatie')}
function primaryHabit(p,s) {
  const rows=S.habits[p.pillar]||[];
  return rows.find(h=>h.id===s.habitId)||rows.find(h=>h.name===s.action);
}
function currentFocus(p,s){
  const habit=primaryHabit(p,s);
  const target=Number(s.frequency)||Number(habit?.target)||1;
  return {habit,target,weekly:habit?count(habit.id):0,today:habit?(S.logs[key()]?.[habit.id]||0):0};
}
function polishProgress(){
  setActive(1);
  const main=document.getElementById('main'),s=pathState(),p=pathMeta();
  if(!main||!s||!p)return;
  const eye=main.querySelector('.eyebrow');if(eye)eye.textContent='VOORTGANG';
  const title=main.querySelector('h1'),{habit,target}=currentFocus(p,s);
  const weekly=habit?count(habit.id,weekOf(selected).map(key)):0;
  const d=key(selected), days=weekOf(selected), current=monday();
  if(title){
    const date=document.createElement('p');date.className='mh-action-state';date.textContent=title.textContent;
    title.textContent='Voortgang';title.tabIndex=-1;title.after(date);
  }
  const dow=main.querySelector('.weeknav');
  if(dow){
    const picker=document.createElement('div');picker.className='mh-week-picker';
    const range=document.createElement('b'), fmt=d=>d.toLocaleDateString('nl-NL',{day:'numeric',month:'short'});
    range.textContent=fmt(days[0])+' t/m '+fmt(days[6]);
    const goWeek=(delta,label,char)=>{
      const btn=document.createElement('button');btn.type='button';btn.className='v34-undo';
      btn.dataset.delta=delta;btn.textContent=char;btn.setAttribute('aria-label',label);
      btn.disabled=delta>0&&days[0]>=current;
      btn.onclick=()=>{
        selected.setDate(selected.getDate()+delta*7);
        if(key(selected)>key())selected=new Date();
        progressReview();
        const continued=main.querySelector('[data-delta="'+delta+'"]');
        if(!continued?.disabled)continued?.focus({preventScroll:true});else main.querySelector('.day.active')?.focus({preventScroll:true});
      };
      return btn;
    };
    picker.append(goWeek(-1,'Vorige week','‹'),range,goWeek(1,'Volgende week','›'));dow.before(picker);
    [...dow.querySelectorAll('.day')].forEach((btn,i)=>{
      const day=key(days[i]);
      btn.removeAttribute('onclick');btn.dataset.reviewDay=day;
      btn.disabled=day>key();btn.setAttribute('aria-pressed',String(day===d));
      btn.setAttribute('aria-label',days[i].toLocaleDateString('nl-NL',{weekday:'long',day:'numeric',month:'long'}));
      btn.onclick=()=>{selected=new Date(day+'T12:00:00');progressReview();main.querySelector('.day.active')?.focus({preventScroll:true});};
    });
  }
  if(title&&!main.querySelector('.v34-cycleinfo')) title.insertAdjacentHTML('afterend',`<div class="v34-cycleinfo">
    <div><small>JOUW HUIDIGE GEWOONTE</small><b>${inPartialStartWeek(s,selected)?weekly+'× in je startweek':weekly+' van '+target+' keer'}</b></div>
    <div><small>JOUW 30 DAGEN</small><b>Dag ${dayNo()} van 30</b></div>
  </div>`);
  const input=main.querySelector('input[type="file"]');
  if(input&&!input.classList.contains('v34-fileinput')){
    input.classList.add('v34-fileinput');input.id='v34JournalFile';
    input.setAttribute('aria-label','Foto bij dagnotitie');input.tabIndex=-1;
    const note=main.querySelector('#jnote'), image=main.querySelector('#jphoto'), saveButton=main.querySelector('button[onclick="saveJournal()"]');
    const status=document.createElement('p');status.className='mh-action-state';status.setAttribute('role','status');
    note.setAttribute('aria-label','Dagnotitie');
    const saved=S.journal[d]||{};
    const draft=reviewDrafts.get(d)||{text:saved.text||'',photo:saved.photo||null};
    note.value=draft.text;
    if(draft.photo){image.src=draft.photo;image.style.display='block';}
    image.alt='Foto bij je dagnotitie';
    saveButton.removeAttribute('onclick');saveButton.textContent='Notitie opslaan';saveButton.after(status);
    const dirty=()=>{reviewDrafts.set(d,draft);status.textContent='Nog niet opgeslagen.'};
    if(reviewDrafts.has(d))dirty();
    note.oninput=()=>{draft.text=note.value;dirty();};
    input.removeAttribute('onchange');
    input.onchange=async()=>{
      const f=input.files[0];if(!f)return;
      const url=URL.createObjectURL(f);
      try{
        const photo=new Image();photo.src=url;await photo.decode();
        const scale=Math.min(1,800/Math.max(photo.width,photo.height)),canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(photo.width*scale));canvas.height=Math.max(1,Math.round(photo.height*scale));
        canvas.getContext('2d').drawImage(photo,0,0,canvas.width,canvas.height);
        draft.photo=canvas.toDataURL('image/jpeg',.68);image.src=draft.photo;image.style.display='block';dirty();
      }catch{status.textContent='Deze foto kon niet worden geopend.';}finally{URL.revokeObjectURL(url);}
    };
    saveButton.onclick=()=>{
      const previous=S.journal[d];
      S.journal[d]={text:note.value,photo:draft.photo};
      try{save();reviewDrafts.delete(d);status.textContent='Dagnotitie opgeslagen.';}
      catch{if(previous)S.journal[d]=previous;else delete S.journal[d];status.textContent='Opslaan lukt niet. Controleer de vrije opslagruimte.';}
    };
    input.insertAdjacentHTML('afterend',`<div class="v34-uploadwrap"><button type="button" class="v34-uploadbtn" onclick="document.getElementById('v34JournalFile').click()"><span>＋</span> FOTO TOEVOEGEN</button><small>Optioneel · JPG of PNG</small></div>`);
  }
}
function progressReview(){if(typeof baseReview==='function')baseReview();polishProgress()}
function habitRows(pillar,primary){
  const rows=(S.habits[pillar]||[]).filter(h=>h.id!==primary?.id);
  return rows.map(h=>{
    const today=S.logs[key()]?.[h.id]||0;
    return `<div class="habit"><div><b>${esc(h.name)}</b><small>${count(h.id)}/${Number(h.target)||1} deze week · vandaag ${today}</small></div><div class="counter"><button type="button" class="round" data-change="-1" data-habit="${esc(h.id)}" aria-label="Eén registratie voor ${esc(h.name)} terugdraaien" ${today?'':'disabled'}>−</button><span class="count">${today}</span><button type="button" class="round" data-change="1" data-habit="${esc(h.id)}" aria-label="${esc(h.name)} registreren">+</button></div></div>`;
  }).join('');
}
function supportPoints(){
  const s=pathState();
  if(!s?.extras?.length)return'';
  return`<div class="v34-support"><small>EXTRA AANDACHTSPUNTEN</small><div>${s.extras.map(x=>`<span>${esc(x)}</span>`).join('')}</div></div>`;
}
function addFocusHabit(){
  const p=pathMeta();
  if(!p)return;
  let n=prompt('Welke gewoonte wil je toevoegen?');
  if(!n?.trim())return;
  let t=Number(prompt('Hoe vaak per week?','3'));
  if(!Number.isInteger(t)||t<1||t>7)return;
  S.habits[p.pillar].push({id:p.pillar+Date.now(),name:n.trim(),target:t,v34Extra:true});
  save();trackerV34();
}
function memberInvite(firstAction=false){
  return `<aside class="v34-invite${firstAction?' mh-first-invite':''}" aria-label="Het Manthos-netwerk">
    ${firstAction?'':'<div class="eyebrow">SAMEN SCHERP BLIJVEN</div>'}
    <h2>${firstAction?'Samen verder?':'Meer uit je 30 dagen halen?'}</h2>
    <p>${firstAction?'Praat mee met andere mannen bij Manthos.':'Praat mee bij Manthos Live en wissel ervaringen uit. Lid worden is gratis én optioneel.'}</p>
    <a class="v34-invitelink" href="${MEMBERSHIP}" target="_blank" rel="noopener noreferrer">Word gratis lid op Manthos.nl <span aria-hidden="true">↗</span></a>
  </aside>`;
}
function focusActions(habit,today){
  if(!habit)return '';
  return `<div class="mh-focus-action">
    ${today>0
      ? `<p class="mh-completed" data-checked-status tabindex="-1" role="status"><span aria-hidden="true">✓</span> Vandaag gedaan${today>1?` · ${today}×`:''}</p>
      <div class="mh-secondary-actions"><button type="button" class="v34-undo" data-focus-action="undo">Terugdraaien</button><button type="button" class="mh-extra-action" data-focus-action="extra">Nog een keer registreren</button></div>`
      : '<button type="button" class="v34-log mh-check-action" data-focus-action="complete">Vink mijn actie af</button>'}
    <p class="mh-save-error" data-save-error role="status"></p>
  </div>`;
}
function writeAction(id,delta){
  const k=key(), old=S.logs[k], value=Number(old?.[id])||0;
  if(delta<0&&value<=0)return false;
  const first=delta>0&&shouldOfferFirstInvite();
  S.logs[k]={...(old||{}),[id]:Math.max(0,value+delta)};
  try{save();}catch(e){if(old)S.logs[k]=old;else delete S.logs[k];throw e;}
  if(first)rememberFirstInvite();
  return true;
}
function bindFocus(main,habit,rerender){
  if(!habit)return;
  main.querySelectorAll('[data-focus-action]').forEach(button=>button.onclick=()=>{
    if(!button.isConnected)return;
    const mode=button.dataset.focusAction;
    const current=Number(S.logs[key()]?.[habit.id])||0;
    if((mode==='complete'&&current)||(mode==='extra'&&!current))return;
    try{if(!writeAction(habit.id,mode==='undo'?-1:1))return;}
    catch{main.querySelector('[data-save-error]').textContent='Opslaan lukt niet. Controleer de vrije opslagruimte.';return;}
    rerender();
    const focus=main.querySelector(mode==='extra'?'[data-focus-action=extra]':mode==='undo'&&current===1?'[data-focus-action=complete]':'[data-checked-status]');
    focus?.focus({preventScroll:true});
  });
}
const quotePaths={
  warrior:{label:'De Krijger',ink:'#f08b9e',shape:'<path d="M5 19 18 6m-2 2 2-4 4-2-2 4-4 2M4 13l7 7M7 16l-4 4m0 0 1 1"/>'},
  guardian:{label:'De Hoeder',ink:'#f3d366',shape:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>'},
  craftsman:{label:'De Vakman',ink:'#86bdf6',shape:'<path d="M12 5c-2-2-5-2-9-1v15c4-1 7-1 9 1 2-2 5-2 9-1V4c-4-1-7-1-9 1zm0 0v15"/>'}
};
const quoteEntries=id=>window.MANTHOS_DAILY_QUOTES?.[id]||[];
const dayIndex=()=>Math.floor((dateStamp(new Date())-Date.UTC(2026,11,6))/86400000);
function currentQuote(id){
  const entries=quoteEntries(id),n=entries.length;
  return n?entries[((dayIndex()%n)+n)%n]:null;
}
const quoteIcon=t=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t.shape}</svg>`;
function quoteBody(entry){
  let link='';
  try{
    const url=new URL(entry.url);
    if(url.protocol==='https:'&&!url.username&&!url.password)
      link=` <a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer" aria-label="Bron: ${esc(entry.source)}">Bron <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5m-4 0h4v4"/></svg></a>`;
  }catch{ /* The attribution remains visible even if the reference is unavailable. */ }
  return `<blockquote>“${esc(entry.text)}”</blockquote><p class="mh-quote-author">${esc(entry.author)}${link}</p>`;
}
function quotePanel(id){
  const t=quotePaths[id],entry=currentQuote(id);
  if(!t||!entry)return '';
  return `<section class="mh-quote" style="--quote-ink:${t.ink}" aria-labelledby="mh-quote-heading">
    <h2 id="mh-quote-heading">${quoteIcon(t)} Dagquote <span>· ${t.label}</span></h2>
    <div data-daily-quote="${id}" data-quote-day="${dayIndex()}">${quoteBody(entry)}</div>
    <details class="mh-quote-library"><summary>Quotebibliotheek</summary>
      <label><span data-quote-mark>${quoteIcon(t)}</span>Kies een pad <select data-quote-select>${Object.entries(quotePaths).map(([k,v])=>`<option value="${k}"${k===id?' selected':''}>${v.label}</option>`).join('')}</select></label>
      <ul data-quote-list></ul>
    </details>
  </section>`;
}
function bindQuotePanel(main){
  const shelf=main.querySelector('.mh-quote-library');
  if(!shelf)return;
  const sel=shelf.querySelector('[data-quote-select]'),list=shelf.querySelector('[data-quote-list]');
  let rendered='';
  const update=()=>{
    if(!shelf.open||rendered===sel.value)return;
    rendered=sel.value;
    const mark=shelf.querySelector('[data-quote-mark]'),path=quotePaths[rendered];
    if(mark&&path){mark.innerHTML=quoteIcon(path);mark.style.color=path.ink;}
    list.innerHTML=quoteEntries(rendered).map(x=>`<li>${quoteBody(x)}</li>`).join('');
  };
  shelf.addEventListener('toggle',update);
  sel.addEventListener('change',update);
}
let midnightRefresh;
function refreshDailyQuote(){
  clearTimeout(midnightRefresh);
  const el=document.querySelector('[data-daily-quote]');
  if(!el)return;
  if(el.dataset.quoteDay!==String(dayIndex())){
    const entry=currentQuote(el.dataset.dailyQuote);
    if(entry){el.innerHTML=quoteBody(entry);el.dataset.quoteDay=String(dayIndex());}
  }
  const next=new Date();next.setHours(24,0,0,80);
  midnightRefresh=setTimeout(refreshDailyQuote,Math.max(100,+next-Date.now()));
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDailyQuote();});
function openDashboard(focus=false){
  const s=pathState(),p=pathMeta(),main=document.getElementById('main');
  if(!s||!p||!main)return;
  nav(null);setActive(-1);
  const {habit,target,weekly,today}=currentFocus(p,s);
  const planned=goalPeriods.filter(([id])=>S.goals[id]?.trim());
  main.innerHTML=`<h1 tabindex="-1">Dashboard</h1>
    <section class="mh-card mh-focus mh-quiet-focus" aria-labelledby="mh-focus" style="--path:${p.color}">
      <div class="mh-section-label mh-focus-tag">MIJN FOCUS</div>
      <h2 id="mh-focus">${esc(s.action||s.anchor)}</h2>
      ${focusActions(habit,today)}
      ${offerToday()?memberInvite(true):''}
      ${weekOverview(s,weekly,target)}
      ${habit?'':'<button type="button" class="v34-undo mh-to-today" data-route="today">Herstel je gewoonte in Vandaag</button>'}
    </section>
    <details class="v34-actions-extra mh-goals-panel">
      <summary>Mijn doelen ${planned.length?`<span class="mh-summary-meta">${planned.length} ingevuld</span>`:''}</summary>
      ${planned.length?`<ul class="mh-goals">${planned.map(([id,label])=>`<li><b>${label}</b><span>${esc(S.goals[id])}</span></li>`).join('')}</ul>`:''}
      <button type="button" class="v34-undo" data-route="goals">${planned.length?'Doelen aanpassen':'Doel toevoegen'}</button>
    </details>
    ${quotePanel(s.path)}`;
  bindQuotePanel(main);
  refreshDailyQuote();
  bindFocus(main,habit,openDashboard);
  main.querySelector('[data-route=today]')?.addEventListener('click',()=>openToday(true));
  main.querySelector('[data-route=goals]').onclick=()=>{
    myPath();
    const details=main.querySelector('#mh-goal-editor');
    details.open=true;
    main.querySelector('[data-goal]').focus();
  };
  if(focus)focusHeading();
}
function homeV34(){return openDashboard(true)}
function registerPillarAction(id,delta){
  const first=delta>0&&shouldOfferFirstInvite();
  baseChange(id,delta);
  if(first&&Number(S.logs[key()]?.[id])>0)rememberFirstInvite();
  if(offerToday()){
    const main=document.getElementById('main');
    const row=[...main.querySelectorAll('.habit')].find(x=>[...x.querySelectorAll('button')].some(b=>b.getAttribute('onclick')===`chg('${id}',1)`));
    if(row&&!main.querySelector('.mh-first-invite'))row.insertAdjacentHTML('afterend',memberInvite(true));
  }
}
function trackerV34(){
  const s=pathState(),p=pathMeta(),main=document.getElementById('main');
  if(!s||!p||!main)return;
  nav('track');setActive(0);
  const {habit,target,today}=currentFocus(p,s),action=s.action||s.anchor;
  const other=['Fysiek','Relaties','Ontwikkeling'].filter(x=>x!==p.pillar);
  const moreOpen=Boolean(main.querySelector('.mh-other-habits[open]'));
  main.innerHTML=`<h1 tabindex="-1">Vandaag</h1>
    ${cycleDone()?'<aside class="v34-cycle-end"><b>Je 30 dagen zijn om.</b><p>Kijk terug op wat werkte en kies wat je de komende 30 dagen wilt doen. Je oude registraties blijven bewaard.</p><button type="button" class="v34-undo" data-cycle-review>Naar voortgang</button> <button type="button" class="v34-undo" onclick="changePath()">Nieuw 30-dagenplan</button></aside>':''}
    <section class="v34-today mh-quiet-focus" style="--path:${p.color}" aria-labelledby="focus-title">
      <div class="eyebrow mh-focus-tag">MIJN FOCUS</div><h2 id="focus-title">${esc(action)}</h2>
      ${habit?focusActions(habit,today):'<button type="button" class="v34-undo" data-repair>Gewoonte herstellen</button>'}
      ${offerToday()?memberInvite(true):''}
    </section>
    <details class="v34-actions-extra mh-other-habits" ${moreOpen?'open':''}><summary>Andere gewoontes</summary>
      ${supportPoints()}
      ${habitRows(p.pillar,habit)}
      <button class="v34-addhabit" onclick="addFocusHabit()"><span>＋</span><div><b>Gewoonte toevoegen</b><small>Optioneel, naast je 30-dagenfocus</small></div></button>
      <div class="v34-maint">${other.map(x=>`<button class="v34-maintbtn" onclick="page('pillar','${x}')"><span>${x}</span><b>→</b></button>`).join('')}</div>
    </details>`;
  bindFocus(main,habit,trackerV34);
  main.querySelector('[data-cycle-review]')?.addEventListener('click',()=>{progressReview();window.scrollTo(0,0)});
  main.querySelectorAll('[data-change]').forEach(button=>button.onclick=()=>{
    if(!button.isConnected)return;
    const id=button.dataset.habit,delta=Number(button.dataset.change);
    try{if(!writeAction(id,delta))return;}
    catch{const error=main.querySelector('[data-save-error]');if(error)error.textContent='Opslaan lukt niet. Controleer de vrije opslagruimte.';return;}
    trackerV34();
    [...main.querySelectorAll('[data-change]')].find(x=>x.dataset.habit===id&&x.dataset.change==='1')?.focus({preventScroll:true});
  });
  main.querySelector('[data-repair]')?.addEventListener('click',()=>{
    if(!action)return;const id=p.pillar+Date.now();
    (S.habits[p.pillar]||(S.habits[p.pillar]=[])).push({id,name:action,target,v34Primary:true});save();
    localStorage.setItem('manthos_v34_path',JSON.stringify({...s,habitId:id}));trackerV34();
  });
  avatar();
}
function browsePaths(){window.MANTHOS_PATHS?.browse?.()}
function changePath(){if(confirm('Weet je zeker dat je van pad wilt veranderen? Je huidige 30-dagenfocus wordt vervangen.'))window.MANTHOS_PATHS?.choose?.()}
function myPath(){
  const s=pathState(),p=pathMeta();if(!s||!p)return window.MANTHOS_PATHS.choose();
  nav('info');setActive(2);
  const main=document.getElementById('main');
  main.innerHTML=`<h1 tabindex="-1">Mijn pad</h1>
    <section class="v34-pathpanel mh-path-plan" style="--path:${p.color}" aria-labelledby="mh-path-focus">
      <div class="mh-section-label mh-focus-tag">MIJN FOCUS · ${p.name}</div>
      <h2 id="mh-path-focus">${esc(s.action||s.anchor)}</h2>
      <p>${Number(s.frequency)||1}× per week · ${cycleDone()?'30 dagen afgerond':`Dag ${dayNo()} van 30`}</p>
    </section>
    <section class="mh-settings" aria-label="Instellingen voor je pad">
      <div id="manthos-reminders"></div>
      <details class="v34-actions-extra"><summary>Mijn plan</summary>
        <div class="v34-pathactions"><button onclick="browsePaths()">Bekijk de paden</button><button onclick="changePath()">Wijzig mijn plan</button></div>
      </details>
      <details id="mh-goal-editor" class="v34-actions-extra"><summary>Mijn doelen</summary>
        ${goalPeriods.map(([k,label])=>`<label class="v34-goal-label">${label}<input maxlength="160" data-goal="${k}" value="${esc(S.goals[k])}" placeholder="Voeg een doel toe"></label>`).join('')}
        <p role="status" class="mh-action-state" data-goals-status></p>
      </details>
      <div id="manthos-backup"></div>
      ${!window.MANTHOS_INSTALL?.isStandalone?.()?'<button type="button" class="v34-undo" data-install-app>Installeer de app</button>':''}
      <button class="v34-undo mh-help" onclick="v34How()">Uitleg en gegevens</button>
    </section>
    ${memberInvite()}`;
  main.querySelector('[data-install-app]')?.addEventListener('click',()=>window.MANTHOS_INSTALL?.show?.());
  main.querySelectorAll('[data-goal]').forEach(input=>input.onchange=()=>{S.goals[input.dataset.goal]=input.value.trim();save();main.querySelector('[data-goals-status]').textContent='Doel opgeslagen.'});
  avatar();
}
function how(){document.getElementById('main').innerHTML=`<button class="v34-backbtn" onclick="myPath()">← Mijn pad</button><div class="eyebrow">HOE WERKT HET?</div><h1>Hou het simpel.</h1><div class="v34-howgrid"><div><span>◎</span><b>RICHTING</b><p>Kies 30 dagen waar het werk ligt.</p></div><div><span>↻</span><b>HERHALING</b><p>Maak gedrag klein en concreet.</p></div><div><span>✓</span><b>DOEN</b><p>Registreer wat je echt uitvoert.</p></div><div><span class="v34-barsicon"><i></i><i></i><i></i></span><b>VOORTGANG</b><p>Kijk terug, zie je patroon en stuur bij.</p></div></div><section class="v34-why"><div class="eyebrow">WAAROM WERKT DIT?</div><h2>Gedrag groeit beter in een duidelijke omgeving.</h2><p>Een tracker maakt zichtbaar wat je daadwerkelijk doet. Maar alleen informatie verandert weinig. Richting, herhaling, terugkijken en mensen om je heen die dezelfde standaard serieus nemen maken gedrag sterker en beter vol te houden.</p><p>Daarom staat Manthos Habits niet los van Manthos. De tracker helpt je koers houden. De community voegt ritme, gesprekken en een sterke cultuur toe. Je hoeft geen lid te zijn om deze tracker te gebruiken, maar als je merkt dat je meer uit je omgeving wilt halen, kun je gratis aansluiten.</p><button class="v34-whybtn" onclick="window.open('${COMMUNITY}','_blank')"><img src="${NU_IMG}" alt="Manthos NU"><span>BEKIJK MANTHOS NU GRATIS</span></button></section><details class="v34-details"><summary>Gegevens & onderbouwing</summary><p>Je trackerdata staat lokaal op dit apparaat. Wis je browser- of appgegevens, dan kan die lokale data verloren gaan.</p></details>`}
function openTodayFromLink(){
  if(location.hash!=='#vandaag'||!pathState())return false;
  try{history.replaceState(history.state,'',location.pathname+location.search);}catch{ /* A notification can still open Vandaag. */ }
  openToday(true);
  return true;
}
function installOverrides(fromPlan=false){
  window.chg=registerPillarAction;window.home=homeV34;window.tracker=trackerV34;window.trackerV34=trackerV34;
  window.myPath=myPath;window.v34How=how;window.browsePaths=browsePaths;window.changePath=changePath;
  window.addFocusHabit=addFocusHabit;window.review=progressReview;
  document.getElementById('v34Reset')?.remove();buildHeader();updateBottom();document.getElementById('v34Trigger')?.remove();
  if(pathState()&&!openTodayFromLink())openDashboard(fromPlan===true);
}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.kind==='manthos-open-today')openToday(true)});
window.addEventListener('hashchange',openTodayFromLink);
window.addEventListener('pageshow',e=>{if(e.persisted&&pathState()&&!document.getElementById('v34Onboarding')&&!openTodayFromLink())openDashboard();});
window.addEventListener('manthos:path-selected',()=>setTimeout(()=>installOverrides(true),0));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(installOverrides,50));else setTimeout(installOverrides,50);
})();