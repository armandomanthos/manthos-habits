(() => {
  'use strict';
  const base = new URL('./', document.currentScript.src);
  const localKey = 'manthos.habits.reminder.v1';
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const support = isSecureContext && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Amsterdam';
  let api = null, registration = null, serverKey = null, loaded = false, busy = false, enabled = false, activeCard, notice = '', syncError = false;
  const read = () => {
    try { return JSON.parse(localStorage.getItem(localKey)) || {}; } catch { return {}; }
  };
  const write = data => localStorage.setItem(localKey, JSON.stringify(data));
  const displayCache = 'mh-notification-display';
  const displayKey = new URL('./.notification-display', base);
  const localGoal = () => {
    const plan = window.MANTHOS_PATHS?.state?.();
    const meta = window.MANTHOS_PATHS?.paths?.[plan?.path];
    if (!meta || !plan.action) return null;
    return { title: meta.name + ' · Tijd voor je actie', action: Array.from(String(plan.action).replace(/\s+/gu, ' ').trim()).slice(0, 80).join('') };
  };
  async function saveDisplay(show) {
    const cache = await caches.open(displayCache);
    const goal = show ? localGoal() : null;
    if (goal?.action) await cache.put(displayKey, new Response(JSON.stringify(goal), {headers:{'Content-Type':'application/json'}}));
    else await cache.delete(displayKey);
  }
  function previewText(show) {
    const goal = show ? localGoal() : null;
    return goal?.action ? goal.title + ' — ' + goal.action : 'Manthos · Tijd voor je actie';
  }
  function opaqueToken() {
    return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  function publicKey(encoded) {
    return Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  }
  async function request(path, data) {
    if (!api) throw new Error('api not configured');
    const result = await fetch(new URL(path, api), {
      method: data ? 'POST' : 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
      headers: data ? { 'Content-Type': 'application/json' } : {},
      body: data ? JSON.stringify(data) : undefined
    });
    if (!result.ok) {
      const problem = await result.json().catch(() => ({}));
      const error = new Error('request failed: ' + result.status);
      error.code = problem.code;
      throw error;
    }
    return result.json();
  }
  function statusText() {
    if (!loaded) return ['Laden…', 'Meldingen controleren…'];
    if (ios && !installed) return ['Niet beschikbaar', 'Open de app vanaf je beginscherm voor push.'];
    if (!support) return ['Niet beschikbaar', 'Deze browser ondersteunt geen push.'];
    if (syncError) return ['Onbekend', 'Pushstatus niet bereikbaar. Probeer het later opnieuw.'];
    if (!api || !registration || !serverKey) return ['Niet beschikbaar', 'Push is niet beschikbaar. Een agendaherinnering kan wel.'];
    if (Notification.permission === 'denied') return ['Geblokkeerd', 'Sta meldingen toe in je toestel- of browserinstellingen.'];
    if (enabled) {
      const time = read().time;
      return [/^\d{2}:\d{2}$/.test(time || '') ? 'Aan · ' + time : 'Aan', 'Dagelijkse push staat aan.'];
    }
    return ['Uit', 'Dagelijkse push staat uit.'];
  }
  function update() {
    if (!activeCard) return;
    const permission = support && Notification.permission;
    const configured = support && (!ios || installed) && api && serverKey && registration;
    const { token } = read();
    const [set, test, stop, cal] = ['set','test','stop','calendar'].map(k => activeCard.querySelector('[data-do="'+k+'"]'));
    set.hidden = !(configured && permission !== 'denied');
    set.textContent = enabled ? 'Tijd opslaan' : 'Push aanzetten';
    test.hidden = !(configured && enabled && permission === 'granted');
    stop.hidden = !(configured && token);
    [set,test,stop,cal].forEach(b => { b.disabled = busy; });
    const [shortStatus, status] = statusText();
    activeCard.querySelector('[data-short-status]').textContent = shortStatus;
    activeCard.querySelector('[data-status]').textContent = status;
    activeCard.querySelector('[data-push-consent]').hidden = set.hidden || enabled;
    activeCard.querySelector('[data-notice]').textContent = notice;
  }
  function updatePreview(card) {
    if (!card) return;
    const show = card.querySelector('[data-show-action]');
    const hasAction = Boolean(localGoal()?.action);
    show.closest('label').hidden = !hasAction;
    const example = card.querySelector('[data-preview]');
    example.hidden = !(show.checked && hasAction);
    example.textContent = example.hidden ? '' : previewText(true);
  }
  function mount() {
    const target = document.getElementById('manthos-reminders');
    if (!target || target.querySelector('.mh-reminders')) return;
    const card = document.createElement('details');
    card.className = 'mh-reminders';
    card.innerHTML = `<summary class="mh-reminder-summary"><span>Herinnering</span><span data-short-status></span></summary>
      <p data-status></p>
      <form>
        <label class="mh-reminder-time">Tijd <input type="time" required value="19:00"></label>
        <p data-push-consent hidden>Dagelijkse melding. Voor push delen we je toestelinschrijving, tijdstip en tijdzone met Cloudflare.</p>
        <div class="mh-reminder-controls">
          <button type="submit" data-do="set" hidden>Push aanzetten</button>
          <button type="button" data-do="calendar">Download voor agenda</button>
          <button type="button" data-do="test" hidden>Testmelding sturen</button>
          <button type="button" data-do="stop" hidden>Push uitzetten</button>
        </div>
        <details class="mh-reminder-help">
          <summary>Hoe werkt dit?</summary>
          <p>Push kan op je vergrendelscherm verschijnen. Zonder actie is de melding algemeen. Je doelen, gewoontes en voortgang blijven op dit toestel.</p>
          <label class="mh-reminder-choice" hidden><input type="checkbox" data-show-action> Toon mijn actie in de herinnering</label>
          <p data-preview class="mh-reminder-preview" hidden></p>
          <p>Importeer de download in je agenda voor een dagelijkse herinnering. Je agenda kan de tekst synchroniseren of delen.</p>
          <p>Voor push bewaart Cloudflare je toestelinschrijving, tijdstip en tijdzone. Die inschrijving vervalt als je de app ongeveer een maand niet opent.</p>
        </details>
      </form>
      <p data-notice role="status" aria-live="polite"></p>`;
    target.append(card);
    activeCard = card;
    const form = card.querySelector('form'), time = card.querySelector('[type=time]'), show = card.querySelector('[data-show-action]');
    show.checked = Boolean(read().showAction);
    updatePreview(card);
    show.addEventListener('change', () => {
      write({...read(), showAction:show.checked});
      updatePreview(card);
      void saveDisplay(show.checked).catch(() => {
        if (enabled) { notice = 'De weergave van je pushmelding kon niet worden bijgewerkt.'; update(); }
      });
    });
    const savedTime = read().time;
    if (/^\d{2}:\d{2}$/.test(savedTime || '')) time.value = savedTime;
    form.addEventListener('submit', event => { event.preventDefault(); void enable(time.value); });
    card.querySelector('[data-do=stop]').addEventListener('click', () => void disable());
    card.querySelector('[data-do=test]').addEventListener('click', () => void test());
    card.querySelector('[data-do=calendar]').addEventListener('click', () => calendar(time.value, show.checked));
    update();
  }
  async function action(run, failure) {
    if (busy) return;
    busy = true;
    notice = '';
    update();
    try { await run(); } catch (error) {
      const messages = {
        capacity: 'De gratis pushplekken zijn momenteel vol. Gebruik voorlopig een kalenderherinnering.',
        existing_subscription: 'Dit toestel heeft nog een eerdere pushinschrijving. Zet push uit en probeer het opnieuw.',
        test_limit: 'Je kunt één testmelding per 24 uur aanvragen.',
        rate_limit: 'Er zijn te veel pogingen gedaan. Wacht even en probeer opnieuw.'
      };
      notice = Object.hasOwn(messages, error?.code) ? messages[error.code] : failure;
    }
    finally { busy = false; update(); }
  }
  function enable(time) {
    if (!api || !registration || !serverKey || !/^\d{2}:\d{2}$/.test(time)) return;
    return action(async () => {
      // The permission call is made directly in response to the submit gesture,
      // before waiting for a network request or the service worker.
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') { notice = 'Er is geen toestemming gegeven voor pushmeldingen.'; return; }
      const previous = read();
      const token = previous.token || opaqueToken();
      write({ ...previous, token });
      const old = await registration.pushManager.getSubscription();
      const subscription = old || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey(serverKey) });
      try {
        await request('v1/subscribe', { token, subscription: subscription.toJSON(), time, zone });
      } catch (error) {
        if (!old) await subscription.unsubscribe().catch(() => {});
        throw error;
      }
      enabled = true;
      syncError = false;
      write({ ...read(), token, time });
      notice = 'Je herinnering is opgeslagen voor ' + time + '.';
    }, 'Opslaan is niet bevestigd. Controleer je verbinding en probeer opnieuw.');
  }
  function disable() {
    return action(async () => {
      const current = read();
      if (current.token) await request('v1/unsubscribe', { token: current.token });
      enabled = false;
      syncError = false;
      write({ time: current.time, showAction:current.showAction });
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe().catch(() => {});
      notice = 'Pushherinneringen staan uit.';
    }, 'Uitschakelen is niet bevestigd. Probeer opnieuw of blokkeer meldingen in je toestelinstellingen.');
  }
  function test() {
    return action(async () => {
      await request('v1/test', { token: read().token });
      notice = 'De testmelding is aangevraagd. Geef het even de tijd.';
    }, 'De testmelding kon niet worden aangevraagd. Probeer het later opnieuw.');
  }
  function icsText(value) { return value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&'); }
  function foldLine(value) {
    const encoder = new TextEncoder();
    let line = '', bytes = 0, output = '';
    for (const char of value) {
      const n = encoder.encode(char).length;
      if (bytes + n > 75) { output += line + '\r\n'; line = ' '; bytes = 1; }
      line += char; bytes += n;
    }
    return output + line;
  }
  function calendar(time, show) {
    if (!/^\d{2}:\d{2}$/.test(time)) return;
    const selected = new Date();
    const [hour, min] = time.split(':').map(Number);
    selected.setHours(hour, min, 0, 0);
    if (+selected <= Date.now()) selected.setDate(selected.getDate() + 1);
    const n = v => String(v).padStart(2,'0');
    const stamp = d => d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    const local = selected.getFullYear() + n(selected.getMonth()+1) + n(selected.getDate()) + 'T' + n(hour) + n(min) + '00';
    const appUrl = new URL('#vandaag', base).href;
    const goal = show ? localGoal() : null;
    const summary = icsText(goal?.action ? goal.title + ': ' + goal.action : 'Manthos · Tijd voor je actie');
    const lines = [
      'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Manthos//Habit Tracker//NL','CALSCALE:GREGORIAN',
      'BEGIN:VEVENT','UID:manthos-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '@manthos.nl',
      'DTSTAMP:' + stamp(new Date()),'DTSTART:' + local,'DURATION:PT5M','RRULE:FREQ=DAILY',
      'SUMMARY:' + summary,'DESCRIPTION:Open Manthos om je actie te registreren.','URL:' + appUrl,
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:' + summary,'TRIGGER:-PT0M','END:VALARM','END:VEVENT','END:VCALENDAR',''
    ];
    const url = URL.createObjectURL(new Blob([lines.map(foldLine).join('\r\n')], {type:'text/calendar;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url; a.download = 'manthos-herinnering.ics';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    notice = 'Open het gedownloade bestand en voeg het toe in je kalender. Daar kun je de herinnering ook weer verwijderen.';
    update();
  }
  async function setup() {
    if (!support || (ios && !installed)) { loaded = true; update(); return; }
    try {
      const result = await fetch(new URL('push-config.json', base), { cache:'no-store', credentials:'same-origin', signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
      const config = await result.json();
      if (!config.apiBase) return;
      const proposed = new URL(config.apiBase, base);
      if ((proposed.protocol !== 'https:' && !(proposed.protocol === 'http:' && ['localhost','127.0.0.1'].includes(proposed.hostname))) || proposed.username || proposed.password || proposed.hash || proposed.search) return;
      if (!proposed.pathname.endsWith('/')) proposed.pathname += '/';
      api = proposed;
      const details = await request('v1/config');
      if (!/^[\w-]{87}$/.test(details.vapidPublicKey)) return;
      serverKey = details.vapidPublicKey;
      registration = await Promise.race([navigator.serviceWorker.ready, new Promise(resolve => setTimeout(() => resolve(null), 6500))]);
      const current = read();
      if (current.token && registration) {
        const [saved, local] = await Promise.all([request('v1/status', { token: current.token }), registration.pushManager.getSubscription()]);
        enabled = Boolean(saved.enabled && local && Notification.permission === 'granted');
        // If permission is revoked, stop server-side delivery when the app is next opened.
        if (saved.enabled && !enabled) await request('v1/unsubscribe', { token: current.token });
      }
    } catch { if (read().token) syncError = true; }
    finally { loaded = true; update(); }
  }
  new MutationObserver(list => {
    if (list.some(record => Array.from(record.addedNodes).some(node => node.nodeType === 1 && (node.id === 'manthos-reminders' || node.querySelector('#manthos-reminders'))))) mount();
  }).observe(document.body, { childList: true, subtree: true });
  mount();
  void saveDisplay(Boolean(read().showAction)).catch(() => {});
  window.addEventListener('manthos:path-selected', () => {
    updatePreview(activeCard);
    void saveDisplay(Boolean(read().showAction)).catch(() => {});
  });
  void setup();
})();
