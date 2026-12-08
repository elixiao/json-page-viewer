# JSON Page Viewer Privacy Policy

Effective date: December 6, 2026

JSON Page Viewer is a Chrome extension that detects and displays JSON pages in the browser. It also provides a viewer for JSON text pasted or loaded from a local file. This policy explains what data the extension handles and how it is handled.

## Data handled by the extension

- **Webpage content:** The extension checks text in pages the user opens over HTTP or HTTPS to determine whether a page contains JSON. It formats only pages that qualify. Page text and parsed data are processed in the current browser page's memory. The extension does not collect page URLs, browsing history, or page content, and does not send them to the developer or third parties.
- **Content provided by the user:** In the extension's viewer, the user may paste text or select a local JSON file. The content is processed in memory in the current tab. The extension does not upload it or keep a content history. Edited content is discarded when the tab is closed or refreshed.
- **Preferences:** The extension uses Chrome `storage.local` to save the default expansion depth, theme, and interface language. These settings remain in the user's browser profile and do not include JSON content.
- **Clipboard:** The extension writes JSON text to the system clipboard only when the user chooses a copy action.

## Sharing and network transfers

The extension does not sell, share, or transmit the content described above to the developer or third parties. It has no account, advertising, analytics, or telemetry features, and does not make its own network requests to fetch or upload JSON content.

The extension complies with the Chrome Web Store User Data Policy, including its Limited Use requirements. Data is used only for the extension's single purpose of viewing JSON pages, and is not used for advertising, profiling, or unrelated purposes.

## Permissions

The extension needs to run on HTTP and HTTPS pages to identify JSON content. It performs detection only on pages where the browser permits extension scripts to run; it does not request APIs outside the page or read website storage. The `storage` permission is used only for the preferences listed above. Access to local file URLs requires the user to enable the corresponding option in Chrome's extension settings.

## Retention and security

Webpage text and user-provided JSON are processed in the current tab and are not persisted by the extension. Preferences can be removed through Chrome's extension data controls. The extension's dependencies are distributed with the installation package, and JSON parsing and display happen locally.

## Changes and contact

If the extension's data practices change, this policy will be updated and the latest version will be linked from the extension's store listing.

For privacy questions or requests, contact: **elixiao@gmail.com**.
