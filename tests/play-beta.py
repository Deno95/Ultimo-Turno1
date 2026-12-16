"""Esercita l'interfaccia reale e salva catture PNG, solo su loopback.

Installare playwright e Chrome (oppure il Chromium di Playwright).
Dalla radice del progetto eseguire python tests/play-beta.py [--coop]
Per il collaudo del crollo impostare UT_VIEW=compact.
Il bridge di test opzionale instrada soltanto i pacchetti LAN fra le due
schede. La scena e i risultati provengono dal gioco in esecuzione.
"""
import argparse
import base64
import contextlib
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import struct
import threading
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "client" / "assets"
if not ASSETS.is_dir():
    ASSETS = ROOT / "build_apk" / "assets"
OUTPUT = ROOT / "dist" / "screens"
WAIT_MS = 120_000
DEVICES={"phone":(960,540),"compact":(1024,576),"large":(1280,720)}
DEVICE=os.getenv("UT_VIEW","phone")
WIDTH,HEIGHT=DEVICES[DEVICE]
VIEWPORT = {"width": WIDTH, "height": HEIGHT}

# A local stand-in for the Android Wi-Fi transport. Neither the numeric address
# nor the code is used to establish a network connection.
LAN_BRIDGE = """
(() => {
  const local = new BroadcastChannel('turno-local-two-tabs');
  const ip = '192.168.10.8';
  const code = '01234567';
  let role = '';
  local.onmessage = ({ data }) => {
    if (data.type === 'join' && role === 'host') {
      local.postMessage({ type: 'accepted' });
      UTCoop.receive('connected', role);
    } else if (data.type === 'accepted' && role === 'guest') {
      UTCoop.receive('connected', role);
    } else if (data.type === 'packet' && role) {
      UTCoop.receive('data', data.text);
    }
  };
  window.TurnoLAN = {
    // All external sockets remain blocked by run_context; only menu discovery
    // needs a well-formed relay address here.
    relayUrl() { return 'wss://relay.invalid/room'; },
    host() {
      role = 'host';
      queueMicrotask(() => UTCoop.receive('waiting', JSON.stringify({ip, code})));
      return true;
    },
    join(address, digits) {
      if (address !== ip || digits !== code) return false;
      role = 'guest';
      local.postMessage({ type: 'join' });
      return true;
    },
    send(text) {
      if (!role) return false;
      local.postMessage({ type: 'packet', text });
      return true;
    },
    close() { role = ''; }
  };
})();
"""

# Each browser context has a new, ephemeral store. The second fixture is a
# pre-existing 1.8.0 campaign, migrated by the app when first opened.
def legacy_profile(completed=False):
    data = {
        "turno.settings": {"quality": "low", "qualityVersion": 2},
        "turno.access.1": {"muted": True, "captions": "boss", "italian": True},
    }
    if completed:
        data["ultimo-turno.progress.1"] = {"unlocked": 13, "completed": True, "best": {"13": 1500}}
        data["turno.guide"] = True
        data["turno.lek"] = 10000000
    return """
    if (location.protocol === 'http:' && location.hostname === '127.0.0.1') {
        const fixture = %s;
        for (const [key, value] of Object.entries(fixture)) {
            if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value));
        }
    }
    """ % json.dumps(data)


