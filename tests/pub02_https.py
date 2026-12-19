"""Use a loopback TLS origin to exercise the public artifact and a synthetic Family update."""
import argparse
from base64 import b64encode
from contextlib import contextmanager
from hashlib import sha256
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import ssl
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

PUBLIC_ROUTES = (
    '/', '/resources/', '/tools/chinese-worksheet/', '/tools/chinese-exam/',
    '/tools/chinese-curriculum/', '/tools/english-flashcards/', '/tools/english-spelling/',
    '/tools/english-dictation/', '/reading/library/', '/account/',
)
FAMILY_ROUTES = (
    '/account/family-bootstrap.js', '/account/family-sync.js', '/account/cloudConfig.js',
    '/account/googleAuth.js', '/account/sync.html', '/account/indexedDbQueueStorage.js',
    '/account/legacy-backup-format.js', '/sync.html',
)
CACHE_PREFIX = 'wtg-public-'
LEGACY_ORIGIN_MARKER = 'pub02-synthetic-family-origin'
LEGACY_CACHE_MARKER = '/pub02-synthetic-cache-marker'


class LocalFiles(SimpleHTTPRequestHandler):
    def __init__(self, request, address, server):
        super().__init__(request, address, server, directory=server.site)

    def log_message(self, *args):
        pass

    def end_headers(self):
        if self.path == '/sw.js':
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()


@contextmanager
def serve(site, certificate):
    with ThreadingHTTPServer(('127.0.0.1', 0), LocalFiles) as server:
        server.site = site
        server.socket = certificate.wrap_socket(server.socket, server_side=True)
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield server, f'https://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            worker.join()


def cache_paths(page):
    return page.evaluate("""async prefix => {
      const names = (await caches.keys()).filter(name => name.startsWith(prefix));
      const paths = await Promise.all(names.map(async name =>
        (await (await caches.open(name)).keys()).map(key => new URL(key.url).pathname)));
      return {names, paths: paths.flat().sort()};
    }""", CACHE_PREFIX)


def wait_for_worker(page):
    page.wait_for_function("() => navigator.serviceWorker.controller?.state === 'activated'", timeout=30000)


