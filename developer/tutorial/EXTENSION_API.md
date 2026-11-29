# FreeLand Extension API Guide

This guide explains how to build a page-based Extension and call FreeLand Browser APIs with `fl.js`. FreeLand loads `fl.js` into the Extension page automatically. Do not add your own `<script src="fl.js">` tag.

## Getting started

### 1. Prepare your Extension files

Example folder structure:

```text
my-extension/
├── manifest.json
├── index.html
├── style.css
└── app.js
```

Put `manifest.json` at the ZIP root or inside one top-level folder:

```json
{
  "id": "my-extension",
  "name": "My Extension",
  "version": "1.0.0",
  "entry": "index.html",
  "permissions": ["tabs", "page", "storage"]
}
```

`id` may contain lowercase letters, numbers, periods, hyphens, and underscores. `entry` is the HTML page opened for the Extension. If omitted, FreeLand looks for `index.html`. Declare only the permissions the Extension needs. `addressBar` permits reading and changing the URL/search field. `userActivity` permits receiving page interaction event metadata. `source` permits reading and editing files in an already-created Local Copy. If `permissions` is omitted, the current implementation requests all supported permissions.

To use the new capabilities, include the relevant permissions in `manifest.json`; for example: `"permissions": ["page", "events", "addressBar", "userActivity"]`. An installed Extension must be updated to declare new permissions before FreeLand can request them.

## API: Read and edit a Local Copy

These methods access only the website copy created on disk from the Page Source window. Before using them, open **Settings → Page Source → Build Local Copy…** and choose a folder. The API does not create a copy implicitly and never writes to the live website or the original server files.

**Permission:** `source`

### `fl.source.getLocalCopyInfo()`

**Purpose:** Check whether the current tab has a usable Local Copy and read its root folder and source page URL.

```js
const copy = await fl.control(() => fl.source.getLocalCopyInfo());
if (!copy.available) throw new Error("Create a Local Copy in Page Source first.");
console.log(copy.rootPath, copy.sourceURL);
```

### `fl.source.list(path?)`

**Purpose:** List all files and folders below the Local Copy root, or below a relative folder path. Results include relative `path`, `type` (`"file"` or `"directory"`), and file `size` in bytes.

```js
const entries = await fl.control(() => fl.source.list());
console.log(entries);
// [{ path: "example.com/index.html", type: "file", size: 842 }, ...]
```

### `fl.source.read(path)` and `fl.source.write(path, content)`

**Purpose:** Read a UTF-8 text file or replace the content of an existing Local Copy file.

```js
await fl.control(async () => {
  const path = "example.com/index.html";
  const html = await fl.source.read(path);
  await fl.source.write(path, html.replace("Old title", "New title"));
});
```

### `fl.source.createFile(path, content?)` and `fl.source.createDirectory(path)`

**Purpose:** Add a new text file or folder inside the Local Copy. `createFile` creates missing parent folders as needed; `createDirectory` creates nested folders.

```js
await fl.control(async () => {
  await fl.source.createDirectory("example.com/styles/extra");
  await fl.source.createFile("example.com/styles/extra/site.css", "body { color: navy; }\n");
});
```

All paths are relative to the Local Copy. Absolute paths, `..` traversal, and symbolic links are rejected. Read/write content is limited to UTF-8 text files up to 2 MB per operation. `write()` changes the local file only; reload the Local Copy preview to see saved edits. The Local Copy must belong to the currently active source page or its local preview.

### 2. Call Browser APIs inside `fl.control`

Regular HTML and JavaScript run in the Extension's own page. Its `document`, `window`, `console`, and `localStorage` do not refer to a website open in a Browser tab. To control the Browser, call APIs inside `fl.control(callback)`. The API Bridge currently accepts calls from local file Extensions installed from ZIPs. URL Extensions can display a website, but the Bridge rejects `fl.*` calls from remote pages:

```js
const result = await fl.control(async () => {
  const tabs = await fl.tabs.list();
  return tabs;
});

console.log(result);
```

The callback and its functions stay in the Extension Runtime. Only the action name and serializable data cross the API Bridge to Browser Core. Calling `fl.*` outside `fl.control` throws an error.

### 3. Install and enable the Extension

Package the Extension files into a ZIP and install it from the Extensions page. Then switch the Extension on. When an API requests permission, the user must grant it before that API group can run.

## Return values and errors

Successful methods return the type described in each section, such as an object, array, string, or `true`. A failed request throws an `Error`, so use `try...catch`:

```js
try {
  const tabs = await fl.control(() => fl.tabs.list());
  console.log(tabs);
} catch (error) {
  console.error("FreeLand API request failed:", error.message);
}
```

Every request checks that its permission is declared in the manifest and granted by the user.

## API: Run Browser API calls

### `fl.control(callback)`

**Name:** `fl.control(callback)`  
**Purpose:** Establish the call scope required for `fl.*` Browser API requests. The callback runs in the Extension Runtime and its return value is passed back to the caller.  
**Syntax:**