class LocalGame(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextlib.contextmanager
def serve():
    if not (ASSETS / "index.html").is_file():
        raise FileNotFoundError("Manca il client di gioco nella cartella assets.")
    handler = partial(LocalGame, directory=str(ASSETS))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            worker.join(timeout=3)


def launch(pw):
    # The system Chrome on GitHub runners supports the user namespace sandbox.
    # A Playwright Chromium installation works on hosts with no Chrome binary.
    args = [
        "--enable-webgl", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist", "--disable-dev-shm-usage", "--mute-audio",
        "--disable-backgrounding-occluded-windows", "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
    ]
    system = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("google-chrome-stable")
    executable = system or pw.chromium.executable_path
    if not Path(executable).is_file():
        raise RuntimeError("Installa Chrome oppure esegui python -m playwright install --with-deps chromium")
    return pw.chromium.launch(executable_path=executable, headless=True,
                              chromium_sandbox=True, args=args, timeout=WAIT_MS)


def require(ok, message):
    if not ok:
        raise AssertionError(message)


@contextlib.contextmanager
def run_context(browser, origin, completed=False):
    errors = []

    def restrict(route):
        url = urlsplit(route.request.url)
        if url.scheme in {"data", "blob"} or f"{url.scheme}://{url.netloc}" == origin:
            route.continue_()
        else:
            errors.append("Richiesta a una risorsa fuori dal client locale")
            route.abort()

    ctx = browser.new_context(
        viewport=VIEWPORT, device_scale_factor=2, has_touch=True, is_mobile=True,
        locale="it-IT", service_workers="block", accept_downloads=False,
    )
    ctx.set_default_timeout(WAIT_MS)
    ctx.route("**/*", restrict)
    # Wi-Fi packets travel through BroadcastChannel, so no remote socket is needed.
    ctx.route_web_socket("**/*", lambda ws: ws.close())
    ctx.add_init_script(legacy_profile(completed))
    ctx.add_init_script(LAN_BRIDGE)
    ctx.add_init_script("""new MutationObserver(list=>{
      if(list.some(x=>x.attributeName==='data-story'))window.seenPrologue=true
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-story']});""")

    def visit():
        page = ctx.new_page()
        page.on("pageerror", lambda exc: errors.append(str(exc).splitlines()[0][:220]))
        page.on("console", lambda m: errors.append(m.text[:220]) if
                m.type == "error" and "Shader Error" in m.text else None)
        page.on("crash", lambda _: errors.append("Chiusura imprevista della scheda"))
        page.on("response", lambda r: errors.append(f"HTTP {r.status} su {urlsplit(r.url).path}")
                if r.status >= 400 else None)
        page.goto(origin + "/index.html", wait_until="domcontentloaded")
        page.locator("#interface:not([inert]) #homeContinue").wait_for()
        page.evaluate("() => document.fonts.ready.then(() => true)")
        require(page.locator("#homeCoop").is_visible(), "Voce co-op assente")
        require(page.locator("#coopBadge").inner_text().lower()=="internet / wi-fi", "Modalità Internet assente")
        require(not errors, " · ".join(errors))
        return page

    try:
        yield visit
    finally:
        ctx.close()
        if errors:
            raise RuntimeError("Errore nel client: " + " · ".join(errors[:5]))


def game_ready(page, mode, world, level):
    page.wait_for_function(
        """args => {
            if (!window.ArcGame || document.body.dataset.screen !== 'play') return false;
            const s = ArcGame.getSnapshot();
            return s.view === 'playing' && s.mode === args.mode && s.world === args.world &&
                s.level === args.level && s.combat && s.player.hp > 0;
        }""", arg={"mode": mode, "world": world, "level": level})
    previous = page.evaluate("() => ArcGame.getSnapshot().frames")
    page.wait_for_function("previous => ArcGame.getSnapshot().frames >= previous+2", arg=previous)


def capture(page, name, screen="play"):
    require(page.locator("body").get_attribute("data-screen") == screen,
            f"Schermata inattesa prima della cattura {name}")
    require(page.locator("#stage").is_visible(), "Canvas non visibile")
    require(not page.locator("#coopRoomCode:visible, #coopRoomIP:visible, #coopCode:visible").count(),
            "Schermata di invito esclusa dalle catture")
    if screen == "play":
        state = page.evaluate("""() => {
           const s = ArcGame.getSnapshot();
           return {world:s.world,room:s.room,level:s.level,triangles:s.resources.triangles,
                   rendered:s.renderPixels,view:s.view};
        }""")
        require(state["view"] == "playing" and state["rendered"] > 0 and state["triangles"] > 0,
                f"Fotogramma di gioco non disponibile per {name}")
        print(name, state, flush=True)
    png = page.screenshot(type="png", scale="device", timeout=WAIT_MS)
    require(png.startswith(b"\x89PNG") and len(png)>15000, f"PNG vuoto o incompleto per {name}")
    require(struct.unpack(">II", png[16:24]) == (WIDTH*2,HEIGHT*2), f"Dimensione errata per {name}")
    (OUTPUT / (name+".png")).write_bytes(png)


def tap(page, selector):
    page.locator(selector).tap()


def prologue(page, world, name):
    page.locator(f'body[data-story="{world}"] #storySkip').wait_for()
    page.wait_for_function("() => ArcGame.getSnapshot().storyTime >= 2.0")
    page.screenshot(path=str(OUTPUT / (name+".png")))
    tap(page, "#storySkip")
    page.locator("#storyScreen").wait_for(state="hidden")


def character_and_store(page):
    tap(page, "#homeHeroes")
    tap(page, '#heroChoices [data-hero="custom"]')
    page.wait_for_timeout(450)
    capture(page, "07-sagoma", "heroOffer")
    tap(page, "#openCreator")
    tap(page, '[data-page="2"]')
    tap(page, '[data-field="shirt"] [data-value="3"]')
    tap(page, '[data-field="jacket"] [data-value="1"]')
    page.wait_for_timeout(500)
    capture(page, "08-editor", "customHero")
    tap(page, "#customReview")
    require(page.evaluate("() => ArcEconomy.points") == 10000000, "Spesa prima della conferma")
    tap(page, "#customConfirm")
    page.locator('#heroChoices [data-hero="custom"]').wait_for()
    require(page.evaluate("() => ArcEconomy.points === 5000000 && ArcEconomy.customHero.shirt === 3"
                          " && ArcGame.getSnapshot().hero==='custom'"), "Creazione personaggio")
    before = page.locator("#heroTurn").get_attribute("aria-valuenow")
    tap(page, "#heroRotateRight")
    require(before != page.locator("#heroTurn").get_attribute("aria-valuenow"), "Rotazione")
    tap(page, "#heroReverse")
    page.wait_for_timeout(500)
    capture(page, "09-aquila", "heroes")
    tap(page, "#backBtn")
    tap(page, "#homeStore")
    tap(page, '[data-store-tab="POTENZIAMENTI"]')
    tap(page, '[data-gear="damage"]')
    require(page.evaluate("() => ArcEconomy.points===4700000"), "Addebito del potenziamento")
    capture(page, "10-armeria", "store")
    tap(page, "#storeDone")
    page.reload(wait_until="domcontentloaded")
    page.locator("#interface:not([inert]) #homeContinue").wait_for()
    require(page.evaluate("() => ArcEconomy.customHero?.jacket===1 && ArcEconomy.points===4700000 "
                          "&& ArcGame.getSnapshot().hero==='custom'"), "Salvataggio al riavvio")


def first_play(browser, origin):
    with run_context(browser, origin) as visit:
        page = visit()
        capture(page, "01-menu", "home")
        tap(page, "#homeContinue")
        prologue(page, "house", "02-salotto")
        game_ready(page, "arcade", "house", 1)
        require(page.evaluate("() => ArcGame.getSnapshot().player.maxHp === 100"), "Vita Edo")
        capture(page, "02-villa")
        tap(page, "#pauseBtn")
        tap(page, "#resumeBtn")
        game_ready(page, "arcade", "house", 1)
        tap(page, "#pauseBtn")
        tap(page, "#leaveBtn")
        page.locator("#homeHeroes").wait_for()
        ledger = page.evaluate("() => UTProfile.read('turno.ledger')")
        hero = page.evaluate("() => UTProfile.read('turno.hero')")
        tap(page, "#homeHeroes")
        tap(page, '#heroChoices [data-hero="skanderbeg"]')
        tap(page, "#trySkanderbeg")
        game_ready(page, "training", "house", 1)
        require(page.evaluate("""() => {
            const s=ArcGame.getSnapshot();
            return s.trial && s.hero === 'skanderbeg' && s.combat.sword && s.player.maxHp===250;
        }"""), "Sessione di prova assente")
        capture(page, "03-prova-skanderbeg")
        # Use the normal trial clock. Hold the on-screen button to exercise the effect.
        page.wait_for_function("() => ArcGame.getSnapshot().combat.flaming", timeout=180000)
        bounds=page.locator("#fire").bounding_box()
        page.mouse.move(bounds["x"]+bounds["width"]*.5, bounds["y"]+bounds["height"]*.5)
        page.mouse.down()
        try:
            page.wait_for_function("() => ArcGame.getSnapshot().combat.overdrive < 12.5")
            require(page.evaluate("() => ArcGame.getSnapshot().combat.flaming"), "Fine bonus anticipata")
            capture(page, "12-fiamma")
        finally:
            page.mouse.up()
        tap(page, "#pauseBtn")
        tap(page, "#leaveBtn")
        page.locator("#homeContinue").wait_for()
        require(ledger == page.evaluate("() => UTProfile.read('turno.ledger')"),
                "La prova ha cambiato l’inventario")
        require(hero == page.evaluate("() => UTProfile.read('turno.hero')"),
                "La prova ha cambiato il personaggio selezionato")


def later_levels(browser, origin):
    with run_context(browser, origin, completed=True) as visit:
        page = visit()
        require(page.evaluate("() => ArcGame.getSnapshot().unlocked") == 13,
                "Migrazione della campagna precedente fallita")
        character_and_store(page)
        for level, world in [(4,"ship"), (7,"office"), (10,"parliament")]:
            tap(page, "#homeArcade")
            tap(page, f'[data-world="{world}"]')
            tap(page, f'[data-level="{level}"]')
            tap(page, "#startBtn")
            prologue(page, world, f"11-prologo-{level:02d}")
            game_ready(page, "arcade", world, level)
            if world=="office":
                capture(page,"13-compagnia")
            tap(page, "#pauseBtn")
            tap(page, "#leaveBtn")
            page.locator("#homeArcade").wait_for()
        tap(page, "#homeArcade")
        tap(page, '[data-world="ship"]')
        tap(page, '[data-level="5"]')
        tap(page, "#startBtn")
        game_ready(page, "arcade", "ship", 5)
        capture(page, "04-nave")
        tap(page, "#pauseBtn")
        tap(page, "#leaveBtn")
        page.locator("#homeArcade").wait_for()
        tap(page, "#homeArcade")
        tap(page, '[data-world="parliament"]')
        tap(page, '[data-level="13"]')
        capture(page, "20-percorso-parlamento", "setup")
        tap(page, "#replayEnding")
        page.locator("#turnoEnding").wait_for()
        tap(page, ".endingSkip")
        page.locator("#turnoEnding").wait_for(state="detached")
        tap(page, "#startBtn")
        game_ready(page, "arcade", "parliament", 13)
        capture(page, "05-parlamento")


def paired_play(browser, origin):
    with run_context(browser, origin) as visit:
        host, guest = visit(), visit()
        tap(guest, "#homeSettings")
        tap(guest, "#qualityMinimal")
        tap(guest, "#backBtn")
        for page in [host, guest]:
            tap(page, "#homeCoop")
            tap(page, "#coopLocal")
        tap(host, "#coopHost")
        code = host.locator("#coopRoomCode").text_content()
        address = host.locator("#coopRoomIP").text_content()
        tap(guest, "#coopJoin")
        guest.locator("#coopIP").fill(address)
        guest.locator("#coopCode").fill(code)
        tap(guest, "#coopConnect")
        for page in [host, guest]:
            game_ready(page, "coop", "house", 1)
            page.locator("#mateMeter").wait_for()
        require(guest.evaluate("()=>ArcGame.getSnapshot().quality==='minimal'"), "Co-op su Molto bassa")
        capture(host, "06-in-due")
        for page in [host, guest]:
            require(not page.evaluate("() => !!window.seenPrologue"), "Prologo in co-op")

        # Pause ownership must match on the two screens, including Android Back.
        for i, (who, other) in enumerate(((host, guest), (guest, host))):
            tap(who, "#pauseBtn")
            who.locator("#resumeBtn:enabled").wait_for()
            other.locator("#resumeBtn:disabled").wait_for()
            other.locator("#pauseInfo.remotePause").wait_for()
            require("Messo in pausa dall’altro giocatore" in other.locator("#pauseInfo").text_content(),
                    "Manca l’avviso della pausa remota")
            require("Solo tu" in who.locator("#pauseInfo").text_content(), "Titolare della pausa errato")
            require(other.locator("#backBtn").is_disabled(), "Indietro abilitato durante la pausa altrui")
            require(not other.locator("#netQuality").is_visible(), "Indicatore Internet nella LAN")
            for page in [who, other]:
                require(page.evaluate("() => ArcGame.getSnapshot().view === 'paused'"), "Simulazione attiva")
            other.evaluate("() => ArcUI.back()")
            other.wait_for_timeout(450)
            require(all(page.evaluate("() => ArcGame.getSnapshot().view === 'paused'") for page in [who,other]),
                    "Ripresa non autorizzata")
            if i == 0:
                capture(other,"06-pausa-ospite","pause")
            tap(who, "#resumeBtn")
            for page in [who, other]:
                page.locator("body[data-screen=play] #pauseBtn").wait_for()
                require(page.evaluate("() => ArcGame.getSnapshot().view === 'playing'"),"Ripresa incompleta")
        print("OK · Pausa condivisa, avviso e ripresa sia da host che ospite", flush=True)


def check_upgrades(browser, origin):
    # A disposable profile confined to the loopback browser.
    with run_context(browser, origin, completed=True) as visit:
        page=visit()
        tap(page, "#homeCoop")
        require(page.locator("#coopInternet").is_enabled() and page.locator("#coopLocal").is_enabled(),
                "Trasporto co-op disabilitato")
        tap(page, "#coopSize4")
        require("32 zombie" in page.locator("#coopRules").inner_text().lower(), "Quota squadra")
        capture(page,"14-squadra","coop")
        tap(page, "#backBtn")
        tap(page, "#homeHeroes")
        tap(page, "#boostHero")
        capture(page, "15-potenzia", "heroBoost")
        tap(page, "#backBtn")
        require(page.evaluate("""() => UTProfile.write('turno.ledger', {...UTProfile.read('turno.ledger'),points:16000000})"""), "Profilo di collaudo")
        tap(page, '#heroChoices [data-hero="skanderbeg"]')
        tap(page, "#buyHero")
        tap(page, "#boostHero")
        for i in range(1,4):
            tap(page, "#technique"+str(i))
            tap(page, "#confirmPurchase")
        require(page.evaluate("() => UTProfile.skTier()===3 && ArcEconomy.points===0"), "Maestria")
        tap(page, "#backBtn")
        tap(page, "#heroDemo")
        page.wait_for_timeout(300)
        capture(page, "16-doppia-spada", "heroes")
        if DEVICE == "large":
            tap(page,"#backBtn")
            skanderbeg_study(page)


def tablet_play(browser,origin):
    """Render a fresh campaign using tablet-sized mobile viewports."""
    with run_context(browser, origin, completed=True) as visit:
        page=visit()
        tap(page, "#homeHeroes")
        tap(page, '#heroChoices [data-hero="salo"]')
        tap(page, "#backBtn")
        # Observe the real main.js handoff. Only this disposable browser tab
        # can resolve the preceding combat without running its full waves.
        page.evaluate("""() => {
            const create=ArcCombat.create;
            ArcCombat.create=function(opts){
                const game=create(opts);
                if(opts.mode==='arcade'&&opts.level===2){
                    window.previousDistrict=opts.world;
                    window.advanceDistrict=()=>{
                        opts.world.blast({x:8,y:1,z:29},1.7);
                        opts.world.update(.04,[opts.player]);
                        window.damageAtStop=opts.world.sceneFrame()[5];
                        opts.onFinish(true,{...game.state(),score:1200});
                    };
                }
                if(opts.mode==='arcade'&&opts.level===3){
                    window.nextDistrict=opts.world;
                    window.damageOnArrival=opts.world.sceneFrame()[5];
                }
                return game;
            };
        }""")
        for world,level in (("ship",5),("office",8),("house",2)):
            tap(page, "#homeArcade")
            tap(page, f'[data-world="{world}"]')
            tap(page, f'[data-level="{level}"]')
            if level==2:
                capture(page, f"{DEVICE}-percorso", "setup")
            tap(page, "#startBtn")
            game_ready(page, "arcade", world, level)
            capture(page, f"{DEVICE}-{world}")
            if level==2:
                page.evaluate("() => advanceDistrict()")
                game_ready(page, "arcade", "house", 3)
                # The same scene must reach the next checkpoint. A falling
                # deck can lose more support during the next few frames.
                result=page.evaluate("""() => {
                    const now=nextDistrict.sceneFrame()[5];
                    const retains=mask=>mask.length===damageAtStop.length &&
                        [...damageAtStop].every((v,i)=>(parseInt(mask[i],16)&parseInt(v,16))===parseInt(v,16));
                    return {sameScene:previousDistrict===nextDistrict,
                        oldDamage:/[1-9a-f]/.test(damageAtStop)&&retains(damageOnArrival),
                        stillBroken:nextDistrict.destructionActive&&retains(now),
                        correctStop:nextDistrict.spawn.z>72&&nextDistrict.checkpoint.title==='Porto',
                        playerMoved:ArcGame.getSnapshot().player.z>72};
                }""")
                print("Passaggio strada-porto",result,flush=True)
                require(all(result.values()), "Errore al porto "+str(result))
                capture(page, f"{DEVICE}-porto")
            tap(page, "#pauseBtn")
            tap(page, "#leaveBtn")
            page.locator("#homeArcade").wait_for()
        tap(page, "#homeHeroes")
        tap(page, '#heroChoices [data-hero="skanderbeg"]')
        tap(page, "#trySkanderbeg")
        game_ready(page,"training","house",1)
        capture(page,f"{DEVICE}-skanderbeg")


def tirana_high(browser, origin):
    """Check the shop, hero's persistent equipment and high-tier renderer."""
    with run_context(browser, origin, completed=True) as visit:
        page=visit()
        require(page.evaluate("""() => UTProfile.write('turno.ledger',
            {...UTProfile.read('turno.ledger'),points:16000000})"""), "Profilo della prova Armeria")
        page.reload(wait_until='domcontentloaded')
        page.locator('#interface:not([inert]) #homeStore').wait_for()
        tap(page,'#homeStore')
        tap(page,'[data-buy="launcher"]')
        require(page.evaluate('() => ArcEconomy.points===16000000'),"Addebito senza conferma")
        capture(page,'28-armeria','boostConfirm')
        tap(page,'#confirmPurchase')
        require(page.evaluate("() => ArcEconomy.points===1000000 && ArcEconomy.owns('launcher')"),
                "Acquisto permanente")
        tap(page,'#storeDone')
        tap(page,'#homeSettings')
        tap(page,'#qualityHigh')
        tap(page,'#backBtn')
        tap(page,'#homeCity')
        page.locator('#startCity:enabled').wait_for()
        tap(page,'#startCity')
        game_ready(page,'tirana','tirana',1)
        require(page.evaluate("""() => {
            const s=ArcGame.getSnapshot();
            return s.quality==='high'&&s.combat.permanentLauncher&&s.combat.overdriveIn===0;
        }"""),"Equipaggiamento o qualità a Tirana")
        capture(page,'29-tirana-alta')
        tap(page,'#armsBtn')
        tap(page,'[data-equip="launcher"]')
        page.wait_for_function("() => ArcGame.getSnapshot().combat.weapon==='launcher'")
        tap(page,'#pauseBtn')
        tap(page,'#leaveBtn')
        page.locator('#homeCity').wait_for()
        tirana_study(page)


def tirana_play(browser, origin):
    """Run the settings editor, city session and bicycle on the large viewport."""
    with run_context(browser, origin) as visit:
        page = visit()
        tap(page, "#homeSettings")
        tap(page, "#qualityMinimal")
        require(page.evaluate("() => ArcGame.getSnapshot().quality==='minimal'"),
                "Profilo molto basso non applicato")
        capture(page, "21-grafica", "settings")
        page.locator("#sensitivityX").fill("135")
        page.locator("#sensitivityY").fill("75")
        require(page.evaluate("""() => UTTouchLayout.horizontal===1.35 &&
            UTTouchLayout.vertical===.75 && UTProfile.read('turno.touchLayout').vertical===.75"""),
            "Sensibilità indipendenti non applicate")
        tap(page, "#editTouch")
        tap(page, "#touchAdvanced")
        area = page.locator('[data-control="fire"].tcGrip').bounding_box()
        x, y = area["x"]+area["width"]/2, area["y"]+area["height"]/2
        page.mouse.move(x, y)
        page.mouse.down()
        try:
            page.mouse.move(x, y-108, steps=4)
        finally:
            page.mouse.up()
        page.locator("#touchSize").fill("120")
        page.locator("#touchAlpha").fill("85")
        capture(page, "22-comandi", "touchLayout")
        tap(page, "#touchApply")
        require(page.evaluate("""() => {
            const p=UTProfile.read('turno.touchLayout');
            return p.custom && p.fireSize===120 && p.fireAlpha===85 && p.fireY<.74;
        }"""), "Spostamento o dimensioni del comando non salvati")
        tap(page, "#backBtn")
        tap(page, "#backBtn")
        # Reload so the renderer starts directly in the requested profile.
        page.reload(wait_until="domcontentloaded")
        page.locator("#interface:not([inert]) #homeCity").wait_for()
        require(page.evaluate("""() => UTTouchLayout.horizontal===1.35 &&
            UTTouchLayout.vertical===.75 && ArcGame.getSnapshot().qualityMode==='minimal'"""),
            "Preferenze perse dopo il riavvio")
        capture(page, "23-home", "home")
        tap(page, "#homeCity")
        page.locator("#startCity:enabled").wait_for()
        page.locator(".cityMap canvas").wait_for()
        require(page.locator(".cityWaves strong").all_text_contents() ==
                ["30","50","70","90","110","130"], "Conteggi anteprima Tirana")
        capture(page, "24-tirana-mappa", "city")
        # Keep the disposable test player alive through slow SwiftShader captures.
        # Spawns, steering, collision checks, mount and dismount are unmodified.
        page.evaluate("""() => {
            const create=ArcCombat.create;
            ArcCombat.create=function(opts){
                const game=create(opts);
                if(opts.mode==='tirana') Object.defineProperty(opts.player,'invulnerable',
                    {configurable:true,enumerable:true,get(){return true},set(value){}});
                return game;
            };
        }""")
        tap(page, "#startCity")
        game_ready(page, "tirana", "tirana", 1)
        page.wait_for_function("() => ArcGame.getSnapshot().enemies.length>0")
        require(page.evaluate("""() => {
            const s=ArcGame.getSnapshot(), b=document.querySelector('#fire').getBoundingClientRect();
            const hud=document.querySelector('#hud').getBoundingClientRect();
            return s.quality==='minimal' && s.combat.wave===1 && s.combat.waveSize===30 &&
                   s.combat.waveSpeed===2 && s.combat.total===480 && s.bike?.nearby &&
                   (b.y+b.height/2-hud.y)/hud.height<.74 && b.width>120;
        }"""), "Ingresso, prima ondata o layout errati a Tirana")
        capture(page, "25-tirana")
        tap(page, "#bikeBtn")
        page.wait_for_function("() => ArcGame.getSnapshot().bike?.state==='ride'")
        start = page.evaluate("() => ArcGame.getSnapshot().player")
        page.keyboard.down("w")
        try:
            page.wait_for_function("""p => {
                const s=ArcGame.getSnapshot();
                return s.bike?.riding && s.bike.spin>0 &&
                       Math.hypot(s.player.x-p.x,s.player.z-p.z)>5;
            }""", arg={"x":start["x"], "z":start["z"]})
        finally:
            page.keyboard.up("w")
        page.wait_for_function("() => ArcGame.getSnapshot().player.speed<.04")
        # Pan the real look zone after the ride to see both wheels in profile.
        page.mouse.move(WIDTH*.51,HEIGHT*.39)
        page.mouse.down()
        try:
            page.mouse.move(WIDTH*.51+106,HEIGHT*.39,steps=4)
        finally:
            page.mouse.up()
        last=page.evaluate("() => ArcGame.getSnapshot().frames")
        page.wait_for_function("n=>ArcGame.getSnapshot().frames>=n+4",arg=last)
        capture(page, "26-tirana-bici")
        tap(page, "#bikeBtn")
        page.wait_for_function("""() => {
            const b=ArcGame.getSnapshot().bike;
            return b?.state==='foot' && !b.riding && b.nearby;
        }""")
        tap(page, "#pauseBtn")
        page.locator(".cityPaused canvas").wait_for()
        require(page.evaluate("""() => {
            const canvas=document.querySelector('.cityPaused canvas');
            const ctx=canvas.getContext('2d'), pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
            for(let i=0;i<pixels.length;i+=4)
                if(pixels[i]===226 && pixels[i+1]===37 && pixels[i+2]===59)return true;
            return false;
        }"""), "Indicatore di posizione mancante")
        capture(page, "27-tirana-pausa", "pause")
        tap(page, "#leaveBtn")
        page.locator("#homeCity").wait_for()
        require(page.locator("#bikeBtn").is_hidden(), "Bicicletta rimasta attiva nel menu")
        print("Tirana · Molto bassa, comandi, prima ondata e bicicletta verificati", flush=True)


def fixed_views(frames, width, height):
    """Persist only rendered pixels and useful frame identifiers in the CI artifacts."""
    for frame in frames:
        png = base64.b64decode(frame.pop("png"), validate=True)
        name = frame["name"]
        require(png.startswith(b"\x89PNG") and len(png)>15000 and
                struct.unpack(">II",png[16:24])==(width,height) and frame["triangles"]>0,
                "Fotogramma incompleto "+name)
        (OUTPUT / (name+".png")).write_bytes(png)
        print("WebGL", frame, flush=True)


def offline_preview(browser):
    """Build and run the portable viewer with the network disabled."""
    import subprocess, sys, tempfile
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/'preview.html'
        data=Path(temp)/'gallery.json'
        data.write_text(json.dumps([[str(OUTPUT / '30-sk-doppia-65.png'),'Skanderbeg','Prova combo']]))
        subprocess.run([sys.executable,str(ROOT/'tools/skanderbeg_preview.py'),'--assets',str(ASSETS),
                        '--output',str(path),'--gallery',str(data)],check=True)
        page=browser.new_page(viewport=VIEWPORT,offline=True)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda msg: print('Demo',msg.text[:250]) if msg.type in ('warning','error') else None)
        try:
            page.goto(path.as_uri(),wait_until='load')
            page.wait_for_function("() => !document.body.classList.contains('fallback') && document.querySelector('#model').width>320")
            page.locator('#play').click()
            page.locator('#seek').evaluate("(el) => { el.value=650; el.dispatchEvent(new Event('input')) }")
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUTPUT/'38-demo.png'))
            for tier in [0,1,3]:
                page.locator('[data-tier="'+str(tier)+'"]').click()
                require(page.evaluate("() => UTProfile.skTier()")==tier,'Maestria errata nella demo')
            page.locator('[data-angle="-90"]').click()
            page.locator('#detail').click()
            page.locator('#flame').click()
            page.set_viewport_size({'width':384,'height':824})
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUTPUT/'39-demo-mobile.png'))
            require(page.evaluate("() => !document.body.classList.contains('fallback') && document.documentElement.scrollWidth <= innerWidth+1"),'Anteprima fuori schermo')
            require(not errors,'Errore nella demo '+str(errors)[:350])
            print('WebGL demo offline OK',flush=True)
        finally:
            page.context.close()


