"""Exercise the packaged extension in Chromium; battery messages are simulated."""
import os
from pathlib import Path
import tempfile
import time
import zipfile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[3]
import json
version = json.loads((root/'platforms/chromium/manifest.json').read_text())['version']
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    extension = Path(tmp)/'extension'
    with zipfile.ZipFile(root/'dist'/f'yerba-mate-chromium-v{version}-store.zip') as z:
        z.extractall(extension)
    options = {'executable_path': os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {'channel': 'chromium'}
    context = p.chromium.launch_persistent_context(str(Path(tmp)/'profile'), headless=True, args=[f'--disable-extensions-except={extension}', f'--load-extension={extension}'], **options)
    try:
        worker = context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker', timeout=20000)
        page = context.new_page()
        page.goto(worker.url.rsplit('/',1)[0]+'/popup.html')
        def send(message):
            return page.evaluate('(m) => chrome.runtime.sendMessage(m)', message)
        def state():
            return page.evaluate('''async () => ({session: !!(await chrome.storage.local.get('session')).session, alarm: !!(await chrome.alarms.get('expiry')), monitor: (await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length > 0})''')
        def expect_state(session, alarm, monitor):
            expected = dict(session=session, alarm=alarm, monitor=monitor)
            deadline = time.monotonic()+15
            while time.monotonic()<deadline:
                if state()==expected: return
                page.wait_for_timeout(100)
            assert state()==expected, (state(),expected)
        def start(end=0):
            assert send(dict(type='start',mode='display',end=end))['ok']
        def battery(level, charging):
            assert send(dict(type='batteryStatus',level=level,charging=charging))['ok']
        page.evaluate("chrome.storage.local.set({settings:{battery:true,threshold:20,notifications:false}})")
        assert send({'type':'stop'})['ok']
        start(); expect_state(True,False,True)
        battery(.1,True); expect_state(True,False,True)
        battery(.9,False); expect_state(True,False,True)
        battery(.2,False); expect_state(False,False,False)
        page.evaluate("chrome.storage.local.set({settings:{battery:false,threshold:20,notifications:false}})")
        start(); battery(.05,False); expect_state(True,False,True)
        assert send({'type':'stop'})['ok']; expect_state(False,False,False)
        start(int(time.time()*1000)+3000); expect_state(True,True,True); expect_state(False,False,False)
        for message in [dict(type='start',mode='bad',end=0),dict(type='start',mode='display',end=1),dict(type='unknown')]:
            assert not send(message)['ok'], message
        print('Packaged Chromium background smoke checks passed')
    finally:
        context.close()