```js
await fl.control(callback)
```

**Example and result:**

```js
const count = await fl.control(async () => {
  const tabs = await fl.tabs.list();
  return tabs.length;
});
console.log(count); // For example, 2
```

## API: Manage and inspect tabs

**Permission:** `tabs`

### `fl.tabs.list()`

**Name:** `fl.tabs.list()`  
**Purpose:** Get the list of open Browser tabs.  
**Syntax:**

```js
await fl.tabs.list()
```

**Example and result:**

```js
const tabs = await fl.control(() => fl.tabs.list());
console.log(tabs);
```

```js
[
  { "id": "tab-id-1", "url": "https://example.com/", "title": "Example", "active": true, "isLoading": false },
  { "id": "tab-id-2", "url": "https://freeland.example/", "title": "FreeLand", "active": false, "isLoading": true }
]
```

Each tab has `id`, `url`, `title`, `active`, and `isLoading` fields.

### `fl.tabs.create(url?)`

**Name:** `fl.tabs.create(url?)`  
**Purpose:** Open a new Browser tab. If `url` is omitted, the Browser's home page opens.  
**Syntax:**

```js
await fl.tabs.create()
await fl.tabs.create(url)
```

**Example and result:**

```js
const tabId = await fl.control(() => fl.tabs.create("https://example.com"));
console.log(tabId); // "tab-id-3"
```

### `fl.tabs.activate(tabId)`

**Name:** `fl.tabs.activate(tabId)`  
**Purpose:** Switch to the specified tab.  
**Syntax:**

```js
await fl.tabs.activate(tabId)
```

**Example and result:**

```js
const tabs = await fl.control(() => fl.tabs.list());
const otherTab = tabs.find(tab => !tab.active);
if (otherTab) {
  const changed = await fl.control(() => fl.tabs.activate(otherTab.id));
  console.log(changed); // true
}
```

The API throws an error if the `tabId` does not exist.

### `fl.tabs.close(tabId)`

**Name:** `fl.tabs.close(tabId)`  
**Purpose:** Close the specified tab.  
**Syntax:**

```js
await fl.tabs.close(tabId)
```

**Example and result:**

```js
const closed = await fl.control(() => fl.tabs.close("tab-id-3"));
console.log(closed); // true
```

## API: Read and control a web page

These methods operate on the specified Browser tab. If `tabId` is omitted, they use the Browser's main tab.

**Permission:** `page`

### `fl.page.getInfo(tabId?)`

**Name:** `fl.page.getInfo(tabId?)`  
**Purpose:** Read the page URL, title, loading state, and back/forward availability.  
**Syntax:**

```js
await fl.page.getInfo()
await fl.page.getInfo(tabId)
```

**Example and result:**

```js
const info = await fl.control(() => fl.page.getInfo());
console.log(info);
```

```js
{ "url": "https://example.com/", "title": "Example", "isLoading": false, "canGoBack": true, "canGoForward": false }
```

### `fl.page.getText(tabId?)`

**Name:** `fl.page.getText(tabId?)`  
**Purpose:** Read the page's `document.body.innerText`.  
**Syntax:** `await fl.page.getText()` or `await fl.page.getText(tabId)`  
**Example and result:**

```js
const text = await fl.control(() => fl.page.getText());
console.log(text); // "Page heading\nText on the page..."
```

### `fl.page.getHTML(tabId?)`

**Name:** `fl.page.getHTML(tabId?)`  
**Purpose:** Read the current `document.documentElement` HTML.  
**Syntax:** `await fl.page.getHTML()` or `await fl.page.getHTML(tabId)`  
**Example and result:**

```js
const html = await fl.control(() => fl.page.getHTML());
console.log(html); // "<html>...current page HTML...</html>"
```

### `fl.page.getSource(tabId?)`

**Name:** `fl.page.getSource(tabId?)`  
**Purpose:** Read the current page's live DOM as an HTML string. This is an alias for `getHTML()`; it reflects the DOM after page scripts have run, not the server's original response bytes.  
**Permission:** `page`  
**Syntax:** `await fl.page.getSource()` or `await fl.page.getSource(tabId)`

```js
const source = await fl.control(() => fl.page.getSource());
console.log(source); // Current document HTML
```

External CSS/JavaScript/image files are not embedded in this string. Use `fl.page.getResources()` to list page-reported resources. `fl.network.fetch()` can request an HTTP/HTTPS resource separately.

### `fl.page.getLocalStorage(tabId?)`, `setLocalStorage(key, value, tabId?)`, `removeLocalStorage(key, tabId?)`, `clearLocalStorage(tabId?)`

**Purpose:** Read or change `localStorage` belonging to the origin currently open in a Browser tab. Values are strings, matching the Web Storage API.  
**Permission:** `page`