def skanderbeg_study(page):
    """Same camera, real game rig and character-preview lighting at fixed animation times."""
    frames=page.evaluate("""async () => {
        const T=THREE, studio=UTHeroPreview.studio(T), {scene,pivot}=studio;
        const camera=new T.OrthographicCamera(-2.28,2.28,1.824,-1.824,.05,30);
        camera.position.set(-4.5,2.48,6.70);
        camera.lookAt(0,1.48,0);camera.updateMatrixWorld(true);
        const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
        renderer.setSize(1500,1200);
        renderer.toneMapping=T.ACESFilmicToneMapping;
        renderer.toneMappingExposure=1.03;
        renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
        const key=scene.children.find(n=>n.isDirectionalLight);
        key.castShadow=true;key.shadow.mapSize.set(1024,1024);
        Object.assign(key.shadow.camera,{left:-2.7,right:2.7,top:2.7,bottom:-2.7,near:.1,far:16});
        key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.008;key.shadow.bias=-.0002;
        scene.background=new T.Color(0x12141c);
        const floor=new T.Mesh(new T.CircleGeometry(3.2,96),
            new T.MeshStandardMaterial({color:0x303743,roughness:.89,metalness:.1}));
        floor.rotation.x=-Math.PI*.5;floor.position.y=-.006;floor.receiveShadow=true;scene.add(floor);
        const look={id:'skanderbeg',sword:true,sex:'Uomo',build:1,scaleY:1.06,widthScale:1.07,
            hair:0,hairColor:3,hairColorHex:'#a39c90',skin:1,shirt:0,face:2,shirtColor:'#58201f',gait:'incerto'};
        const actor=ArcActors.create(look,false,1,{preview:true});
        pivot.add(actor.root);
        const frames=[],p=new T.Vector3(),tip=new T.Vector3();
        const joints=['head','hips','footL','footR','handL','handR'].map(name=>actor.root.getObjectByName(name));
        const inside=point=>{
            p.copy(point).project(camera);
            if(!Number.isFinite(p.lengthSq()) || Math.max(Math.abs(p.x),Math.abs(p.y))>=1)
                throw Error('Posa fuori inquadratura');
        };
        try{
            const maps=new Set();
            actor.root.traverse(n=>{
                for(const m of [].concat(n.material||[]))if(m.map?.isTexture)maps.add(m.map);
            });
            for(let i=0;i<100 && [...maps].some(m=>!m.image);i++)await new Promise(r=>setTimeout(r,20));
            function study(skTier,slash,phases,name,flaming=false){
                const state={x:0,y:0,z:0,yaw:0,skTier,slash,slashProgress:-1,flaming,footHeight:()=>0};
                const dt=UTSword.durationFor(skTier)/100;
                for(let j=0;j<18;j++)actor.update(1/60,state);
                let initial=null,maxMotion=0;
                for(let tick=0;tick<=100;tick++){
                    state.slashProgress=tick/100;actor.update(dt,state);
                    if(!phases.includes(tick))continue;
                    actor.root.updateMatrixWorld(true);
                    const sample=joints.map(n=>n.getWorldPosition(new T.Vector3()));
                    sample.forEach(inside);
                    if(!initial)initial=sample;
                    maxMotion=Math.max(maxMotion,...sample.slice(0,4).map((v,i)=>v.distanceTo(initial[i])));
                    const count=skTier?2:1;
                    for(let hand=0;hand<=1;hand++){
                        const active=actor.getBladeWorld(p,tip,hand);
                        if(!!active!==(hand<count))throw Error('Visibilità lama errata');
                        if(active)inside(tip);
                    }
                    renderer.render(scene,camera);
                    frames.push({name:'30-sk-'+name+'-'+tick,triangles:renderer.info.render.triangles,
                        feet:sample.slice(2,4).map(v=>v.toArray().map(n=>+n.toFixed(3))),
                        png:renderer.domElement.toDataURL('image/png').split(',')[1]});
                }
                if(phases.length>1&&maxMotion<.05)throw Error('Corpo immobile durante il fendente '+name);
            }
            study(0,1,[21,42,65,84],'singola');
            study(3,0,[21,42,65,84],'doppia');
            study(3,2,[42,65],'apertura');
            study(3,3,[21,45,65],'fuoco',true);
            return frames;
        }finally{
            actor.dispose();studio.release();floor.geometry.dispose();floor.material.dispose();
            key.shadow.dispose();renderer.dispose();
        }
    }""")
    require(len(frames)==13, "Sequenza di Skanderbeg incompleta")
    fixed_views(frames,1500,1200)


