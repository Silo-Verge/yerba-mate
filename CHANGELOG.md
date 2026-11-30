# Changelog — Chromium

## Changes in 0.5.1
- Fixed: the power button now switches from moon to sun while awake.
- Battery protection now monitors in the background instead of only while the popup is open.
- Clearer error for an invalid wake mode.
- Source reformatted; removed unused CSS and the placeholder donation line; Date/Time labels linked to their inputs.

Tested in headless Chromium (start, stop, custom timer, forever, expiry, validation, themes, battery stop). At that stage, physical Windows/macOS sleep behavior had not yet been tested.

## Changes in 0.5.2
- Larger power button, uppercase subtitle, borderless settings gear and subtle battery status row.
- Removed technical battery monitoring explanation from settings.
- Donation link deferred until a destination is configured.

## Changes in 0.5.3
- Folded the appended "refined appearance" CSS into the main rules (no visual change).
- Verified 0.5.2/0.5.3 in headless Chromium with the same suite as 0.5.1.

## Changes in 0.5.4
- Softer dropdown borders in both themes.
- Right-aligned battery limit percentage and themed slider track.
- Apply timer remains visible during active sessions.
- Browser and physical power testing of this revision was pending at the time.

## Changes in 0.5.5
- Apply timer is visible in Sleep and Awake modes; it starts or updates a session using the selected wake mode and duration. Existing validation and battery protection are retained.

## Changes in 0.5.6
- Added an optional Ko-fi donation link in the popup footer.
- Updated documentation and release version.
- Added Silo Verge developer credit to the popup footer.
- Corrected dropdown focus and spacing. No changes to session logic or permissions.
- The donation-enabled 0.5.5 build was reported to pass 41 automated Chromium tests; manual cross-platform verification was reported for 0.5.6.

## Changes in 0.5.7
- Replaced primary extension icons with the original leaf branding; awake and sleep status icons are unchanged.
- Included the leaf logo and linked privacy policy in the README.
- Declared Chrome 116 as the minimum version for the background context API.
- No changes to session logic, popup styling or permissions.
