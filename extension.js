"use strict";

const cp = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vscode = require("vscode");

class SearchResult {
  constructor(fileName, lineNumber, preview) {
    this.fileName = fileName;
    this.lineNumber = lineNumber;
    this.preview = preview;
  }
}

class ZoektSearchView {
  constructor(context) {
    this.context = context;
    this.view = undefined;
    this.query = context.workspaceState.get("zoektSearch.lastQuery") || "";
    this.results = [];
    this.status = "Ready. Build an index, then search.";
  }

  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [],
    };
    webviewView.webview.html = this.html(webviewView.webview);
    webviewView.webview.onDidReceiveMessage((message) => this.onMessage(message));
    this.postState();
  }

  focusSearch() {
    vscode.commands.executeCommand("zoektSearch.results.focus");
    this.post({ type: "focus" });
  }

  async onMessage(message) {
    if (!message || typeof message.type !== "string") {
      return;
    }

    if (message.type === "search") {
      await this.search(String(message.query || ""));
      return;
    }

    if (message.type === "queryChanged") {
      this.query = String(message.query || "");
      this.context.workspaceState.update("zoektSearch.lastQuery", this.query);
      return;
    }

    if (message.type === "open") {
      await openResult(message.result);
      return;
    }

    if (message.type === "refreshIndex") {
      refreshIndex();
      return;
    }

  }

  async search(rawQuery) {
    const query = rawQuery.trim();
    if (!query) {
      this.query = "";
      this.context.workspaceState.update("zoektSearch.lastQuery", this.query);
      this.results = [];
      this.status = "Ready";
      this.postState();
      return;
    }

    this.query = query;
    this.context.workspaceState.update("zoektSearch.lastQuery", this.query);
    this.status = `Searching "${query}"...`;
    this.postState();

    try {
      this.results = await runZoekt(query);
      this.status = this.results.length === 0 ? `No results for "${query}".` : `${this.results.length} matches`;
      this.postState();
    } catch (error) {
      this.results = [];
      this.status = `Search failed: ${error.message}`;
      this.postState();
      vscode.window.showErrorMessage(`Zoekt search failed: ${error.message}`);
    }
  }

  postState() {
    this.post({
      type: "state",
      query: this.query,
      status: this.status,
      results: this.results,
    });
  }

  post(message) {
    if (this.view) {
      this.view.webview.postMessage(message);
    }
  }

  html(webview) {
    const nonce = getNonce();
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <style>
    :root {
      color-scheme: light dark;
    }

    body {
      margin: 0;
      padding: 8px 10px 12px;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      overflow-y: scroll;
      scrollbar-gutter: stable;
    }

    .surface {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .search-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 36px 36px;
      align-items: stretch;
      width: 100%;
      border: 1px solid var(--vscode-input-border, transparent);
      border-radius: 4px;
      background: var(--vscode-input-background);
      box-sizing: border-box;
      overflow: hidden;
    }

    .search-row:focus-within {
      border-color: var(--vscode-focusBorder);
      box-shadow: 0 0 0 1px var(--vscode-focusBorder);
    }

    #query {
      min-width: 0;
      height: 28px;
      padding: 0 8px;
      border: 0;
      outline: 0;
      color: var(--vscode-input-foreground);
      background: transparent;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
    }

    #query::placeholder {
      color: var(--vscode-input-placeholderForeground);
    }

    #query::-webkit-search-cancel-button {
      -webkit-appearance: none;
      width: 9px;
      height: 9px;
      margin-left: 6px;
      cursor: pointer;
      opacity: 0.9;
      background:
        linear-gradient(45deg, transparent calc(50% - 0.55px), var(--vscode-icon-foreground) calc(50% - 0.55px), var(--vscode-icon-foreground) calc(50% + 0.55px), transparent calc(50% + 0.55px)),
        linear-gradient(-45deg, transparent calc(50% - 0.55px), var(--vscode-icon-foreground) calc(50% - 0.55px), var(--vscode-icon-foreground) calc(50% + 0.55px), transparent calc(50% + 0.55px));
    }

    .icon-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 28px;
      padding: 0;
      border: 0;
      border-left: 1px solid var(--vscode-input-border, transparent);
      color: var(--vscode-icon-foreground);
      background: transparent;
      cursor: pointer;
      font-size: 16px;
      line-height: 28px;
      user-select: none;
    }

    .search-glyph {
      position: relative;
      display: block;
      width: 9px;
      height: 9px;
      box-sizing: border-box;
      border: 1.6px solid currentColor;
      border-radius: 50%;
      transform: translateY(-1px);
    }

    .search-glyph::after {
      content: "";
      position: absolute;
      width: 5px;
      height: 1.6px;
      right: -3.6px;
      bottom: -1.2px;
      border-radius: 999px;
      background: currentColor;
      transform: rotate(65deg);
      transform-origin: left center;
    }

    .icon-button:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }

    .icon-button:active {
      background: var(--vscode-toolbar-activeBackground);
    }

    #status {
      display: flex;
      align-items: center;
      min-height: 18px;
      margin: 0;
      color: var(--vscode-descriptionForeground);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 11px;
    }

    #results {
      display: flex;
      flex-direction: column;
      gap: 0;
    }

    .file-group {
      display: flex;
      flex-direction: column;
      width: 100%;
      margin-bottom: 2px;
    }

    .file-header {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 4px;
      min-height: 24px;
      padding: 1px 4px 1px 0;
      color: var(--vscode-foreground);
      border-radius: 3px;
      box-sizing: border-box;
      font-size: 12px;
    }

    .file-header:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .file-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
    }

    .file-count {
      color: var(--vscode-descriptionForeground);
      font-size: 10px;
    }

    .match-row {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 4px;
      min-height: 20px;
      width: 100%;
      padding: 1px 0;
      border: 0;
      border-radius: 3px;
      color: var(--vscode-foreground);
      background: transparent;
      text-align: left;
      cursor: pointer;
      font-family: var(--vscode-font-family);
      box-sizing: border-box;
    }

    .match-row:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .match-row:focus {
      outline: 1px solid var(--vscode-focusBorder);
      outline-offset: -1px;
      background: var(--vscode-list-focusBackground);
    }

    .line-number {
      min-width: 0;
      color: var(--vscode-editorLineNumber-foreground);
      text-align: left;
      font-variant-numeric: tabular-nums;
      font-family: var(--vscode-editor-font-family);
      font-size: 11px;
      opacity: 0.9;
    }

    .preview {
      min-width: 0;
      color: var(--vscode-editor-foreground);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--vscode-editor-font-family);
      font-size: 11px;
    }

    .empty {
      margin-top: 2px;
      padding: 10px 8px;
      border: 1px dashed var(--vscode-widget-border, transparent);
      border-radius: 4px;
      color: var(--vscode-descriptionForeground);
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="surface">
    <div class="search-row">
      <input id="query" type="search" spellcheck="false" placeholder="Zoekt query">
      <button id="search" class="icon-button" title="Search" aria-label="Search"><span class="search-glyph" aria-hidden="true"></span></button>
      <button id="refresh" class="icon-button" title="Refresh index" aria-label="Refresh index">↻</button>
    </div>
    <div id="status">Ready</div>
    <div id="results"></div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const query = document.getElementById("query");
    const search = document.getElementById("search");
    const refresh = document.getElementById("refresh");
    const status = document.getElementById("status");
    const results = document.getElementById("results");

    search.addEventListener("click", runSearch);
    refresh.addEventListener("click", () => vscode.postMessage({ type: "refreshIndex" }));
    query.addEventListener("input", () => {
      vscode.postMessage({ type: "queryChanged", query: query.value });
    });
    query.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        runSearch();
      }
    });

    window.addEventListener("message", (event) => {
      const message = event.data;
      if (!message || !message.type) {
        return;
      }
      if (message.type === "focus") {
        query.focus();
        query.select();
        return;
      }
      if (message.type === "state") {
        render(message);
      }
    });

    function runSearch() {
      vscode.postMessage({ type: "search", query: query.value });
    }

    function render(state) {
      query.value = state.query !== undefined ? state.query : query.value;
      status.textContent = state.status || "";
      results.innerHTML = "";
      const items = state.results || [];
      if (items.length === 0 && shouldShowEmptyState(state.status)) {
        const empty = document.createElement("div");
        empty.className = "empty";
        empty.textContent = state.status;
        results.appendChild(empty);
        return;
      }

      for (const group of groupByFile(items)) {
        const fileGroup = document.createElement("div");
        fileGroup.className = "file-group";

        const header = document.createElement("div");
        header.className = "file-header";
        header.title = group.fileName;

        const fileName = document.createElement("div");
        fileName.className = "file-name";
        fileName.textContent = group.fileName;

        const count = document.createElement("div");
        count.className = "file-count";
        count.textContent = group.items.length === 1 ? "1 result" : group.items.length + " results";

        header.appendChild(fileName);
        header.appendChild(count);
        fileGroup.appendChild(header);

        for (const item of group.items) {
          const button = document.createElement("button");
          button.className = "match-row";
          button.type = "button";
          button.title = item.fileName + ":" + item.lineNumber + "\\n" + item.preview;
          button.addEventListener("click", () => vscode.postMessage({ type: "open", result: item }));

          const lineNumber = document.createElement("div");
          lineNumber.className = "line-number";
          lineNumber.textContent = item.lineNumber;

          const preview = document.createElement("div");
          preview.className = "preview";
          preview.textContent = item.preview || "";

          button.appendChild(lineNumber);
          button.appendChild(preview);
          fileGroup.appendChild(button);
        }

        results.appendChild(fileGroup);
      }
    }

    function groupByFile(items) {
      const groups = [];
      const byFile = new Map();
      for (const item of items) {
        let group = byFile.get(item.fileName);
        if (!group) {
          group = { fileName: item.fileName, items: [] };
          byFile.set(item.fileName, group);
          groups.push(group);
        }
        group.items.push(item);
      }
      return groups;
    }

    function shouldShowEmptyState(text) {
      return Boolean(text)
        && !text.startsWith("Ready")
        && !text.startsWith("Searching");
    }
  </script>