```js
await fl.control(async () => {
  const values = await fl.page.getLocalStorage();
  console.log(values); // { theme: "dark", tokenHint: "..." }
  await fl.page.setLocalStorage("theme", "light");
  await fl.page.removeLocalStorage("oldKey");
  // await fl.page.clearLocalStorage(); // removes every localStorage key for this origin
});
```

The browser operates on the selected tab when `tabId` is omitted. WebKit may reject access for pages such as some `file:` URLs or when the page's storage is unavailable; those failures are returned as errors.

### `fl.page.getResources(tabId?)`

**Name:** `fl.page.getResources(tabId?)`  
**Purpose:** Read resources reported by the page through the Resource Timing API.  
**Syntax:** `await fl.page.getResources()` or `await fl.page.getResources(tabId)`  
**Example and result:**

```js
const resources = await fl.control(() => fl.page.getResources());
console.log(resources);
```

```js
[
  { "name": "https://example.com/style.css", "type": "link", "duration": 12.4, "size": 1200 },
  { "name": "https://example.com/app.js", "type": "script", "duration": 20.1, "size": 3500 }
]
```

The returned list depends on the entries the page exposes through the Resource Timing API.

### `fl.page.navigate(url, tabId?)`

**Name:** `fl.page.navigate(url, tabId?)`  
**Purpose:** Navigate a tab to a URL or search text.  
**Syntax:**

```js
await fl.page.navigate(url)
await fl.page.navigate(url, tabId)
```

**Example and result:**

```js
const destination = await fl.control(() => fl.page.navigate("https://example.com"));
console.log(destination); // The URL FreeLand opened
```

If the input is not recognized as a URL, FreeLand applies its address-bar rules and searches when needed. The method returns the URL it opened.

### `fl.page.reload(tabId?)`, `fl.page.back(tabId?)`, and `fl.page.forward(tabId?)`

**Name:** Reload, go back, or go forward in a tab.  
**Purpose:** Control the tab's navigation history.  
**Syntax:**

```js
await fl.page.reload()
await fl.page.reload(tabId)
await fl.page.back()
await fl.page.back(tabId)
await fl.page.forward()
await fl.page.forward(tabId)
```

**Example and result:**

```js
const ok = await fl.control(() => fl.page.back());
console.log(ok); // true when the command is accepted
```

These methods return `true` when the command is accepted, even if there is no history entry to navigate to.

### `fl.page.click(selector, tabId?)`

**Name:** `fl.page.click(selector, tabId?)`  
**Purpose:** Call `click()` on the first element matching the CSS selector.  
**Syntax:**

```js
await fl.page.click(selector)
await fl.page.click(selector, tabId)
```

**Example and result:**

```js
const clicked = await fl.control(() => fl.page.click("button[type='submit']"));
console.log(clicked); // true
```

If no element matches, the API throws an error. This is a DOM click, not physical mouse input.

### `fl.page.type(selector, text, tabId?)`

**Name:** `fl.page.type(selector, text, tabId?)`  
**Purpose:** Focus an element, set its text, and dispatch `input` and `change` events.  
**Syntax:**

```js
await fl.page.type(selector, text)
await fl.page.type(selector, text, tabId)
```

**Example and result:**

```js
const typed = await fl.control(() => fl.page.type("input[name='q']", "FreeLand Browser"));
console.log(typed); // true
```

This sets the value through the DOM; it does not simulate real keyboard input. If no element matches, the API throws an error.

### `fl.page.scroll(selector, x?, y?, tabId?)`

**Name:** `fl.page.scroll(selector, x?, y?, tabId?)`  
**Purpose:** Scroll the matching element into the center of the view, then scroll the page by `x` and `y`.  
**Syntax:**

```js
await fl.page.scroll(selector)
await fl.page.scroll(selector, x, y)
await fl.page.scroll(selector, x, y, tabId)
```

**Example and result:**

```js
const position = await fl.control(() => fl.page.scroll("#results", 0, 300));
console.log(position); // { "scrollX": 0, "scrollY": 300 }
```

### `fl.scripting.executeScript({ code, tabId? })`

**Name:** `fl.scripting.executeScript({ code, tabId? })`  
**Purpose:** Evaluate JavaScript in the Browser tab's main frame and page world.  
**Permission:** `scripting`  
**Syntax:**

```js
await fl.scripting.executeScript({ code })
await fl.scripting.executeScript({ code, tabId })
```

**Example 1 and result:**

```js
const result = await fl.control(() => fl.scripting.executeScript({
  code: "({ title: document.title, url: location.href })"
}));
console.log(result); // { title: "Example", url: "https://example.com/" }
```

**Example 2 — target a specific tab:**

```js
const title = await fl.control(() => fl.scripting.executeScript({
  tabId: "tab-id-2",
  code: "document.title"
}));
console.log(title); // "FreeLand"
```

The script must contain 1–262,144 characters. Its result must be serializable across the Bridge. It runs in the top frame only and does not provide physical mouse or keyboard control.

## API: Read Browser information

**Permission:** `browser`

