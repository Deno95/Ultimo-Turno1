/* Each write replaces one complete snapshot. The last verified slot and all
   pre-2.0 data remain available while the new snapshot is being committed. */
(function(host) {
  'use strict';
  const SOLO = 'ultimo-turno.progress.1';
  const PAIR = 'ultimo-turno.coop.progress.1';
  const TIRANA = 'turno.tirana';
  const HERO = 'turno.hero';
  const HEROES = 'turno.heroes';
  const LEDGER = 'turno.ledger';
  const VARIANT = 'turno.finale';
  const SETTINGS = ['turno.settings', 'turno.access.1', 'turno.touchLayout'];
  const FLAGS = ['turno.waveHaptics', 'turno.guide'];
  const KEYS = [SOLO, PAIR, TIRANA, HERO, HEROES, LEDGER, VARIANT, ...SETTINGS, ...FLAGS];
  const SLOTS = ['turno.profile.2.a', 'turno.profile.2.b'];
  const BEFORE_IMPORT = 'turno.beforeImport.2';
  const LAST = 13;
  const MAX_SIZE = 24576;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
  const levelNumber = value => Number.isInteger(value) && value >= 1 && value <= LAST;
  const heroIds = ['edo', 'salo', 'aaron', 'skanderbeg', 'custom'];
  const gearKeys = Object.freeze(['damage','rate','reload']);
  const gearLimit = 3;
  const boostKeys = Object.freeze(['damage', 'speed', 'reload']);
  const prices = Object.freeze({boost:1500000, sword:3000000, saw:50000000});
  const boostLimit = 4;
  let ledgerObserver;
  const strings = data => Array.isArray(data) ? [...new Set(data.filter(x => typeof x === 'string'))] : [];
  const saveError = 'Salvataggio non riuscito. Verifica lo spazio disponibile e riprova.';
  let warning = '', timeout, toast;

  function report(message) {
    warning = message;
    if (!host.document?.body) return;
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'profileWarning';
      toast.setAttribute('role','alert');
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(timeout);
    timeout = setTimeout(() => { toast.hidden = true; }, 6500);
  }

  function progress(value, solo) {
    const source = object(value) ? value : {};
    let unlocked = Math.max(1, Math.min(LAST, Math.trunc(Number(source.unlocked)) || 1));
    // The former nine-stage campaign marked stage 9 as the end of the game.
    if (solo && source.completed === true && unlocked === 9) unlocked = 10;
    const best = {};
    for (let n = 1; n <= LAST; n++) {
      const points = source.best?.[n];
      if (nonnegative(points)) best[n] = points;
    }
    const cleared = new Set(Array.isArray(source.cleared) ? source.cleared.filter(levelNumber) : []);
    for (let n = 1; n < unlocked; n++) cleared.add(n);
    if (source.completed === true && unlocked === LAST) cleared.add(LAST);
    while (unlocked < LAST && cleared.has(unlocked)) unlocked++;
    return {unlocked, best, completed:unlocked === LAST && cleared.has(LAST),
      cleared:[...cleared].sort((a,b) => a-b)};
  }

  function normalizeGear(gear,owned) {
    // Older v2 profiles have no per-item progression. Only purchased items
    // and the starter can hold levels. A corrupt transfer must not cost Lek.
    const result = {};
    if (gear === undefined) return result;
    if (!object(gear)) throw Error('Potenziamenti non validi.');
    for (const [id,levels] of Object.entries(gear)) {
      if (!/^[a-z][a-z0-9]{0,20}$/.test(id) || (id !== 'pistol' && !owned.includes(id)) ||
          !object(levels)) throw Error('Articolo non valido.');
      const clean = {};
      for (const [key,level] of Object.entries(levels)) {
        if (!gearKeys.includes(key) || !nonnegative(level) || level > gearLimit)
          throw Error('Livello di potenziamento non valido.');
        if (level) clean[key] = level;
      }
      if (Object.keys(clean).length) result[id] = clean;
    }
    return result;
  }

  function normalize(raw) {
    const fields = {
      [SOLO]:progress(raw[SOLO], true),
      [PAIR]:progress(raw[PAIR], false),
      [VARIANT]:raw[VARIANT] === 'B' ? 'B' : 'A'
    };
    if (raw[TIRANA] !== undefined) {
      const t=raw[TIRANA];
      if (!object(t) || !nonnegative(t.best) || !nonnegative(t.kills) || t.kills>480 ||
          !nonnegative(t.wave) || t.wave>6) throw Error('Record Tirana non valido.');
      fields[TIRANA]={best:t.best,kills:t.kills,wave:t.wave};
    }
    const ledger = raw[LEDGER];
    if (!object(ledger) || !nonnegative(ledger.points) || !Array.isArray(ledger.owned) ||
        !Array.isArray(ledger.upgrades) || !nonnegative(ledger.adrenaline) || ledger.adrenaline > 2 ||
        typeof ledger.skanderbeg !== 'boolean') throw Error('Saldo o inventario non valido.');
    if (ledger.customHero != null && !host.UTCustom?.valid(ledger.customHero))
      throw Error('Aspetto del personaggio non valido.');
    const owned = strings(ledger.owned);
    fields[LEDGER] = {
      points:ledger.points, owned, upgrades:strings(ledger.upgrades),
      customHero:ledger.customHero ? {...ledger.customHero} : null,
      gear:normalizeGear(ledger.gear,owned),
      adrenaline:ledger.adrenaline, skanderbeg:ledger.skanderbeg
    };
    const heroes = new Set(['edo']);
    const level = Math.max(fields[SOLO].unlocked, fields[PAIR].unlocked);
    if (level >= 4 || raw[HEROES]?.includes?.('salo')) heroes.add('salo');
    if (level >= 7 || raw[HEROES]?.includes?.('aaron')) heroes.add('aaron');
    if (ledger.skanderbeg) heroes.add('skanderbeg');
    if (ledger.customHero) heroes.add('custom');
    // The original UT2 payload has none of these optional fields. Keep
    // zero-rank entries absent, even after spending the last SAW charge.
    const saved = fields[LEDGER];
    if (ledger.boosts !== undefined) {
      if (!object(ledger.boosts)) throw Error('Potenziamenti non validi.');
      for (const [id, ranks] of Object.entries(ledger.boosts)) {
        if (!heroes.has(id) || id === 'skanderbeg' || !object(ranks))
          throw Error('Personaggio non disponibile.');
        for (const [key, rank] of Object.entries(ranks)) {
          if (!boostKeys.includes(key) || !nonnegative(rank) || rank > boostLimit)
            throw Error('Livello personaggio non valido.');
          if (rank) {
            saved.boosts ??= {};
            saved.boosts[id] ??= {};
            saved.boosts[id][key] = rank;
          }
        }
      }
    }
    if (ledger.skTier !== undefined) {
      if (!nonnegative(ledger.skTier) || ledger.skTier > 3 || (ledger.skTier && !ledger.skanderbeg))
        throw Error('Livello di Skanderbeg non valido.');
      if (ledger.skTier) saved.skTier = ledger.skTier;
    }
    if (ledger.saw !== undefined) {
      if (!owned.includes('m249') || !['ready','armed'].includes(ledger.saw))
        throw Error('Carica M249 SAW non valida.');
      saved.saw = ledger.saw;
    }
    fields[HEROES] = [...heroes];
    fields[HERO] = heroes.has(raw[HERO]) ? raw[HERO] : 'edo';
    for (const key of SETTINGS) {
      if (!object(raw[key])) continue;
      const prefs = {};
      for (const [name,val] of Object.entries(raw[key])) {
        if (!/^[a-zA-Z][a-zA-Z0-9]{0,40}$/.test(name)) continue;
        if (typeof val === 'boolean' || Number.isFinite(val) ||
            typeof val === 'string' && val.length < 50) prefs[name] = val;
      }
      fields[key] = prefs;
    }
    fields['turno.waveHaptics'] = String(raw['turno.waveHaptics']) === '1' ? '1' : '0';
    fields['turno.guide'] = raw['turno.guide'] === true;
    return fields;
  }

  function migrate(storage) {
    function legacy(key, fallback) {
      const raw = storage?.getItem(key);
      if (raw == null) return fallback;
      if (key === HERO && heroIds.includes(raw)) return raw;
      try { return JSON.parse(raw); }
      catch (_) {
        report('Alcuni dati della versione precedente sono illeggibili. La copia originale è conservata.');
        return fallback;
      }
    }
    const fields = {};
    for (const key of KEYS) if (key !== LEDGER) fields[key] = legacy(key, undefined);
    const wallet = legacy('turno.lek', null);
    const paid = wallet?.hero === 'skanderbeg';
    const balance = paid ? wallet.balance : wallet;
    const amount = Number(balance ?? (legacy('turno.points', 0) * 1000));
    fields[LEDGER] = {
      points:Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(amount) || 0)),
      owned:strings(legacy('turno.owned', [])),
      upgrades:strings(legacy('turno.upgrades', [])),
      adrenaline:Math.max(0, Math.min(2, Math.floor(legacy('turno.adrenaline', 0)) || 0)),
      skanderbeg:paid
    };
    return normalize(fields);
  }

  // Detect accidental truncation or changes when copying a save code.
  function checksum(text) {
    let n = 2166136261;
    for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
    return (n >>> 0).toString(16).padStart(8, '0');
  }
  function encode(fields, revision) {
    const payload = JSON.stringify({version:2, revision, fields})
      .replace(/[^\x00-\x7f]/g, c => '\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
    if (payload.length > MAX_SIZE) throw Error('Profilo troppo grande.');
    return 'UT2.' + checksum(payload) + '.' + host.btoa(payload);
  }
  function decode(code) {
    if (typeof code !== 'string' || code.length > MAX_SIZE*1.5) throw Error('Codice non valido.');
    const match = /^UT2\.([a-f0-9]{8})\.([A-Za-z0-9+/]+=*)$/.exec(code.replace(/\s/g,''));
    if (!match) throw Error('Formato non riconosciuto.');
    const raw = host.atob(match[2]);
    if (checksum(raw) !== match[1]) throw Error('Copia incompleta.');
    const data = JSON.parse(raw);
    if (data.version !== 2 || !nonnegative(data.revision) || !object(data.fields) ||
        !object(data.fields[SOLO]) || !object(data.fields[PAIR])) throw Error('Profilo non riconosciuto.');
    return {revision:data.revision, fields:normalize(data.fields)};
  }
  function readSlot(key) {
    const raw = storage.getItem(key);
    if (!raw) return null;
    try { return {...decode(raw), key, raw}; }
    catch (_) { return {key, raw, invalid:true}; }
  }
  let storage, current, locked = false;
  function commit(candidate, restoring = false) {
    if (locked && !restoring) {
      report('Profilo illeggibile. Apri Salvataggi per importare una copia valida.');
      return false;
    }
    try {
      const fields = normalize(candidate);
      if (current.key && JSON.stringify(fields) === JSON.stringify(current.fields) && !restoring) return true;
      const key = current.key === SLOTS[0] ? SLOTS[1] : SLOTS[0];
      const revision = current.revision + 1;
      const raw = encode(fields, revision);
      // A stale WebView must never commit old balances over a newer profile.
      if (current.key && storage.getItem(current.key) !== current.raw ||
          (readSlot(key)?.revision ?? 0) > current.revision) {
        report('Profilo modificato in un’altra sessione. Riapri il gioco prima di continuare.');
        return false;
      }
      storage.setItem(key, raw);
      if (storage.getItem(key) !== raw) throw Error('Salvataggio incompleto.');
      current = {key, revision, fields, raw};
      locked = false;
      warning = '';
      return true;
    } catch (_) {
      report(saveError);
      return false;
    }
  }
  try {
    storage = host.localStorage;
    const slots = SLOTS.map(readSlot).filter(Boolean);
    current = slots.filter(x => !x.invalid).sort((a,b) => b.revision-a.revision)[0];
    if (!current) {
      locked = slots.length > 0;
      current = {revision:0, fields:migrate(storage)};
      commit(current.fields);
    } else if (slots.some(x => x.invalid)) {
      report('Ultimo salvataggio illeggibile. Recuperata la copia valida.');
    }
  } catch (_) {
    current = {revision:0, fields:migrate(null)};
    report(saveError);
  }

  function read(key, fallback) {
    return copy(KEYS.includes(key) && current.fields[key] !== undefined ? current.fields[key] : fallback);
  }
  function write(key, value) {
    if (!KEYS.includes(key)) return false;
    if (key === LEDGER && current.fields[LEDGER].customHero) {
      const design = current.fields[LEDGER].customHero;
      if (!host.UTCustom?.valid(value?.customHero) ||
          Object.keys(design).some(k => design[k] !== value.customHero[k])) return false;
    }
    const ok = commit({...current.fields, [key]:value});
    if (ok && key === LEDGER && ledgerObserver) ledgerObserver(read(LEDGER));
    return ok;
  }

  // Keep the existing combat inventory cache synchronized with menu purchases.
  function onLedger(listener) { ledgerObserver = listener; }
  const skTier = () => current.fields[LEDGER].skTier || 0;
  const boosts = id => ({damage:0, speed:0, reload:0, ...current.fields[LEDGER].boosts?.[id]});
  const sawArmed = () => current.fields[LEDGER].saw === 'armed';
  const sawOwned = () => !!current.fields[LEDGER].saw;
  function purchase(wallet, price) {
    if (wallet.points < price) return {ok:false, msg:'Lek insufficienti.'};
    wallet.points -= price;
    return write(LEDGER, wallet) ? {ok:true} : {ok:false, msg:saveError};
  }
  function buyRank(id, key, displayed) {
    const wallet = read(LEDGER), sword = id === 'skanderbeg';
    const invalid = {ok:false, msg:'Potenziamento non disponibile.'};
    if (!current.fields[HEROES].includes(id)) return invalid;
    if (sword) {
      if (key !== 'sword' || skTier() !== displayed || displayed >= 3) return invalid;
      wallet.skTier = displayed + 1;
    } else {
      if (!boostKeys.includes(key) || boosts(id)[key] !== displayed || displayed >= boostLimit) return invalid;
      wallet.boosts ??= {};
      wallet.boosts[id] ??= {};
      wallet.boosts[id][key] = displayed + 1;
    }
    return purchase(wallet, sword ? prices.sword : prices.boost);
  }
  function buySaw() {
    const wallet = read(LEDGER);
    if (!wallet.owned.includes('m249') || wallet.saw)
      return {ok:false, msg:'Acquisto non disponibile.'};
    wallet.saw = 'ready';
    return purchase(wallet, prices.saw);
  }
  function armSaw(armed) {
    if (!sawOwned() || typeof armed !== 'boolean') return false;
    return write(LEDGER, {...read(LEDGER), saw:armed ? 'armed' : 'ready'});
  }
  function consumeSaw() {
    if (!sawArmed()) return false;
    const wallet = read(LEDGER);
    delete wallet.saw;
    return write(LEDGER, wallet);
  }
  function complete(level, score, pair = false) {
    if (!levelNumber(level)) return null;
    const key = pair ? PAIR : SOLO;
    const save = read(key);
    if (!save.cleared.includes(level)) save.cleared.push(level);
    save.best[level] = Math.max(save.best[level] || 0, nonnegative(score) ? score : 0);
    return write(key, save) ? read(key) : null;
  }

  // Open-world results have their own record. No campaign stage is cleared.
  function tiranaResult(score,kills,wave) {
    const before=read(TIRANA,{best:0,kills:0,wave:0});
    if(!nonnegative(score)||!nonnegative(kills)||kills>480||!nonnegative(wave)||wave<1||wave>6)
      return {...before,saved:false};
    const next={best:Math.max(score,before.best),kills:Math.max(kills,before.kills),wave:Math.max(wave,before.wave)};
    return write(TIRANA,next)?{...next,saved:true}:{...before,saved:false};
  }
  function controls(parent) {
    const element = (tag, text, cls) => {
      const out = document.createElement(tag);
      if (text) out.textContent = text;
      if (cls) out.className = cls;
      return out;
    };
    function group(title) {
      const box = element('details', '', 'accessGroup profileGroup');
      box.append(element('summary', title));
      parent.append(box);
      box.ontoggle = () => { if (box.open) box.scrollIntoView({block:'nearest'}); };
      return box;
    }
    function button(label, fn) {
      const node = element('button', label, 'soft');
      node.type = 'button';
      node.onclick = fn;
      return node;
    }
    const test = group('Duello finale · Durata');
    const options = element('div', '', 'profileActions');
    const variantBtns = ['A','B'].map(v => {
      const btn = button(v === 'A' ? 'A · 72 / 86' : 'B · 48 / 58', () => {
        if (write(VARIANT,v)) paint();
      });
      options.append(btn);
      return btn;
    });
    function paint() {
      const variant = read(VARIANT);
      variantBtns.forEach((b,i) => {
        const on = (i === 0 ? 'A' : 'B') === variant;
        b.setAttribute('aria-pressed',String(on));
        b.classList.toggle('chosen',on);
      });
    }
    paint();
    test.append(element('p','Zombie prima del duello in singolo e in due. In co-op sceglie chi crea la stanza.','hint'), options);

    const box = group('Salvataggi · Trasferisci profilo');
    const area = element('textarea');
    area.rows = 3;
    area.setAttribute('aria-label','Codice di trasferimento');
    area.setAttribute('autocapitalize','off');
    area.setAttribute('autocorrect','off');
    area.spellcheck = false;
    area.maxLength = MAX_SIZE*1.5;
    area.placeholder = 'Incolla il codice UT2 del vecchio dispositivo';
    const status = element('p',warning,'hint');
    status.setAttribute('role','status');
    const actions = element('div','','profileActions');
    const confirm = element('div','','profileActions');
    let pending = null;
    function cancel() {
      pending = null;
      confirm.hidden = true;
      actions.hidden = false;
      status.textContent = '';
    }
    function preview(raw) {
      try {
        pending = decode(raw).fields;
        const funds = pending[LEDGER].points.toLocaleString('it-IT');
        const stage = key => {
          const s=pending[key],point=host.UTChapters?.get(s.unlocked);
          return s.completed?'completato':point?point.world+' / '+point.title:String(s.unlocked);
        };
        status.textContent = 'Singolo · '+stage(SOLO)+' · Co-op · '+stage(PAIR)+' · '+funds+
          ' Lek. Sostituire il profilo attuale e riavviare?';
        confirm.hidden = false;
        actions.hidden = true;
      } catch (_) {
        cancel();
        status.textContent = 'Codice non valido o incompleto. Copialo di nuovo per intero.';
      }
    }
    area.oninput = cancel;
    confirm.append(button('Annulla',cancel), button('Ripristina e riavvia',() => {
      if (!pending) return;
      try {
        if (current.key) storage.setItem(BEFORE_IMPORT,current.raw);
        if (!commit(pending,true)) { status.textContent = warning; return; }
        pending = null;
        host.location.reload();
      } catch (_) { status.textContent = saveError; }
    }));
    cancel();
    actions.append(button('Copia profilo',async () => {
      area.value = encode(current.fields,0);
      area.focus();
      area.select();
      try {
        await host.navigator.clipboard.writeText(area.value);
        status.textContent = 'Codice copiato. Conservalo anche fuori dall’app.';
      } catch (_) {
        status.textContent = 'Tieni premuto sul codice, seleziona tutto e scegli Copia.';
      }
    }),button('Verifica codice',() => preview(area.value)));
    let previous;
    try { previous = readSlot(BEFORE_IMPORT); } catch (_) {}
    if (previous?.fields) actions.append(button('Prima dell’importazione',() => preview(previous.raw)));
    const holder = element('div');
    holder.append(area);
    box.append(element('p','Per cambiare dispositivo, copia il profilo e incolla il codice sul nuovo telefono. Il ripristino sostituisce progressi, acquisti e impostazioni.','hint'),
      holder, actions, status, confirm);
    if (warning) status.textContent = warning;
  }

  host.UTProfile = Object.freeze({read,write,complete,tiranaResult,controls,gearKeys,gearLimit,
    onLedger, prices, boostLimit, boostKeys, skTier, boosts, buyRank, buySaw, sawOwned, sawArmed, armSaw, consumeSaw});
})(window);
