"""Compile and exercise the isolated Worker, then leave measured JSON in ignored data."""
from pathlib import Path
import gzip
import json
import os
import resource
import select
import shutil
import subprocess
import sys
import time
from contextlib import closing
from urllib.error import HTTPError
from urllib.request import Request, urlopen

lab = Path(__file__).resolve().parent
root = lab.parents[1]
tools = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else lab / 'node_modules'
out = root / 'data/order006-worker'
assets = out / 'assets'
out.mkdir(parents=True, exist_ok=True)
shutil.copytree(root / 'preview/editorial', assets, dirs_exist_ok=True)
for file in ['style.css', 'main.mjs', 'motion.mjs', 'scroll-story.mjs', 'scene.mjs']:
    shutil.copyfile(root / 'public' / file, assets / file)
shutil.copytree(root / 'public/media/fonts', assets / 'media/fonts', dirs_exist_ok=True)
shutil.copyfile(root / 'preview/report-templates/TOVENZA-Creative-Stamp-Paper.pdf', assets / 'stationery.pdf')
shutil.copyfile(lab / 'workerd.capnp', out / 'workerd.capnp')
for overlay in ['hindi-heading.png', 'hindi-notice.png']:
    shutil.copyfile(lab / overlay, assets / overlay)

for entry in ['worker.mjs', 'probe.mjs']:
    subprocess.run([str(tools / '.bin/esbuild'), str(lab / entry), '--bundle', '--format=esm',
                    '--platform=neutral', '--main-fields=module,main', '--external:node:*', '--minify',
                    '--outfile=' + str(out / entry)], env=dict(os.environ, NODE_PATH=str(tools)), check=True)

def request(port, path, status=200, method='GET'):
    try:
        response = urlopen(Request(f'http://127.0.0.1:{port}{path}', method=method), timeout=6)
    except HTTPError as error:
        response = error
    with closing(response):
        assert response.code == status, (path, response.code, response.read(500))
        return response.read()

def times(children):
    return children.ru_utime + children.ru_stime

started = time.perf_counter()
usage = resource.getrusage(resource.RUSAGE_CHILDREN)
with (out / 'workerd.log').open('w') as log:
    read_fd, write_fd = os.pipe()
    process = subprocess.Popen([str(tools / '.bin/workerd'), 'serve', 'workerd.capnp', '--control-fd', str(write_fd)],
                               cwd=out, pass_fds=(write_fd,), stdout=log, stderr=log)
    os.close(write_fd)
    try:
        ports = {}
        deadline = time.monotonic() + 10
        with os.fdopen(read_fd, 'rb', buffering=0) as pipe:
            while len(ports) < 2 and time.monotonic() < deadline:
                if process.poll() is not None or not select.select([pipe], [], [], 1)[0]:
                    continue
                line = pipe.readline().decode()
                if not line:
                    break
                event = json.loads(line)
                if event.get('event') == 'listen':
                    ports[event['socket']] = event['port']
        assert 'candidate' in ports and 'probe' in ports, (ports, (out / 'workerd.log').read_text()[-3000:])
        cold_ms = (time.perf_counter() - started) * 1000
        port = ports['candidate']
        probes = json.loads(request(ports['probe'], '/'))
        checks = {
            '/': b'glass-canvas', '/ventures': b'Learning &amp; Business',
            '/career': b'glass-canvas', '/astrology': b'glass-canvas', '/learning': b'glass-canvas',
            '/career/workspace?profile=operations&role=analyst': b'Priority gaps',
            '/astrology/workspace?chart=d9': b'Navamsa',
            '/astrology/astronomy?date=2024-01-05': b'Astronomy Engine 2.1.19',
            '/learning/workspace?track=business&level=practice': b'Unit economics',
            '/js/gl-scene.js': b'hand-mask.png',
        }
        for path, expected in checks.items():
            assert expected in request(port, path), path
        for path in ['/ventures/recruitment', '/ventures/fashion', '/ventures/real-estate', '/engineering', '/stationery.pdf']:
            request(port, path, 404)
        request(port, '/sign-in', 403)
        request(port, '/career/workspace', 405, 'POST')
        hindi = request(port, '/astrology/report.pdf?lang=hi')
        assert hindi.startswith(b'%PDF-')
        (out / 'worker-hindi-sample.pdf').write_bytes(hindi)
        benchmarks = {}
        for name, path in [('landing', '/career'), ('workspaces', '/learning/workspace?track=business&level=practice'),
                           ('astronomy', '/astrology/astronomy?date=2024-01-05'), ('pdf', '/astrology/report.pdf?profile=london&chart=d9')]:
            duration = []
            for _ in range(30 if name != 'pdf' else 10):
                now = time.perf_counter()
                body = request(port, path)
                duration.append((time.perf_counter() - now) * 1000)
            if name == 'pdf':
                assert body.startswith(b'%PDF-')
                (out / 'worker-sample.pdf').write_bytes(body)
            duration.sort()
            benchmarks[name] = {'requests': len(duration), 'p50Ms': round(duration[len(duration)//2], 2),
                                'p95Ms': round(duration[-(len(duration)//20 or 1)], 2), 'responseBytes': len(body)}
    finally:
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=10)

after = resource.getrusage(resource.RUSAGE_CHILDREN)
worker = (out / 'worker.mjs').read_bytes()
report = {'runtime': subprocess.check_output([str(tools / '.bin/workerd'), '--version'], text=True).splitlines()[0],
          'readyMs': round(cold_ms, 1), 'processCpuMs': round((times(after)-times(usage))*1000, 1),
          'peakChildRssBytes': after.ru_maxrss if sys.platform == 'darwin' else after.ru_maxrss*1024,
          'bundleBytes': len(worker), 'bundleGzipBytes': len(gzip.compress(worker)),
          'benchmarks': benchmarks, 'probes': probes}
(out / 'evidence.json').write_text(json.dumps(report, indent=2)+'\n')
print(json.dumps(report, indent=2))