def check_public(site, previous, certificate, certificate_pin):
    assert not any((site / route[1:]).exists() for route in FAMILY_ROUTES)
    assert not list(site.rglob('*.xlsx'))
    assert not list(site.rglob('.git'))
    revision = re.search(rb'const CACHE = \'(wtg-public-[0-9a-f]+)\'', (site / 'sw.js').read_bytes())[1].decode()
    with serve(previous, certificate) as (old_server, old), serve(site, certificate) as (_, public):
        with sync_playwright() as driver:
            browser = driver.chromium.launch(
                channel='chromium',
                args=[f'--ignore-certificate-errors-spki-list={certificate_pin}'],
            )
            context = browser.new_context()
            outside = []

            def restrict_origin(route):
                origin = urlsplit(route.request.url).netloc
                if origin in (urlsplit(old).netloc, urlsplit(public).netloc):
                    route.continue_()
                else:
                    outside.append(origin)
                    route.abort()

            context.route(re.compile(r'^https?://'), restrict_origin)
            previous_page = context.new_page()
            assert previous_page.goto(old + '/', wait_until='networkidle').ok
            wait_for_worker(previous_page)
            old_cache = cache_paths(previous_page)
            assert len(old_cache['names']) == 1
            assert '/account/family-bootstrap.js' in old_cache['paths']
            assert revision not in old_cache['names']
            previous_page.evaluate("""async ({storageKey, cacheName, cachePath}) => {
              localStorage.setItem(storageKey, 'old-origin-only');
              globalThis.pub02OriginalWorker = navigator.serviceWorker.controller;
              const cache = await caches.open(cacheName);
              await cache.put(cachePath, new Response('old-origin-only'));
            }""", {
                'storageKey': LEGACY_ORIGIN_MARKER,
                'cacheName': old_cache['names'][0],
                'cachePath': LEGACY_CACHE_MARKER,
            })

            public_page = context.new_page()
            public_requests = set()
            public_page.on('request', lambda request: public_requests.add(request.url))
            statuses = {}
            for route in PUBLIC_ROUTES:
                response = public_page.goto(public + route, wait_until='networkidle')
                assert response.status == 200, (route, response.status)
                assert public_page.evaluate('isSecureContext')
                assert not public_page.evaluate('Boolean(window.EduFamilyLearning || window.EduFamilySync)')
                statuses[route] = response.status
            wait_for_worker(public_page)
            assert public_page.evaluate('key => localStorage.getItem(key)', LEGACY_ORIGIN_MARKER) is None
            public_cache = cache_paths(public_page)
            assert public_cache['names'] == [revision]
            assert set(FAMILY_ROUTES).isdisjoint(public_cache['paths'])
            assert LEGACY_CACHE_MARKER not in public_cache['paths']
            retained_cache = cache_paths(previous_page)
            assert retained_cache['names'] == old_cache['names']
            assert {LEGACY_CACHE_MARKER, '/account/family-bootstrap.js'}.issubset(retained_cache['paths'])
            assert previous_page.evaluate('navigator.serviceWorker.controller === globalThis.pub02OriginalWorker')
            assert previous_page.evaluate('key => localStorage.getItem(key)', LEGACY_ORIGIN_MARKER) == 'old-origin-only'
            assert not any(urlsplit(url).netloc != urlsplit(public).netloc for url in public_requests)
            assert not any(urlsplit(url).path in FAMILY_ROUTES for url in public_requests)
            assert '/lesson-catalog.js' not in public_cache['paths']

            # Same-origin roll-forward is tested on the isolated old fixture only.
            old_server.site = site
            previous_page.evaluate("""async () => {
              const updated = new Promise(resolve => navigator.serviceWorker.addEventListener(
                'controllerchange', resolve, {once:true}
              ));
              const registration = await navigator.serviceWorker.getRegistration();
              await registration.update();
              await Promise.race([updated, new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Worker did not take control')), 15000)
              )]);
            }""")
            wait_for_worker(previous_page)
            assert previous_page.goto(old + '/', wait_until='networkidle').ok
            previous_page.wait_for_function("""async candidate => {
              const names = (await caches.keys()).filter(name => name.startsWith('wtg-public-'));
              return names.length === 1 && names[0] === candidate;
            }""", arg=revision, timeout=30000)
            updated_cache = cache_paths(previous_page)
            assert set(FAMILY_ROUTES).isdisjoint(updated_cache['paths']), updated_cache
            assert LEGACY_CACHE_MARKER not in updated_cache['paths']
            assert not previous_page.evaluate('Boolean(window.EduFamilyLearning || window.EduFamilySync)')
            assert previous_page.evaluate('key => localStorage.getItem(key)', LEGACY_ORIGIN_MARKER) == 'old-origin-only'

            def family_route_statuses(page):
                return page.evaluate("""async paths => Object.fromEntries(await Promise.all(
                  paths.map(async path => [path, (await fetch(path)).status])
                ))""", FAMILY_ROUTES)

            missing = family_route_statuses(previous_page)
            assert all(code == 404 for code in missing.values()), missing
            assert family_route_statuses(public_page) == missing
            assert '/lesson-catalog.js' not in cache_paths(previous_page)['paths']
            assert not outside
            return {
                'status': 'passed',
                'browser': browser.version,
                'transport': 'loopback HTTPS with self-signed certificate',
                'public_http': statuses,
                'absent_family_routes': missing,
                'family_fixture_cache': old_cache['names'],
                'hub_cache': [revision],
                'origin_storage_isolation': True,
                'family_fixture_cache_removed': True,
                'external_hosts': [],
            }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path)
    parser.add_argument('previous_family_fixture', type=Path)
    parser.add_argument('receipt', type=Path)
    args = parser.parse_args()
    with TemporaryDirectory(prefix='pub02-tls-') as tmp:
        cert, key = Path(tmp) / 'cert.pem', Path(tmp) / 'key.pem'
        subprocess.run([
            'openssl', 'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1',
            '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1',
            '-out', str(cert), '-keyout', str(key),
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        public_key = subprocess.check_output(['openssl', 'x509', '-in', str(cert), '-pubkey', '-noout'])
        der = subprocess.check_output(['openssl', 'pkey', '-pubin', '-outform', 'DER'], input=public_key)
        certificate_pin = b64encode(sha256(der).digest()).decode('ascii')
        certificate = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        certificate.load_cert_chain(cert, key)
        receipt = check_public(args.site, args.previous_family_fixture, certificate, certificate_pin)
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps(receipt, indent=2) + '\n', encoding='utf-8')
    print('PASS loopback HTTPS, direct URL boundaries, origin isolation and worker transition')


if __name__ == '__main__':
    main()