### `fl.browser.getInfo()`

**Name:** `fl.browser.getInfo()`  
**Purpose:** Read the Browser name, version, and engine.  
**Syntax:** `await fl.browser.getInfo()`  
**Example and result:**

```js
const browser = await fl.control(() => fl.browser.getInfo());
console.log(browser); // { "name": "FreeLand Browser", "version": "1.0", "engine": "WebKit" }
```

### `fl.browser.getHomePage()`

**Name:** `fl.browser.getHomePage()`  
**Purpose:** Read the Browser's configured home page URL.  
**Syntax:** `await fl.browser.getHomePage()`  
**Example and result:**

```js
const home = await fl.control(() => fl.browser.getHomePage());
console.log(home); // For example, "https://www.google.com"
```

### `fl.browser.getUserAgent(tabId?)`

**Name:** `fl.browser.getUserAgent(tabId?)`  
**Purpose:** Read the `navigator.userAgent` visible to the page in the specified tab.  
**Syntax:** `await fl.browser.getUserAgent()` or `await fl.browser.getUserAgent(tabId)`  
**Example and result:**

```js
const userAgent = await fl.control(() => fl.browser.getUserAgent());
console.log(userAgent); // A string such as "Mozilla/5.0 ..."
```

## API: Set the User-Agent

**Permission:** `spoofing`

### `fl.spoofing.setUserAgent(userAgent, tabId?)`

**Name:** `fl.spoofing.setUserAgent(userAgent, tabId?)`  
**Purpose:** Set a custom User-Agent for a tab's WebView, or restore WebKit's default with `null`.  
**Syntax:**

```js
await fl.spoofing.setUserAgent(userAgent)
await fl.spoofing.setUserAgent(userAgent, tabId)
await fl.spoofing.setUserAgent(null, tabId?)
```

**Example 1 — set a custom value:**

```js
await fl.control(() => fl.spoofing.setUserAgent("My Extension Test Agent/1.0"));
// Returns true. Reload the page for the next navigation to use this value.
```

**Example 2 — restore WebKit's default:**

```js
await fl.control(() => fl.spoofing.setUserAgent(null));
// Returns true.
```

The value must be a string up to 1,024 characters or `null`. This changes the User-Agent WebKit uses; it does not change all other identity information.

## API: Read and change the address bar

**Permission:** `addressBar`

### `fl.addressBar.getValue()`, `setValue(text)`, and `submit()`

**Purpose:** Read the text in the Browser's address/search field, replace it, or submit it using the Browser's normal address/search handling.

```js
await fl.control(async () => {
  const currentText = await fl.addressBar.getValue();
  await fl.addressBar.setValue("FreeLand Browser API");
  await fl.addressBar.submit(); // Runs the normal URL detection/search flow
});
```

`setValue()` only changes the field; it does not navigate until `submit()` is called. Text is limited to 8,192 characters.

## API: Store Extension data

Stored data persists and is scoped to the Extension ID. It is separate from the page's `localStorage`.

**Permission:** `storage`

### `fl.storage.get(key)`

**Name:** `fl.storage.get(key)`  
**Purpose:** Read a value by key. Returns `null` when the key is missing.  
**Syntax:** `await fl.storage.get(key)`  
**Example and result:**

```js
const settings = await fl.control(() => fl.storage.get("settings"));
console.log(settings); // The stored object, or null
```

### `fl.storage.set(key, value)`

**Name:** `fl.storage.set(key, value)`  
**Purpose:** Store a JSON-serializable value.  
**Syntax:** `await fl.storage.set(key, value)`  
**Example and result:**

```js
const saved = await fl.control(() => fl.storage.set("settings", {
  theme: "dark",
  refreshMinutes: 15
}));
console.log(saved); // true
```

### `fl.storage.remove(key)` and `fl.storage.clear()`

**Name:** Remove one key or clear all data for this Extension.  
**Syntax:**

```js
await fl.storage.remove(key)
await fl.storage.clear()
```

**Example and result:**

```js
await fl.control(async () => {
  await fl.storage.remove("settings"); // true
  await fl.storage.clear();            // true
});
```

## API: Send HTTP/HTTPS requests

**Permission:** `network`

### `fl.network.fetch(url, options?)`

**Name:** `fl.network.fetch(url, options?)`  
**Purpose:** Send an HTTP request and return the response status, headers, and body.  
**Syntax:**

```js
await fl.network.fetch(url)
await fl.network.fetch(url, { method, headers, body })
```

`method` supports `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `HEAD`; the default is `GET`. `headers` must be an object with string values. `body` supports strings.

**Example 1 — GET:**

```js
const response = await fl.control(() =>
  fl.network.fetch("https://example.com/api/status")
);
console.log(response.status, response.ok, response.body);
```

Example result:

```js
{ "url": "https://example.com/api/status", "status": 200, "ok": true,
  "headers": { "Content-Type": "application/json" },
  "body": "{\"ready\":true}", "bodyIsBase64": false }