def tirana_study(page):
    """Inspect streamed city geometry without the HUD, using fixed test viewpoints."""
    frames=page.evaluate("""() => {
        const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.045,320);
        const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
        renderer.setSize(1600,900);
        renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
        const sun=new T.DirectionalLight(0xffe6ad,1.75),side=new T.DirectionalLight(0xb5daef,.74);
        sun.position.set(-5.4,8,-3.6);side.position.set(6,4.5,4);
        scene.add(sun,side,new T.HemisphereLight(0xfff0da,0xb5b7aa,1.65));
        const sky=document.createElement('canvas');sky.width=16;sky.height=256;
        const g=sky.getContext('2d'),ramp=g.createLinearGradient(0,0,0,256);
        ramp.addColorStop(0,'#7186a1');ramp.addColorStop(.79,'#f5c5a5');ramp.addColorStop(1,'#f5c5a5');
        g.fillStyle=ramp;g.fillRect(0,0,16,256);
        scene.background=new T.CanvasTexture(sky);scene.background.colorSpace=T.SRGBColorSpace;
        const city=UTTirana.create(scene,{quality:'high'}),frames=[];
        try{
            function render(name,eye,target,fov){
                camera.position.fromArray(eye);camera.lookAt(...target);
                camera.fov=fov;camera.updateProjectionMatrix();
                const at=[{x:eye[0],y:0,z:eye[2]}];
                city.update(.025,at);
                for(let i=0;i<120&&city.stats().queued;i++)city.update(.025,at);
                const stats=city.stats();
                if(stats.queued || !stats.visibleTiles)throw Error('Settore incompleto '+name);
                renderer.render(scene,camera);
                frames.push({name,triangles:renderer.info.render.triangles,tiles:stats.visibleTiles,
                    png:renderer.domElement.toDataURL('image/png').split(',')[1]});
            }
            render('31-kuvendi',[47,5.5,20.9],[0,7,0],43);
            render('32-negozi',[23.3,1.58,20.2],[14.55,2.1,23.6],39);
            render('33-strada',[24.4,1.59,26.8],[14.55,2.12,23.6],48);
            render('34-piramida',[-170,37,412],[-126,8,327],42);
            render('35-sahati',[-344,11,-161],[-300,13,-200],48);
            render('36-downtown',[138,83,320],[70,66,217],62);
            render('37-plaza',[-44,46,-111],[-124,43,-177],56);
            return frames;
        }finally{city.dispose();scene.background.dispose();renderer.dispose()}
    }""")
    require(len(frames)==7,"Viste urbane incomplete")
    fixed_views(frames,1600,900)


