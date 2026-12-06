(()=>{
const KEY='manthos_v34_path';
const paths={warrior:{name:'DE KRIJGER',sub:'CAPACITEIT',color:'#A73348',icon:'⚔',image:'assets/archetypes/Krijger-card.webp',tag:'Bouw capaciteit die jij en je omgeving waard zijn.',intro:'Vroeger kon je het je simpelweg niet veroorloven om fysiek totaal nutteloos te zijn. Tegenwoordig kan dat prima. Comfort is mooi, totdat je lichaam iets moet kunnen.',question:'Is jouw lichaam en hoofd nog in staat om te leveren als het nodig is?',anchor:'Een Krijger moet kunnen bewegen.',choices:['Krachttraining','Hardlopen','Wandelen','Vechtsport','Fietsen','Zwemmen','Anders'],actions:{'Krachttraining':'Doe een gerichte krachttraining','Hardlopen':'Ga bewust hardlopen','Wandelen':'Maak een stevige wandeling','Vechtsport':'Train je vechtsport','Fietsen':'Maak een gerichte fietsrit','Zwemmen':'Ga zwemmen'},suggest:['Slaap','Voeding','Conditie','Herstel','Mentale weerbaarheid'],pillar:'Fysiek'},guardian:{name:'DE HOEDER',sub:'VERANTWOORDELIJKHEID',color:'#F5C400',icon:'⬡',image:'assets/archetypes/Hoeder-card.webp',tag:'Breng rust waar anderen op kunnen bouwen.',intro:'Een huis, relatie, gezin, vriendschappen, geld en een agenda onderhouden zichzelf verdomd slecht. De Hoeder probeert niet alles te controleren. Hij zorgt vooral dat hij geen extra chaos toevoegt.',question:'Waar moet jij meer rust en verantwoordelijkheid brengen?',anchor:'Waar moet jij meer rust brengen?',choices:['In mijn hoofd','In mijn huis','In mijn relatie','In mijn gezin','In mijn financiën','In mijn agenda','Anders'],actions:{'In mijn hoofd':'Plan bewust een moment zonder ruis','In mijn huis':'Pak één stuk chaos of achterstallig onderhoud aan','In mijn relatie':'Plan bewust onverdeelde tijd met je partner','In mijn gezin':'Plan bewust onverdeelde tijd met je gezin','In mijn financiën':'Bekijk je financiën en stuur één ding bij','In mijn agenda':'Plan je week en schrap onnodige ruis'},suggest:['Aanwezig zijn','Financiën','Relatie','Gezin','Orde'],pillar:'Relaties'},craftsman:{name:'DE VAKMAN',sub:'MEESTERSCHAP',color:'#3978A6',icon:'⚒',image:'assets/archetypes/Vakman-card.webp',tag:'Bouw meesterschap dat ergens toe dient.',intro:'Een vakman werd uiteindelijk op iets simpels beoordeeld: kon hij zijn vak of niet? Niet hoeveel hij erover gelezen had, maar wat hij daadwerkelijk kon maken, oplossen of uitvoeren.',question:'Wat moet jij leren om beter te worden in wat je doet?',anchor:'Leer wat nodig is. Niet alleen wat leuk is.',choices:['Vakinhoudelijke kennis','Praktische vaardigheid','Communicatie','Leiderschap','Technologie','Schrijven / spreken','Iets waar ik nu slecht in ben','Anders'],actions:{'Vakinhoudelijke kennis':'Werk gericht aan kennis die je vak beter maakt','Praktische vaardigheid':'Oefen bewust één praktische vaardigheid','Communicatie':'Oefen bewust een communicatievaardigheid','Leiderschap':'Werk gericht aan één leiderschapsvaardigheid','Technologie':'Leer en oefen een technologie die je nodig hebt','Schrijven / spreken':'Train bewust je schrijven of spreken','Iets waar ik nu slecht in ben':'Oefen bewust iets wat je nu nog niet goed kunt'},suggest:['Gericht leren','Oefenen','Feedback vragen','Deep work','Vakliteratuur'],pillar:'Ontwikkeling'}};
let draft,browseOnly=false;
const DEFAULT_FREQUENCY=3;
const weeklyHabits=new Set(['In mijn agenda','In mijn financiën']);
function recommendedFrequency(path,choice){
  return path==='guardian'&&weeklyHabits.has(choice)?1:DEFAULT_FREQUENCY;
}
function newDraft(path=null){return {path,action:null,freq:DEFAULT_FREQUENCY,manualFrequency:false}}
const copy={
  warrior:'Train, beweeg of werk aan je herstel.',
  guardian:'Pak iets aan in je gezin, thuis of in je agenda.',
  craftsman:'Leer of oefen iets dat je beter maakt in je werk.'
};
const state=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const saveState=x=>localStorage.setItem(KEY,JSON.stringify(x));
function safe(value){return typeof esc==='function'?esc(value):''}
function shell(html){
  let o=document.getElementById('v34Onboarding');
  if(!o){o=document.createElement('div');o.id='v34Onboarding';o.className='p34-overlay';document.body.appendChild(o)}
  o.innerHTML=`<section class="p34-shell" aria-label="Kies je 30-dagenfocus">${html}</section>`;
  o.scrollTop=0;
  document.querySelector('.app')?.setAttribute('inert','');
  document.querySelector('.bottom')?.setAttribute('inert','');
  o.querySelector('h1')?.focus({preventScroll:true});
  return o;
}
function close(){
  document.getElementById('v34Onboarding')?.remove();
  document.querySelector('.app')?.removeAttribute('inert');
  document.querySelector('.bottom')?.removeAttribute('inert');
}
function choose(){browseOnly=false; draft=newDraft();renderChoices()}
function browse(){browseOnly=true; draft=newDraft();renderChoices()}
function renderChoices(){
  const returning=Boolean(paths[state()?.path]);
  const lead=browseOnly?'Bekijk de drie paden. Je huidige plan blijft staan.':'Kies één haalbare gewoonte. Hou bij hoe vaak je die doet en zie na een week wat werkt.';
  const o=shell(`${returning?'<button type="button" class="p34-back" data-return>Terug naar mijn pad</button>':''}
    <div class="p34-kicker">MANTHOS HABITS · ${browseOnly?'DE DRIE PADEN':'STAP 1 VAN 2'}</div>
    <h1 tabindex="-1">${browseOnly?'Waar staat elk pad voor?':'Eén gewoonte. 30 dagen.'}</h1>
    <p class="p34-lead">${lead}</p>
    <div class="p34-cards">${Object.entries(paths).map(([k,p])=>`
      <button type="button" class="p34-card ${k}" data-path="${k}" style="--path:${p.color}">
        <span class="p34-art"><img src="${p.image}" alt="" decoding="async"></span>
        <span class="p34-cardcontent"><b>${p.name}</b><small class="p34-cardline">${copy[k]}</small></span><span class="p34-next" aria-hidden="true">→</span>
      </button>`).join('')}</div>
    <p class="p34-foot">Gratis te gebruiken, zonder account. Je voortgang blijft op dit apparaat.</p>
    ${returning?'':'<button type="button" class="p34-back mh-backup-welcome" data-restore>Al een back-up? Zet die terug</button>'}`);
  o.querySelector('[data-return]')?.addEventListener('click',()=>{close();window.myPath?.()});
  o.querySelector('[data-restore]')?.addEventListener('click',()=>window.MANTHOS_BACKUP?.openRestore?.());
  o.querySelectorAll('[data-path]').forEach(b=>b.onclick=()=>detail(b.dataset.path));
}
function detail(k){
  if(draft.path!==k) draft=newDraft(k);
  const p=paths[k], options=p.choices.filter(x=>x!=='Anders');
  const o=shell(`<section class="p34-detail" style="--path:${p.color}">
    <button type="button" class="p34-back" data-back>← Andere paden</button>
    <header class="p34-detailintro"><div class="p34-kicker">${browseOnly?p.sub:'STAP 2 VAN 2 · '+p.name}</div>
    <h1 tabindex="-1">${browseOnly?p.name:'Wat ga je doen?'}</h1>
    <p class="p34-lead">${browseOnly?p.tag:'Kies iets dat ook lukt in een drukke week.'}</p></header>
    ${browseOnly?`<p>${p.intro}</p><blockquote>${p.question}</blockquote><button class="p34-confirm" data-done>Terug naar mijn pad</button>`:`
    <form class="p34-plan">
      <fieldset><legend>Kies je gewoonte</legend><div class="p34-options">
        ${options.map(x=>`<label class="p34-choice"><input type="radio" name="habit" value="${safe(x)}" ${draft.action===x?'checked':''} required><span>${safe(p.actions[x]||x)}</span></label>`).join('')}
        <label class="p34-choice"><input type="radio" name="habit" value="Anders" ${draft.action==='Anders'?'checked':''} required><span>Eigen gewoonte</span></label>
      </div></fieldset>
      <label class="p34-custom" ${draft.action==='Anders'?'':'hidden'}>Schrijf op wat je gaat doen
        <input name="custom" maxlength="80" placeholder="Bijv. na het eten 10 minuten wandelen" value="${safe(draft.custom)}">
      </label>
      <label class="p34-frequency">Hoe vaak per week?
        <select name="frequency">${[1,2,3,4,5,6,7].map(n=>`<option value="${n}" ${n===draft.freq?'selected':''}>${n}× per week</option>`).join('')}</select>
      </label>
      <button class="p34-confirm" type="submit">Start mijn 30 dagen</button>
    </form>`}
  </section>`);
  o.querySelector('[data-back]').onclick=renderChoices;
  if(browseOnly){o.querySelector('[data-done]').onclick=()=>{close();window.myPath?.()};return}
  const form=o.querySelector('form'),custom=form.elements.custom,frequency=form.elements.frequency;
  function update(changed=''){
    draft.action=form.elements.habit.value;
    if(changed==='frequency')draft.manualFrequency=true;
    if(changed==='habit'&&!draft.manualFrequency)frequency.value=String(recommendedFrequency(k,draft.action));
    draft.freq=Number(frequency.value);
    draft.custom=custom.value;
    const own=draft.action==='Anders';
    custom.closest('label').hidden=!own;
    custom.required=own;
    if(own&&changed==='habit')custom.focus();
  }
  form.addEventListener('change',e=>update(e.target.name));
  form.addEventListener('input',e=>{if(e.target===custom)custom.setCustomValidity('')});
  form.onsubmit=e=>{
    e.preventDefault();update();
    const action=draft.action==='Anders'?draft.custom.trim():p.actions[draft.action];
    if(!action){custom.setCustomValidity('Vul een concrete gewoonte in.');custom.reportValidity();return}
    finish(p,action);
  };
  update();
}
function finish(p,action){
  const now=new Date(),end=new Date(now),previous=state(),originalTarget=Number(draft.freq);
  end.setDate(end.getDate()+30);
  const rows=S.habits[p.pillar]||(S.habits[p.pillar]=[]);
  let habit=rows.find(h=>h.name===action);
  if(!habit){habit={id:p.pillar+Date.now()+Math.random(),name:action,target:originalTarget,v34Primary:true};rows.push(habit)}
  save();
  saveState({path:draft.path,anchor:draft.action==='Anders'?action:draft.action,action,habitId:habit.id,frequency:originalTarget,extras:[],start:now.toISOString(),end:end.toISOString(),cycles:(previous?.cycles||0)+1,history:previous?.history||[]});
  apply();close();
  window.dispatchEvent(new CustomEvent('manthos:path-selected',{detail:state()}));
}
function apply(){
  const p=paths[state()?.path];
  if(!p)return false;
  document.documentElement.style.setProperty('--v34-accent',p.color);
  document.body.dataset.v34Path=state().path;
  return true;
}
window.MANTHOS_PATHS={paths,state,choose,browse,apply};
function init(){if(!apply())choose()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