```

**Example 2 — POST JSON:**

```js
const response = await fl.control(() => fl.network.fetch(
  "https://example.com/api/items",
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "notebook" })
  }
));
console.log(response.status); // For example, 201
```

The URL must use HTTP or HTTPS. Responses are limited to 4 MiB and requests time out after about 30 seconds. If the body is not UTF-8, `body` is returned as Base64 and `bodyIsBase64` is `true`. `ok` indicates an HTTP status from 200 through 299.

## API: Download a file

**Permission:** `downloads`

### `fl.download.save(url, suggestedName?)`

**Name:** `fl.download.save(url, suggestedName?)`  
**Purpose:** Show a save dialog and download an HTTP/HTTPS resource to the location selected by the user.  
**Syntax:**

```js
await fl.download.save(url)
await fl.download.save(url, suggestedName)
```

**Example and result:**

```js
const result = await fl.control(() => fl.download.save(
  "https://example.com/files/report.pdf",
  "monthly-report.pdf"
));
console.log(result); // { "url": "/path/to/monthly-report.pdf", "bytes": 12345 }
```

The user confirms or cancels in the save dialog. If the user cancels, the API throws an error. The URL must use HTTP or HTTPS.

## API: Listen for Browser events

**Permission:** `events`

### `fl.events.on(name, callback)`

**Name:** `fl.events.on(name, callback)`  
**Purpose:** Subscribe to an event. Returns a function that unsubscribes the callback.  
**Syntax:**

```js
const unsubscribe = await fl.events.on(name, callback)
await unsubscribe()
```

Supported events and callback data:

| Event name | Example data |
| --- | --- |
| `tabs.created` | `{ tabId, url }` |
| `tabs.activated` | `{ tabId }` |
| `tabs.removed` | `{ tabId }` |
| `page.navigationStarted` | `{ tabId, url }` |
| `page.navigationCommitted` | `{ tabId, url }` |
| `page.loaded` | `{ tabId, url, title }` |
| `page.loadFailed` | `{ tabId, url, error }` |
| `page.userInteraction` | `{ tabId, type, tag, id, role, inputType, key? }` |
| `addressBar.changed` | `{ text }` |
| `addressBar.submitted` | `{ text }` |

`page.userInteraction` requires both `events` and `userActivity`. It reports click, input, submit, and non-character key events from the main page frame. It does not include text typed into inputs, form values, pointer coordinates, or interactions in child frames. It cannot observe activity elsewhere in macOS. Address bar events require both `events` and `addressBar`; they contain the address/search text because that is the value being monitored.

**Example 1 — listen for an event:**

```js
let unsubscribeLoaded;