</body>
</html>`;
  }
}

let extensionContext;
let autoIndexWatcher;
let autoIndexTimer;
let autoIndexRunning = false;
let autoIndexPending = false;

function activate(context) {
  extensionContext = context;
  const provider = new ZoektSearchView(context);
  const autoIndexStartupTimer = setTimeout(() => setupAutoIndexing(context), 2000);

  context.subscriptions.push(
    { dispose: () => clearTimeout(autoIndexStartupTimer) },
    vscode.window.registerWebviewViewProvider("zoektSearch.results", provider),
    vscode.commands.registerCommand("zoektSearch.search", () => provider.focusSearch()),
    vscode.commands.registerCommand("zoektSearch.refreshIndex", refreshIndex),
    vscode.commands.registerCommand("zoektSearch.openResult", openResult)
  );
}

function workspaceRoot() {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    throw new Error("Open a workspace folder before using Zoekt Search.");
  }
  return folders[0].uri.fsPath;
}

function configuredPath(key) {
  const root = workspaceRoot();
  const value = vscode.workspace.getConfiguration("zoektSearch").get(key);
  if (!value || typeof value !== "string") {
    throw new Error(`Missing zoektSearch.${key} setting.`);
  }
  const expanded = expandWorkspacePath(value, root);
  return path.isAbsolute(expanded) ? expanded : path.join(root, expanded);
}

function configuredIndexDir() {
  const root = workspaceRoot();
  const value = vscode.workspace.getConfiguration("zoektSearch").get("indexDir");
  if (typeof value === "string" && value.trim()) {
    const expanded = expandWorkspacePath(value.trim(), root);
    return path.isAbsolute(expanded) ? expanded : path.join(root, expanded);
  }

  if (!extensionContext) {
    throw new Error("Zoekt extension context is not ready.");
  }

  const hash = crypto.createHash("sha256").update(root).digest("hex").slice(0, 16);
  const base = path.basename(root).replace(/[^a-zA-Z0-9._-]/g, "_") || "workspace";
  return path.join(extensionContext.globalStorageUri.fsPath, "indexes", `${base}-${hash}`);
}

function configuredCommand(key, fallbackName) {
  const root = workspaceRoot();
  const configured = vscode.workspace.getConfiguration("zoektSearch").get(key);
  const value = typeof configured === "string" ? configured.trim() : "";

  if (value) {
    const expanded = expandWorkspacePath(value, root);
    if (path.isAbsolute(expanded) || expanded.includes("/") || expanded.includes("\\")) {
      return path.isAbsolute(expanded) ? expanded : path.join(root, expanded);
    }
    return expanded;
  }

  const bundledTool = bundledCommand(fallbackName);
  if (bundledTool) {
    return bundledTool;
  }

  const localTool = path.join(root, ".tools", "bin", fallbackName);
  if (fs.existsSync(localTool)) {
    return localTool;
  }

  return fallbackName;
}

function bundledCommand(commandName) {
  const useBundled = vscode.workspace.getConfiguration("zoektSearch").get("useBundledBinaries");
  if (!useBundled || !extensionContext) {
    return undefined;
  }

  const platformDir = bundledPlatformDir();
  if (!platformDir) {
    return undefined;
  }

  const executable = process.platform === "win32" ? `${commandName}.exe` : commandName;
  const candidate = path.join(extensionContext.extensionPath, "bin", platformDir, executable);
  return fs.existsSync(candidate) ? candidate : undefined;
}

function bundledPlatformDir() {
  const platform = process.platform;
  const arch = process.arch;
  if (platform === "linux" && arch === "x64") {
    return "linux-x64";
  }
  if (platform === "linux" && arch === "arm64") {
    return "linux-arm64";
  }
  if (platform === "darwin" && arch === "x64") {
    return "darwin-x64";
  }
  if (platform === "darwin" && arch === "arm64") {
    return "darwin-arm64";
  }
  if (platform === "win32" && arch === "x64") {
    return "win32-x64";
  }
  if (platform === "win32" && arch === "arm64") {
    return "win32-arm64";
  }
  return undefined;
}

function expandWorkspacePath(value, root) {
  return value
    .replace(/\$\{workspaceFolder\}/g, root)
    .replace(/\$\{workspaceRoot\}/g, root);
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function isGitWorkspace(root) {
  return fs.existsSync(path.join(root, ".git"));
}

function commandExists(command, cwd) {
  return new Promise((resolve) => {
    if (path.isAbsolute(command) || command.includes("/") || command.includes("\\")) {
      resolve(fs.existsSync(command));
      return;
    }

    const lookup = process.platform === "win32"
      ? `where "${command.replace(/"/g, '\\"')}"`
      : `command -v ${shellQuote(command)}`;
    cp.exec(
      lookup,
      {
        cwd,
        env: cleanProxyEnv(),
        timeout: 5000,
      },
      (error) => resolve(!error)
    );
  });
}

