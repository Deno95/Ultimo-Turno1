"""Compila e verifica Ultimo Turno partendo da Java, risorse Android e asset web."""
import argparse
import hashlib
from pathlib import Path
import os
import re
import struct
import subprocess
import tempfile
import zipfile
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'native' / 'AndroidManifest.xml'
ASSETS = ROOT / 'client' / 'assets'
if not ASSETS.is_dir():
    ASSETS = ROOT / 'build_apk' / 'assets'
BASE_PACKAGE = 'it.atelier.ultimoturno'
ANDROID = '{http://schemas.android.com/apk/res/android}'
VARIANTS = {
    'standard': (BASE_PACKAGE, 'Ultimo Turno'),
    'test': (BASE_PACKAGE + '.assettest', 'Ultimo Turno Test'),
    'cloud': (BASE_PACKAGE + '.cloud', 'Ultimo Turno Cloud'),
    'coop': (BASE_PACKAGE + '.coop', 'Ultimo Turno Co-op'),
    'online': (BASE_PACKAGE + '.online', 'Ultimo Turno Online'),
    'beta': (BASE_PACKAGE + '.online.beta262', 'Ultimo Turno 2.6.2 Beta'),
}
ONLINE_VARIANTS = ('online', 'beta')
NETWORK_VARIANTS = ('coop', *ONLINE_VARIANTS)
ONLINE_RELAY = 'wss://ultimo-turno-coop.onrender.com/room'


def relay_endpoint(value):
    """Fixed WSS endpoint, never a user URL or a place to store credentials."""
    if value == '':
        return value
    label = r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
    # Accept a copied Render service address as a convenience. The APK
    # itself always uses the same fixed WSS path, never an arbitrary URL.
    rendered = re.fullmatch(rf'https://({label}\.onrender\.com)/?', value)
    if rendered:
        value = f'wss://{rendered[1]}/room'
    match = re.fullmatch(rf'wss://((?:{label}\.)+[a-z]{{2,63}})(?::([1-9][0-9]{{0,4}}))?/room', value)
    if not match or len(match[1]) > 253 or int(match[2] or 443) > 65535:
        raise argparse.ArgumentTypeError('Usa wss://nome.dominio/room senza credenziali, query o frammenti')
    return value


def variant_manifest(variant, destination, relay_url=''):
    tree = ElementTree.parse(MANIFEST)
    app = tree.getroot()
    if app.get('package') != BASE_PACKAGE:
        raise ValueError('Package sorgente inatteso')
    package, label = VARIANTS[variant]
    if app.findall('uses-permission'):
        raise ValueError('Il manifest di base deve restare offline')
    if relay_url and variant not in NETWORK_VARIANTS:
        raise ValueError('Il relay richiede la variante coop, online o beta')
    if variant in ONLINE_VARIANTS and not relay_url:
        relay_url = ONLINE_RELAY
    if variant in NETWORK_VARIANTS:
        permission = ElementTree.Element('uses-permission', {ANDROID + 'name': 'android.permission.INTERNET'})
        app.insert(1, permission)
        ElementTree.SubElement(app.find('application'), 'meta-data', {
            ANDROID + 'name': BASE_PACKAGE + '.COOP_PACKAGE', ANDROID + 'value': package})
        if relay_url:
            ElementTree.SubElement(app.find('application'), 'meta-data', {
                ANDROID + 'name': BASE_PACKAGE + '.RELAY', ANDROID + 'value': relay_endpoint(relay_url)})
    app.set('package', package)
    app.find('application').set(ANDROID + 'label', label)
    if variant in ONLINE_VARIANTS:
        app.find('application').set(ANDROID + 'icon', '@drawable/online_icon')
    app.find('application/activity').set(ANDROID + 'name', BASE_PACKAGE + '.GameActivity')
    ElementTree.register_namespace('android', ANDROID[1:-1])
    tree.write(destination, encoding='utf-8', xml_declaration=True)