await fl.control(async () => {
  unsubscribeLoaded = await fl.events.on("page.loaded", event => {
    // This callback runs in the Extension's JavaScript context.
    document.querySelector("#status").textContent = event.title;
    console.log(event.url);
  });
});
```

**Example 2 — stop listening:**

```js
await fl.control(() => unsubscribeLoaded());
```

If an event callback needs to call a Browser API, wrap that call in `fl.control`:

```js
await fl.control(() => fl.events.on("tabs.created", async event => {
  const tabs = await fl.control(() => fl.tabs.list());
  console.log(event.tabId, tabs.length);
}));
```

## Combined example: Inspect the active tab and count inspections

```js
async function inspectActiveTab() {
  try {
    const result = await fl.control(async () => {
      const tabs = await fl.tabs.list();
      const activeTab = tabs.find(tab => tab.active);
      const page = await fl.page.getInfo(activeTab?.id);
      const previousCount = await fl.storage.get("inspectCount") ?? 0;
      const inspectCount = previousCount + 1;
      await fl.storage.set("inspectCount", inspectCount);

      return { activeTab, page, inspectCount };
    });

    console.log(result);
  } catch (error) {
    console.error(error.message);
  }
}
```

The result is an object containing the active tab, page information, and the saved inspection count. For example:

```js
{
  activeTab: { id: "tab-id-1", url: "https://example.com/", title: "Example", active: true, isLoading: false },
  page: { url: "https://example.com/", title: "Example", isLoading: false, canGoBack: false, canGoForward: false },
  inspectCount: 3
}
```

## Known limitations

- The Extension must be enabled, and `fl.*` calls must run inside `fl.control(callback)`.
- The API Bridge currently works with local ZIP-based file Extensions. URL Extensions cannot call `fl.*` yet.
- If `tabId` is omitted, methods target the Browser's main tab. Use IDs from `fl.tabs.list()` for other tabs.
- `executeScript` runs only in the page's main frame; it is not an API for physical input control.
- `page.click`, `page.type`, and `page.scroll` operate on the DOM, not real mouse or keyboard events.
- `getResources` reads only Resource Timing entries exposed by the page.
- `setUserAgent` changes only WebKit's User-Agent and applies to the next navigation after reloading the page.
- `network.fetch` supports HTTP/HTTPS and responses up to 4 MiB. `download.save` asks the user to choose a path and filename.
- WebKit does not expose all of its internals to Extensions. Only the APIs listed in this guide are implemented.

## Easy Explain

This section gives a simple explanation of every callable function in `fl.js`. Call Browser APIs inside `fl.control(...)`, and declare and grant each required permission.

### `fl.control(callback)`

- **Purpose:** Opens the scope in which Extension code can call Browser APIs. The callback stays in the Extension Runtime.
- **Example:** `const tabs = await fl.control(() => fl.tabs.list());`
- **Result:** Returns the callback's result, such as an array of tabs.
- **Benefit:** Keeps Extension JavaScript separate from website JavaScript and routes requests through the permission-checked API Bridge.

### Tabs

#### `fl.tabs.list()`

- **Purpose:** Gets the open Browser tabs.
- **Example:** `const tabs = await fl.control(() => fl.tabs.list());`
- **Result:** An array of `{ id, url, title, active, isLoading }` objects.
- **Benefit:** Helps the Extension find tabs to display or control.

#### `fl.tabs.create(url?)`

- **Purpose:** Opens a new tab. If `url` is omitted, the Browser opens its home page.
- **Example:** `const id = await fl.control(() => fl.tabs.create("https://example.com"));`
- **Result:** The new tab's ID.
- **Benefit:** Lets the Extension open a page for the user.

#### `fl.tabs.activate(tabId)`

- **Purpose:** Switches to the specified tab.
- **Example:** `await fl.control(() => fl.tabs.activate(id));`
- **Result:** `true` when accepted; an error if the ID does not exist.
- **Benefit:** Brings the relevant tab into view.

#### `fl.tabs.close(tabId)`

- **Purpose:** Closes the specified tab.
- **Example:** `await fl.control(() => fl.tabs.close(id));`
- **Result:** `true` when the close request is accepted.
- **Benefit:** Helps the Extension manage tabs it no longer needs.

### Page

#### `fl.page.getInfo(tabId?)`

- **Purpose:** Reads a tab's URL, title, loading state, and back/forward availability.
- **Example:** `const info = await fl.control(() => fl.page.getInfo());`
- **Result:** An object such as `{ url, title, isLoading, canGoBack, canGoForward }`.
- **Benefit:** Shows page status without manually inspecting the DOM.

#### `fl.page.getText(tabId?)`

- **Purpose:** Reads `document.body.innerText` from the page.
- **Example:** `const text = await fl.control(() => fl.page.getText());`
- **Result:** A string containing the page text.
- **Benefit:** Makes page text available for search or processing.

#### `fl.page.getHTML(tabId?)`

- **Purpose:** Reads the current live DOM as HTML, after page scripts have run.
- **Example:** `const html = await fl.control(() => fl.page.getHTML());`
- **Result:** A string containing `document.documentElement.outerHTML`.
- **Benefit:** Helps inspect the HTML currently shown by the Browser.

#### `fl.page.getSource(tabId?)`

- **Purpose:** Reads the current live DOM as HTML. This is an alias of `getHTML()`, not the server's original response bytes.
- **Example:** `const source = await fl.control(() => fl.page.getSource());`
- **Result:** A string containing the current HTML.
- **Benefit:** Provides a clearly named way to inspect the page markup; external files must be read separately.

#### `fl.page.getResources(tabId?)`

- **Purpose:** Gets resources exposed by the page through the Resource Timing API.
- **Example:** `const resources = await fl.control(() => fl.page.getResources());`
- **Result:** An array of objects such as `{ name, type, duration, size }`.
- **Benefit:** Helps find CSS, JavaScript, and other resource URLs used by a page.

#### `fl.page.getLocalStorage(tabId?)`

- **Purpose:** Reads all `localStorage` keys and values for the tab's current origin.
- **Example:** `const values = await fl.control(() => fl.page.getLocalStorage());`
- **Result:** An object containing string keys and values.
- **Benefit:** Lets an Extension inspect website settings stored on this device.

#### `fl.page.setLocalStorage(key, value, tabId?)`

- **Purpose:** Adds or replaces a key in the website's `localStorage`.
- **Example:** `await fl.control(() => fl.page.setLocalStorage("theme", "dark"));`
- **Result:** `true` when the value is saved.
- **Benefit:** Changes a website preference stored for that origin.

#### `fl.page.removeLocalStorage(key, tabId?)`

- **Purpose:** Removes one key from the website's `localStorage`.
- **Example:** `await fl.control(() => fl.page.removeLocalStorage("oldSetting"));`
- **Result:** `true` when the operation completes.
- **Benefit:** Deletes one stored item while keeping other keys.

#### `fl.page.clearLocalStorage(tabId?)`

- **Purpose:** Removes every `localStorage` key for the current origin.
- **Example:** `await fl.control(() => fl.page.clearLocalStorage());`
- **Result:** `true` when the operation completes.
- **Benefit:** Resets all local website preferences for that origin.

#### `fl.page.click(selector, tabId?)`

- **Purpose:** Calls DOM `click()` on the first element matching a CSS selector.
- **Example:** `await fl.control(() => fl.page.click("button[type=submit]"));`
- **Result:** `true`, or an error if no element matches.
- **Benefit:** Activates a page element through the DOM without simulating a physical mouse click.

#### `fl.page.type(selector, text, tabId?)`

- **Purpose:** Sets an element's text and dispatches `input` and `change` events.
- **Example:** `await fl.control(() => fl.page.type("input[name=q]", "FreeLand"));`
- **Result:** `true`, or an error if no element matches.
- **Benefit:** Fills a form through the DOM; it does not simulate physical keyboard input.

#### `fl.page.scroll(selector, x?, y?, tabId?)`

- **Purpose:** Scrolls the matching element into view, then scrolls by `x` and `y`.
- **Example:** `const pos = await fl.control(() => fl.page.scroll("#results", 0, 300));`
- **Result:** An object such as `{ scrollX, scrollY }`.
- **Benefit:** Moves the page to a useful section programmatically.

#### `fl.page.navigate(url, tabId?)`

- **Purpose:** Opens a URL or sends text through the Browser's search rules.
- **Example:** `const opened = await fl.control(() => fl.page.navigate("https://example.com"));`
- **Result:** The URL that the Browser opened or searched for.
- **Benefit:** Navigates a tab from an Extension command.

#### `fl.page.reload(tabId?)`

- **Purpose:** Reloads the page in a tab.
- **Example:** `await fl.control(() => fl.page.reload());`
- **Result:** `true` when the command is accepted.
- **Benefit:** Refreshes the page after a change.

#### `fl.page.back(tabId?)`

- **Purpose:** Goes back one step in the tab's navigation history.
- **Example:** `await fl.control(() => fl.page.back());`
- **Result:** `true` when accepted, even if there is no previous page.
- **Benefit:** Lets the Extension control the tab's back navigation.

#### `fl.page.forward(tabId?)`

- **Purpose:** Goes forward one step in the tab's navigation history.
- **Example:** `await fl.control(() => fl.page.forward());`
- **Result:** `true` when accepted, even if there is no next page.
- **Benefit:** Returns to a page the user just navigated back from.

### Scripting

#### `fl.scripting.executeScript({ code, tabId? })`

- **Purpose:** Runs JavaScript in the tab's main frame and page world.
- **Example:** `const title = await fl.control(() => fl.scripting.executeScript({ code: "document.title" }));`
- **Result:** The script's serializable return value.
- **Benefit:** Supports page-specific tasks that are not covered by the other page APIs.

### Browser and Address Bar

#### `fl.browser.getInfo()`

- **Purpose:** Reads the Browser name, version, and engine.
- **Example:** `const info = await fl.control(() => fl.browser.getInfo());`
- **Result:** An object such as `{ name: "FreeLand Browser", version: "1.0", engine: "WebKit" }`.
- **Benefit:** Lets an Extension identify the Browser it is running in.

#### `fl.browser.getHomePage()`

- **Purpose:** Reads the home page URL for the current profile.
- **Example:** `const home = await fl.control(() => fl.browser.getHomePage());`
- **Result:** The URL as a string.
- **Benefit:** Lets an Extension return to or display the configured home page.

#### `fl.browser.getUserAgent(tabId?)`

- **Purpose:** Reads the User-Agent visible to the page in a tab.
- **Example:** `const ua = await fl.control(() => fl.browser.getUserAgent());`
- **Result:** The User-Agent string.
- **Benefit:** Helps diagnose website compatibility for that tab.

#### `fl.addressBar.getValue()`

- **Purpose:** Reads the text currently in the URL/search field.
- **Example:** `const query = await fl.control(() => fl.addressBar.getValue());`
- **Result:** The field text as a string.
- **Benefit:** Lets an Extension inspect the address or search text being prepared.

#### `fl.addressBar.setValue(text)`

- **Purpose:** Changes the URL/search field without navigating yet.
- **Example:** `await fl.control(() => fl.addressBar.setValue("https://example.com"));`
- **Result:** `true` when the text is set.
- **Benefit:** Lets an Extension fill or edit an address before it is submitted.

#### `fl.addressBar.submit()`

- **Purpose:** Submits the current field text through the Browser's normal URL and search handling.
- **Example:** `await fl.control(() => fl.addressBar.submit());`
- **Result:** `true` when accepted; an error if the field is empty.
- **Benefit:** Opens the prepared address using the Browser's normal detection and search engine.

### Local Copy source files

These functions require a Local Copy created first in **Settings → Page Source → Build Local Copy…** and the `source` permission.

#### `fl.source.getLocalCopyInfo()`

- **Purpose:** Checks whether the current tab has a usable Local Copy.
- **Example:** `const copy = await fl.control(() => fl.source.getLocalCopyInfo());`
- **Result:** `{ available, rootPath?, sourceURL? }`.
- **Benefit:** Confirms that the Extension can safely work with local files and shows the copy location.

#### `fl.source.list(path?)`

- **Purpose:** Lists all files and folders in the Local Copy, or under a selected relative folder.
- **Example:** `const files = await fl.control(() => fl.source.list("example.com"));`
- **Result:** An array of `{ path, type, size }` entries; paths are relative to the Local Copy root.
- **Benefit:** Helps the Extension find files to read or edit.

#### `fl.source.read(path)`

- **Purpose:** Reads a UTF-8 text file from the Local Copy.
- **Example:** `const html = await fl.control(() => fl.source.read("example.com/index.html"));`
- **Result:** The file content as a string.
- **Benefit:** Lets the Extension inspect website source saved on this device.

#### `fl.source.write(path, content)`

- **Purpose:** Replaces the contents of an existing Local Copy file.
- **Example:** `await fl.control(() => fl.source.write("example.com/index.html", "<h1>Local edit</h1>"));`
- **Result:** `true` when the file is saved.
- **Benefit:** Edits the local copy without changing the live website or server.

#### `fl.source.createFile(path, content?)`

- **Purpose:** Creates a new file in the Local Copy and creates missing parent folders.
- **Example:** `await fl.control(() => fl.source.createFile("example.com/css/new.css", "body { color: navy; }"));`
- **Result:** `true` when the file is created.
- **Benefit:** Adds source or assets to the local website copy.

#### `fl.source.createDirectory(path)`

- **Purpose:** Creates a new folder in the Local Copy.
- **Example:** `await fl.control(() => fl.source.createDirectory("example.com/assets/local"));`
- **Result:** `true` when the folder is created.
- **Benefit:** Helps organize added files within the local copy.

### Spoofing and Extension storage

#### `fl.spoofing.setUserAgent(userAgent, tabId?)`

- **Purpose:** Sets a tab's User-Agent, or uses `null` to restore WebKit's default.
- **Example:** `await fl.control(() => fl.spoofing.setUserAgent("My Agent/1.0"));`
- **Result:** `true`; reload the page for the next navigation to use the new value.
- **Benefit:** Helps test or fix website compatibility based on the User-Agent.

#### `fl.storage.get(key)`

- **Purpose:** Reads a value previously saved by this Extension.
- **Example:** `const theme = await fl.control(() => fl.storage.get("theme"));`
- **Result:** The stored value, or `null` if the key is missing.
- **Benefit:** Restores Extension settings between sessions.

#### `fl.storage.set(key, value)`

- **Purpose:** Saves a JSON-serializable value under this Extension's ID.
- **Example:** `await fl.control(() => fl.storage.set("theme", "dark"));`
- **Result:** `true` when saved.
- **Benefit:** Persists Extension data separately from website localStorage.

#### `fl.storage.remove(key)`

- **Purpose:** Deletes one key from this Extension's storage.
- **Example:** `await fl.control(() => fl.storage.remove("theme"));`
- **Result:** `true` when the operation completes.
- **Benefit:** Removes one setting while preserving other saved values.

#### `fl.storage.clear()`

- **Purpose:** Deletes all stored data for this Extension.
- **Example:** `await fl.control(() => fl.storage.clear());`
- **Result:** `true` when cleared.
- **Benefit:** Resets the Extension's saved settings.

### Network and Downloads

#### `fl.network.fetch(url, options?)`

- **Purpose:** Sends an HTTP/HTTPS request through Browser Core.
- **Example:** `const res = await fl.control(() => fl.network.fetch("https://example.com/api"));`
- **Result:** An object containing the URL, status, `ok`, headers, and body.
- **Benefit:** Lets an Extension request web APIs through the Browser Bridge.

#### `fl.download.save(url, suggestedName?)`

- **Purpose:** Downloads an HTTP/HTTPS resource after the user selects a save location.
- **Example:** `const file = await fl.control(() => fl.download.save("https://example.com/report.pdf", "report.pdf"));`
- **Result:** An object `{ url, bytes }` describing the saved file.
- **Benefit:** Gives the user control over where the downloaded file is saved.

### Events

#### `fl.events.on(name, callback)`

- **Purpose:** Subscribes to a Browser event such as `tabs.created`, `page.loaded`, `page.userInteraction`, or `addressBar.changed`.
- **Example:** `const stop = await fl.control(() => fl.events.on("page.loaded", event => console.log(event.url)));`
- **Result:** An async function that removes the subscription.
- **Benefit:** Lets the Extension respond to Browser activity without polling.

#### Unsubscribe function returned by `fl.events.on()`

- **Purpose:** Stops receiving an event subscription.
- **Example:** `await fl.control(() => stop());`
- **Result:** Removes the callback; Browser subscription ends when the final callback for that event is removed.
- **Benefit:** Stops background event handling when it is no longer needed.