function cleanProxyEnv() {
  return {
    ...process.env,
    NO_PROXY: "*",
    no_proxy: "*",
  };
}

function runZoekt(query) {
  const root = workspaceRoot();
  const zoekt = configuredCommand("zoektBinary", "zoekt");
  const indexDir = configuredIndexDir();
  const maxResults = vscode.workspace.getConfiguration("zoektSearch").get("maxResults") || 200;

  return new Promise((resolve, reject) => {
    cp.execFile(
      zoekt,
      ["-index_dir", indexDir, "-jsonl", query],
      {
        cwd: root,
        maxBuffer: 64 * 1024 * 1024,
        env: cleanProxyEnv(),
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || `${error.message}. Install Zoekt, enable bundled binaries, or set zoektSearch.zoektBinary.`));
          return;
        }
        resolve(parseJsonl(stdout, maxResults));
      }
    );
  });
}

function parseJsonl(stdout, maxResults) {
  const results = [];
  const lines = stdout.split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    if (results.length >= maxResults) {
      break;
    }
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }
    const matches = Array.isArray(record.LineMatches) ? record.LineMatches : [];
    for (const match of matches) {
      if (results.length >= maxResults) {
        break;
      }
      results.push(
        new SearchResult(
          record.FileName,
          match.LineNumber,
          decodeLine(match.Line).trim()
        )
      );
    }
  }
  return results;
}