def run(*args, capture=False, cwd=None):
    cmd = [os.fspath(a) for a in args]
    return subprocess.run(cmd, check=True, cwd=cwd, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def android_executable(path, main=None):
    if path.suffix == '.jar' and main:
        return ['java', '-cp', path, main]
    if path.suffix == '.jar':
        return ['java', '-jar', path]
    return [path]


def require_file(file):
    path = Path(file).expanduser().resolve()
    if not path.is_file():
        raise argparse.ArgumentTypeError(f'File mancante: {path}')
    return path


def verify_assets(archive, assets, prefix):
    entries = archive.namelist()
    assert len(entries) == len(set(entries)), 'Voci duplicate nel pacchetto'
    assert archive.testzip() is None, 'Archivio danneggiato'
    paths = {prefix + p.relative_to(assets).as_posix(): p for p in assets.rglob('*') if p.is_file()}
    assert {n for n in entries if n.startswith(prefix) and not n.endswith('/')} == set(paths)
    for name, path in paths.items():
        assert archive.read(name) == path.read_bytes(), name
    print(f'{len(paths)} asset verificati')


def check_network(variant, metadata, dex, relay_url):
    package, _ = VARIANTS[variant]
    key = BASE_PACKAGE + '.COOP_PACKAGE'
    relay = BASE_PACKAGE + '.RELAY'
    if variant in NETWORK_VARIANTS:
        assert metadata.get(key) == package, 'Co-op non abilitata per il pacchetto compilato'
        assert key.encode() in dex and b'TurnoLAN' in dex and b'hostSquad' in dex, 'Bridge co-op assente'
        expected = relay_endpoint(relay_url or (ONLINE_RELAY if variant in ONLINE_VARIANTS else ''))
        assert metadata.get(relay, '') == expected, 'Relay non corrispondente alla variante'
        print('Bridge TurnoLAN verificato per', package, 'LAN + WSS' if expected else 'LAN')
    else:
        assert key not in metadata and relay not in metadata, 'Rete presente in una variante offline'


def verify(apk, args):
    print(run(*android_executable(args.apksigner), 'verify', '--verbose', '--print-certs', apk, capture=True))
    badging = run(args.aapt2, 'dump', 'badging', apk, capture=True)
    identity = badging.splitlines()[0]
    app = ElementTree.parse(MANIFEST).getroot()
    package, _ = VARIANTS[args.variant]
    assert f"name='{package}'" in identity, identity
    for attribute in ('versionCode', 'versionName'):
        assert f"{attribute}='{app.attrib[ANDROID + attribute]}'" in identity, identity
    assert f"launchable-activity: name='{BASE_PACKAGE}.GameActivity'" in badging, badging
    # aapt2 prints sdkVersion or minSdkVersion depending on the release.
    assert {"sdkVersion:'29'", "minSdkVersion:'29'"}.intersection(badging.splitlines()), badging
    assert "targetSdkVersion:'36'" in badging, badging
    permissions = re.findall(r"^uses-permission[^:]*: name='([^']+)'", badging, re.MULTILINE)
    assert permissions == (['android.permission.INTERNET'] if args.variant in NETWORK_VARIANTS else []), badging
    print(identity)
    # Check metadata from the linked binary manifest, not just the input XML.
    tree = run(args.aapt2, 'dump', 'xmltree', '--file', 'AndroidManifest.xml', apk, capture=True)
    metadata = {}
    for block in re.split(r'(?m)^\s*E: ', tree):
        if not block.startswith('meta-data'):
            continue
        attrs = dict(re.findall(r'android:(name|value)(?:\([^)]*\))?="([^"]*)"', block))
        if 'name' in attrs:
            metadata[attrs['name']] = attrs.get('value')
    with zipfile.ZipFile(apk) as archive, apk.open('rb') as binary:
        assert archive.read('classes.dex').startswith(b'dex\n')
        check_network(args.variant, metadata, archive.read('classes.dex'), args.relay_url)
        verify_assets(archive, args.assets, 'assets/')
        resource = archive.getinfo('resources.arsc')
        binary.seek(resource.header_offset + 26)
        namesize, extra = struct.unpack('<HH', binary.read(4))
        data_start = resource.header_offset + 30 + namesize + extra
        assert resource.compress_type == zipfile.ZIP_STORED and data_start % 4 == 0, 'resource table alignment'
        print(f'SHA-256 {hashlib.sha256(apk.read_bytes()).hexdigest()}')


def build_bundle(args, work, manifest, dex):
    """Create the unsigned upload candidate and check the compiled manifest."""
    proto = work / 'proto.apk'
    run(args.aapt2, 'link', '--proto-format', '--manifest', manifest, '-I',
        args.android_jar, '-o', proto, work / 'res.zip')
    module = work / 'base.zip'
    with zipfile.ZipFile(proto) as resources, zipfile.ZipFile(
            module, 'w', compression=zipfile.ZIP_DEFLATED) as base:
        base.writestr('manifest/AndroidManifest.xml', resources.read('AndroidManifest.xml'))
        base.writestr('resources.pb', resources.read('resources.pb'))
        for name in resources.namelist():
            if name.startswith('res/') and not name.endswith('/'):
                base.writestr(name, resources.read(name))
        for path in sorted(dex.glob('classes*.dex')):
            base.write(path, 'dex/' + path.name)
        for path in sorted(args.assets.rglob('*')):
            if path.is_file():
                base.write(path, 'assets/' + path.relative_to(args.assets).as_posix())
    bundle = work / 'unsigned.aab'
    tool = android_executable(args.bundletool)
    run(*tool, 'build-bundle', f'--modules={module}', f'--output={bundle}')
    run(*tool, 'validate', f'--bundle={bundle}')
    xml = run(*tool, 'dump', 'manifest', f'--bundle={bundle}', '--module=base', capture=True)
    root = ElementTree.fromstring(xml)
    source = ElementTree.parse(manifest).getroot()
    for key in ('package', ANDROID + 'versionCode', ANDROID + 'versionName'):
        assert root.get(key) == source.get(key), key
    sdk = root.find('uses-sdk')
    assert sdk.get(ANDROID + 'minSdkVersion') == '29'
    assert sdk.get(ANDROID + 'targetSdkVersion') == '36'
    assert root.find('application/activity').get(ANDROID + 'name') == BASE_PACKAGE + '.GameActivity'
    assert [p.get(ANDROID + 'name') for p in root.findall('uses-permission')] == [
        p.get(ANDROID + 'name') for p in source.findall('uses-permission')]
    with zipfile.ZipFile(bundle) as archive:
        assert archive.read('base/dex/classes.dex') == (dex / 'classes.dex').read_bytes()
        metadata = {m.get(ANDROID+'name'):m.get(ANDROID+'value') for m in root.findall('application/meta-data')}
        check_network(args.variant, metadata, archive.read('base/dex/classes.dex'), args.relay_url)
        verify_assets(archive, args.assets, 'base/assets/')
    print(f'Bundle da firmare con la chiave di caricamento. SHA-256 {hashlib.sha256(bundle.read_bytes()).hexdigest()}')
    os.replace(bundle, args.output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--android-jar', type=require_file, required=True)
    parser.add_argument('--aapt2', type=require_file, required=True)
    parser.add_argument('--d8', type=require_file, required=True, help='d8 or r8.jar')
    parser.add_argument('--apksigner', type=require_file, help='apksigner o apksigner.jar per APK')
    parser.add_argument('--keystore', type=require_file)
    parser.add_argument('--password-file', type=require_file)
    parser.add_argument('--bundletool', type=require_file, help='bundletool-all.jar per AAB')
    parser.add_argument('--variant', default='standard', choices=VARIANTS)
    parser.add_argument('--relay-url', default='', type=relay_endpoint, help='Per coop, online e beta. URL fisso wss://nome.dominio/room')
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.relay_url and args.variant not in NETWORK_VARIANTS:
        parser.error('Il relay richiede --variant coop, online o beta')
    if not __debug__:
        parser.error('Avvia Python senza ottimizzazioni per mantenere attive le verifiche')
    args.assets = args.assets.resolve()
    if not (args.assets / 'index.html').is_file():
        parser.error(f'index.html mancante in {args.assets}')
    args.output = args.output.resolve()
    if any(path.is_symlink() for path in args.assets.rglob('*')):
        parser.error('Sostituisci i collegamenti simbolici con gli asset del gioco')
    signing = (args.keystore, args.password_file, args.apksigner)
    bundle = args.output.suffix == '.aab'
    if bundle and (not args.bundletool or any(signing)):
        parser.error('Per il bundle usa --bundletool senza parametri di firma APK')
    if not bundle and (args.output.suffix != '.apk' or not all(signing) or args.bundletool):
        parser.error('Per un APK specifica --apksigner, --keystore, --password-file e un file .apk')
    if not bundle:
        for path in (args.keystore, args.password_file):
            if path.is_relative_to(ROOT) or path.is_relative_to(args.assets) or path == args.output:
                parser.error('Conserva chiave e password fuori dal progetto, dagli asset e dal percorso APK')
    if args.output.is_relative_to(args.assets):
        parser.error('Salva il file APK fuori dagli asset')
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=args.output.parent) as tmp:
        work = Path(tmp)
        classes, dex = work / 'classes', work / 'dex'
        classes.mkdir()
        dex.mkdir()
        java = sorted((ROOT / 'native' / 'src').rglob('*.java'))
        run('java', '-m', 'jdk.compiler/com.sun.tools.javac.Main', '-source', '8', '-target', '8', '-encoding', 'UTF-8',
            '-proc:none', '-Xlint:-options', '-classpath', args.android_jar, '-d', classes, *java)
        native = work / 'native.jar'
        with zipfile.ZipFile(native, 'w', compression=zipfile.ZIP_DEFLATED) as jar:
            for f in sorted(classes.rglob('*.class')):
                jar.write(f, f.relative_to(classes).as_posix())
        run(*android_executable(args.d8, 'com.android.tools.r8.D8'), '--release', '--min-api', '29',
            '--lib', args.android_jar, '--output', dex, native)
        unsigned = work / 'unsigned.apk'
        manifest = work / 'AndroidManifest.xml'
        variant_manifest(args.variant, manifest, args.relay_url)
        run(args.aapt2, 'compile', '--dir', ROOT / 'native' / 'res', '-o', work / 'res.zip')
        if bundle:
            build_bundle(args, work, manifest, dex)
            print(args.output)
            return
        run(args.aapt2, 'link', '--manifest', manifest, '-I',
            args.android_jar, '-A', args.assets, '-o', unsigned, work / 'res.zip')
        with zipfile.ZipFile(unsigned, 'a', compression=zipfile.ZIP_DEFLATED) as apk:
            apk.write(dex / 'classes.dex', 'classes.dex')
        # A custom aapt2 installation may omit zipalign. Retain the resource
        # table alignment check in verify() in either case.
        zipalign = args.aapt2.with_name('zipalign')
        if zipalign.is_file():
            aligned = work / 'aligned.apk'
            run(zipalign, '4', unsigned, aligned)
            unsigned = aligned
        signed = work / 'signed.apk'
        run(*android_executable(args.apksigner), 'sign', '--ks', args.keystore,
            '--ks-pass', 'file:' + str(args.password_file), '--v4-signing-enabled', 'false',
            '--out', signed, unsigned)
        verify(signed, args)
        os.replace(signed, args.output)
        print(args.output)


if __name__ == '__main__':
    main()