def ship_collapse(browser, origin):
    """Fixed test camera. Render the real ship, including both decks, in isolation."""
    with run_context(browser, origin) as visit:
        page = visit()
        frames = page.evaluate("""async () => {
            const T=THREE, scene=new T.Scene(), camera=new T.PerspectiveCamera(38,16/9,.1,180);
            camera.position.set(43,32,21);
            camera.lookAt(0,2,0);
            const key=new T.DirectionalLight(0xffe6ad,2);
            key.position.set(5,8,-4);
            scene.add(new T.HemisphereLight(0xfff0da,0xb5b7aa,1.65),key);
            const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
            renderer.setSize(1920,1080);
            renderer.toneMapping=T.ACESFilmicToneMapping;
            renderer.toneMappingExposure=1.06;
            const world=ArcWorld.create('ship',scene), frames=[];
            const sample=document.createElement('canvas');
            sample.width=128;sample.height=72;
            const ctx=sample.getContext('2d',{willReadFrequently:true});
            let previous=null;
            function render(name){
                // The normal player camera culls other storeys while indoors.
                const layers=scene.getObjectByName('ship').children;
                for(let i=0;i<world.storeys;i++)layers[i].visible=true;
                renderer.render(scene,camera);
                ctx.drawImage(renderer.domElement,0,0,128,72);
                const pixels=ctx.getImageData(0,0,128,72).data;
                let changed=0;
                // Ignore slight differences from the moving water.
                if(previous)for(let i=0;i<pixels.length;i+=4){
                    const delta=Math.abs(pixels[i]-previous[i])+Math.abs(pixels[i+1]-previous[i+1])+
                                Math.abs(pixels[i+2]-previous[i+2]);
                    if(delta>100)changed++;
                }
                if(previous && changed<40)throw Error('Crollo non visibile in '+name);
                previous=pixels;
                frames.push({name,changed,png:renderer.domElement.toDataURL('image/png').split(',')[1]});
            }
            function step(n){
                for(let i=0;i<n;i++){
                    world.update(.04,[]);
                    world.direction.tick(.04);
                }
            }
            try{
                const maps=new Set();
                scene.traverse(o=>{
                    if(o.material?.map?.isTexture)maps.add(o.material.map);
                });
                for(let n=0;n<200 && [...maps].some(m=>!m.image);n++)
                    await new Promise(resolve=>setTimeout(resolve,25));
                world.direction.start({mode:'training',level:4});
                step(1);
                const deck=()=>world.projectGround({x:-6,y:world.storeyHeight,z:8}).y;
                if(world.destructionActive || deck()<3)throw Error('Ponte non integro alla partenza');
                render('17-nave-integra');
                for(let z=-25;z<=11;z+=4)world.blast({x:9.9,y:1,z},2);
                step(11);
                if(!world.destructionActive || world.ruins || deck()<3)
                    throw Error('Cedimento del fianco o appoggio opposto errato');
                render('18-nave-cedimento');
                for(let z=-26;z<=26;z+=4)for(let x=-10;x<=10;x+=4)
                    world.blast({x,y:1,z},2.5);
                step(250);
                if(!world.ruins || Math.abs(deck())>.01)throw Error('Ponte ancora sospeso');
                render('19-nave-macerie');
                return frames;
            }finally{
                world.dispose();
                renderer.dispose();
            }
        }""")
        for frame in frames:
            png = base64.b64decode(frame["png"], validate=True)
            require(png.startswith(b"\x89PNG") and len(png)>15000, "Cattura del crollo incompleta")
            (OUTPUT / (frame["name"]+".png")).write_bytes(png)
            print(frame["name"], "campioni variati", frame["changed"], flush=True)