function decodeLine(encoded) {
  if (!encoded) {
    return "";
  }
  try {
    return Buffer.from(encoded, "base64").toString("utf8").replace(/\r?\n$/, "");
  } catch {
    return "";
  }
}

async function openResult(result) {
  try {
    const root = workspaceRoot();
    const uri = vscode.Uri.file(path.join(root, result.fileName));
    const document = await vscode.workspace.openTextDocument(uri);
    const editor = await vscode.window.showTextDocument(document, { preview: true });
    const line = Math.max(0, Number(result.lineNumber) - 1);
    const range = document.lineAt(line).range;
    editor.selection = new vscode.Selection(range.start, range.start);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
  } catch (error) {
    vscode.window.showErrorMessage(`Could not open Zoekt result: ${error.message}`);
  }
}

async function refreshIndex() {
  await indexWorkspace({ interactive: true, reason: "manual" });
}

async function indexWorkspace({ interactive, reason }) {
  let root;
  try {
    root = workspaceRoot();
  } catch (error) {
    vscode.window.showErrorMessage(error.message);
    return;
  }

  const indexDir = configuredIndexDir();
  const useGitIndexer = isGitWorkspace(root);
  const command = useGitIndexer
    ? configuredCommand("zoektGitIndexBinary", "zoekt-git-index")
    : configuredCommand("zoektIndexBinary", "zoekt-index");

  const exists = await commandExists(command, root);
  if (!exists) {
    vscode.window.showErrorMessage(
      `Cannot run ${command}. Install Zoekt, enable bundled binaries, or configure zoektSearch.${useGitIndexer ? "zoektGitIndexBinary" : "zoektIndexBinary"}.`
    );
    return;
  }

  fs.mkdirSync(indexDir, { recursive: true });

  if (interactive) {
    const terminal = vscode.window.createTerminal({
      name: "Zoekt Index",
      cwd: root,
    });
    terminal.show();
    terminal.sendText(`${shellQuote(command)} -index ${shellQuote(indexDir)} ${shellQuote(root)}`);
    return;
  }

  if (autoIndexRunning) {
    autoIndexPending = true;
    return;
  }

  autoIndexRunning = true;
  await new Promise((resolve) => {
    cp.execFile(
      command,
      ["-index", indexDir, root],
      {
        cwd: root,
        env: cleanProxyEnv(),
        maxBuffer: 32 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        autoIndexRunning = false;
        if (error) {
          console.error(`Zoekt auto-index failed after ${reason}:`, stderr || error.message);
        }
        resolve({ stdout, stderr });
      }
    );
  });

  if (autoIndexPending) {
    autoIndexPending = false;
    scheduleAutoIndex("pending changes");
  }
}

