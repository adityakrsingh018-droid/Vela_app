# Vela Desktop (Electron)

Lightweight, zero-native-build desktop shell for **Vela**. No Rust/Cargo or C++ toolchains are required.

## Files

- `package.json` — scripts and `electron` devDependency
- `main.js` — single-instance lock, persistent window bounds (`1280×820`, min `900×640`), system tray (`Show Vela`, `New Message`, `Quit`), secure `BrowserWindow` defaults, and IPC handlers
- `preload.js` — minimal sandbox-safe `window.velaDesktop` bridge
- `icon.svg` — Vela Midnight Blue (`#1E3A8A`) & Mint Teal (`#14B8A6`) app icon

## Scripts

Run from `d:\vela\apps\desktop`:

```bash
# Development: loads http://localhost:5173 (override with VELA_DEV_URL)
npm run dev

# Production: loads ../web/dist/index.html
npm run start

# Syntax check main.js and preload.js without launching Electron
npm run check
```

From the monorepo root (`d:\vela`):

```bash
npm run dev:desktop
```

## Security Defaults

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- `webSecurity: true`
- Navigation restricted to the app origin (`http://localhost:5173` in dev, `file://` in prod)
- External links validated in both `preload.js` and `main.js` (`http:`, `https:`, `mailto:` only)

## Preload API (`window.velaDesktop`)

| Method | Signature | Description |
| --- | --- | --- |
| `isDesktop` | `boolean` | Always `true` inside Electron |
| `notify` | `(payload: { title: string; body?: string; silent?: boolean }) => Promise<{ ok: boolean }>` | Shows a native OS notification |
| `getPlatform` | `() => NodeJS.Platform` | Returns `'win32'`, `'darwin'`, `'linux'`, etc. |
| `setBadgeCount` | `(count: number) => Promise<{ ok: boolean; count: number }>` | Updates dock/app badge (and window title count on Windows) |
| `openExternal` | `(url: string) => Promise<{ ok: boolean }>` | Opens validated `http:`, `https:`, or `mailto:` URLs externally |
| `onNavigate` | `(cb: (payload: { view: 'new-message' | 'home' }) => void) => () => void` | Listens for tray navigation intents; returns unsubscribe fn |

## Window Bounds & Tray

- Window bounds are saved to `<userData>/window-bounds.json` and validated against connected displays on startup.
- Closing the window minimizes it to the system tray; use **Tray → Quit** (or OS quit) to exit cleanly.
- Background color and Windows titlebar overlay use `#0F172A` for crisp dark/light theming.