def feature_banner(browser, origin):
    """Render the store title with the same type and artwork as the app."""
    page = browser.new_page(viewport={"width": 1024, "height": 500}, device_scale_factor=1)
    try:
        page.goto(origin+"/THREE-LICENSE.txt")
        page.set_content("""<!doctype html><html lang="it"><meta charset="utf-8">
        <style>
        @font-face { font-family: Turno; src: url('/ui-fonts/BarlowCondensed-Bold.ttf'); }
        body { margin:0; background:#0a0c10; overflow:hidden; }
        section { width:1024px;height:500px;position:relative;isolation:isolate;
           background:linear-gradient(100deg,#090b10 0%, #090b10dc 35%,#25040538 87%),
           url('/ui-media/albanian-flag.webp') center 43%/cover; }
        .stage { position:absolute;inset:0;background:linear-gradient(0deg,#0d050793,transparent 55%);
           z-index:-1; }
        img { position:absolute;width:670px;left:467px;top:-35px;
           filter:drop-shadow(3px 4px 19px #160206b8); }
        h1{ position:absolute;top:78px;left:108px;transform:skewX(-6deg);
          margin:0;font:normal 170px/.87 Turno,sans-serif;letter-spacing:-2px;color:#f8f6f0;}
        strong{display:block;color:#ff3b42;font-weight:normal}
        </style>
        <section><div class="stage"></div><img src="/ui-media/hero-skanderbeg.webp" alt="">
        <h1>ULTIMO<strong>TURNO</strong></h1></section></html>""")
        page.evaluate("document.fonts.ready.then(()=>document.images[0].decode())")
        page.screenshot(path=str(OUTPUT / "grafica-1024-500.png"))
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--coop", action="store_true", help="Prova anche due client con bridge LAN locale")
    opts = parser.parse_args()
    OUTPUT.mkdir(exist_ok=True, parents=True)
    with serve() as origin, sync_playwright() as pw:
        browser = launch(pw)
        try:
            if DEVICE != "phone":
                if DEVICE == "compact":
                    tirana_high(browser,origin)
                if DEVICE == "large":
                    tirana_play(browser, origin)
                check_upgrades(browser,origin)
                tablet_play(browser,origin)
                if DEVICE == "large":
                    offline_preview(browser)
                if DEVICE == "compact":
                    ship_collapse(browser, origin)
                return
            feature_banner(browser, origin)
            first_play(browser, origin)
            later_levels(browser, origin)
            if opts.coop:
                paired_play(browser, origin)
        finally:
            browser.close()
    print("Catture 1920 × 1080 in dist/screens. Verificare visivamente il contenuto prima dell’uso.", flush=True)


if __name__ == "__main__":
    main()