function getNonce() {
  let text = "";
  const possible = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i += 1) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

function setupAutoIndexing(context) {
  if (!vscode.workspace.workspaceFolders || vscode.workspace.workspaceFolders.length === 0) {
    return;
  }

  const config = vscode.workspace.getConfiguration("zoektSearch");
  if (!config.get("autoIndex")) {
    return;
  }

  const rootFolder = vscode.workspace.workspaceFolders[0];
  const pattern = new vscode.RelativePattern(rootFolder, "**/*");
  autoIndexWatcher = vscode.workspace.createFileSystemWatcher(pattern, false, false, false);
  context.subscriptions.push(
    autoIndexWatcher,
    autoIndexWatcher.onDidCreate((uri) => onWorkspaceFileChanged(uri, "create")),
    autoIndexWatcher.onDidChange((uri) => onWorkspaceFileChanged(uri, "change")),
    autoIndexWatcher.onDidDelete((uri) => onWorkspaceFileChanged(uri, "delete")),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("zoektSearch.autoIndex")) {
        vscode.window.showInformationMessage("Reload the window for Zoekt auto-index setting changes to take effect.");
      }
    })
  );
}

function onWorkspaceFileChanged(uri, reason) {
  if (shouldIgnoreFileEvent(uri)) {
    return;
  }
  scheduleAutoIndex(reason);
}

function shouldIgnoreFileEvent(uri) {
  let root;
  try {
    root = workspaceRoot();
  } catch {
    return true;
  }

  const filePath = uri.fsPath;
  const relative = path.relative(root, filePath);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    return true;
  }

  const parts = relative.split(path.sep);
  if (parts.includes(".git") || parts.includes("node_modules") || parts.includes(".zoekt-index")) {
    return true;
  }

  const indexDir = configuredIndexDir();
  const indexRelative = path.relative(indexDir, filePath);
  return Boolean(indexRelative && !indexRelative.startsWith("..") && !path.isAbsolute(indexRelative));
}

function scheduleAutoIndex(reason) {
  const debounceMs = Math.max(
    1000,
    Number(vscode.workspace.getConfiguration("zoektSearch").get("autoIndexDebounceMs")) || 10000
  );

  if (autoIndexTimer) {
    clearTimeout(autoIndexTimer);
  }

  autoIndexTimer = setTimeout(() => {
    autoIndexTimer = undefined;
    indexWorkspace({ interactive: false, reason });
  }, debounceMs);
}

function deactivate() {
  if (autoIndexTimer) {
    clearTimeout(autoIndexTimer);
  }
}

module.exports = {
  activate,
  deactivate,
};
