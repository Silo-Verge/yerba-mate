<p align="center">
  <img src="yerba-mate-leaf.png" width="128" alt="Yerba Mate Logo">
</p>

# Yerba Mate for Chromium v0.5.9

Developed by [Silo Verge](https://github.com/Silo-Verge). Requires Chrome 116 or later, or a compatible Chromium browser.

## Install

1. Extract the Chromium ZIP into a new folder, or use `platforms/chromium` from the source repository.
2. Open `chrome://extensions`, `brave://extensions` or `edge://extensions`.
3. Enable Developer mode and select **Load unpacked**.
4. Select the folder containing `manifest.json`.

## Usage

Choose a wake mode and duration, then press the power button. Use Apply timer to change an active timer. Sessions can resume after a browser restart. Battery protection works even when the popup is closed and ends the session at or below your chosen limit when unplugged. Notifications are optional.

## Development

From the repository root:

```sh
python3 scripts/package_chromium.py
node --test platforms/chromium/tests/*.test.cjs
```

For browser integration tests, install Playwright and Chromium, then run the smoke test after building the ZIP. Use the Playwright version pinned in `.github/workflows/chromium.yml`.

```sh
python -m pip install "playwright==$(sed -n 's/.*pip install playwright==//p' .github/workflows/chromium.yml)"
python -m playwright install chromium
python platforms/chromium/tests/browser_smoke.py
```

The tests cover popup behavior and browser session management, including simulated battery readings. Check sleep prevention and battery protection on physical hardware separately.

[Privacy policy](PRIVACY.md) · [Changelog](CHANGELOG.md) · [MPL 2.0 license](LICENSE) · [Project repository](https://github.com/Silo-Verge/yerba-mate)

[Buy me a mate 🧉](https://ko-fi.com/siloverge) (optional).
