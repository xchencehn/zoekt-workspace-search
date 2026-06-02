# Zoekt Workspace Search

Fast local indexed code search for VS Code, powered by [Zoekt](https://github.com/sourcegraph/zoekt).

This extension provides a VS Code Activity Bar search view backed by local Zoekt index files. It does not require Sourcegraph, a browser service, `zoekt-webserver`, or any HTTP server.

## Features

- Inline search box in the VS Code Activity Bar.
- VS Code Search-like grouped results by file.
- Click a match to open the file at the matched line.
- Manual index rebuild from the refresh button or command palette.
- Automatic debounced re-indexing after file create/change/delete events.
- Per-workspace index reuse across VS Code reloads.
- Bundled Linux x64 Zoekt runtime for direct install-and-use.

## Install From Release

Download the `.vsix` package from the internal or GitHub Release page, then install it with one of these methods.

Command line:

```bash
code --install-extension zoekt-workspace-search-<version>.vsix
```

VS Code UI:

1. Open Extensions.
2. Click `...`.
3. Choose `Install from VSIX...`.
4. Select `zoekt-workspace-search-<version>.vsix`.
5. Run `Developer: Reload Window`.

The Linux x64 release package is self-contained and includes:

- `zoekt`
- `zoekt-git-index`
- `zoekt-index`

No Go installation is required for Linux x64 users.

## Quick Start

1. Open a workspace folder in VS Code.
2. Open the `Zoekt` Activity Bar view.
3. Click the refresh button, or run:

```text
Zoekt Search: Build or Refresh Index
```

4. Type a query and press Enter.

Useful queries:

```text
hello
file:\.py$ hello
"SomeClass"
request notify
```

## Commands

- `Zoekt Search: Focus Search`
- `Zoekt Search: Build or Refresh Index`
- `Zoekt Search: Open Result`

## Design

The extension is intentionally local-first:

```text
VS Code Webview UI
  -> extension host
  -> local zoekt CLI
  -> local Zoekt index files
  -> grouped results in VS Code
```

There is no web service in the normal search path. Search executes:

```bash
zoekt -index_dir <index-dir> -jsonl <query>
```

Indexing executes:

```bash
zoekt-git-index -index <index-dir> <workspace>
```

For non-Git folders, the extension falls back to:

```bash
zoekt-index -index <index-dir> <workspace>
```

## Index Storage

By default, indexes are stored in VS Code extension global storage, not inside the source tree.

The path is similar to:

```text
~/.vscode-server/data/User/globalStorage/zoekt-tools.zoekt-workspace-search/indexes/<workspace-name>-<hash>/
```

The hash is derived from the workspace path, so reopening the same folder reuses the existing index.

You can override the index location with:

```json
"zoektSearch.indexDir": "/path/to/index"
```

If `zoektSearch.indexDir` is empty, extension global storage is used.

## Automatic Indexing

Automatic indexing is enabled by default:

```json
"zoektSearch.autoIndex": true
```

The file watcher is registered shortly after activation, so the Zoekt view can appear quickly after window reload. Changes are debounced before indexing:

```json
"zoektSearch.autoIndexDebounceMs": 10000
```

The extension does not run multiple indexers concurrently. If changes arrive during an index run, it schedules one follow-up index pass.

## Settings

- `zoektSearch.zoektBinary`: path or command name for `zoekt`.
- `zoektSearch.zoektGitIndexBinary`: path or command name for `zoekt-git-index`.
- `zoektSearch.zoektIndexBinary`: path or command name for `zoekt-index`.
- `zoektSearch.useBundledBinaries`: use bundled Zoekt binaries when available.
- `zoektSearch.indexDir`: index directory. Empty means extension global storage.
- `zoektSearch.autoIndex`: automatically refresh the index after file changes.
- `zoektSearch.autoIndexDebounceMs`: debounce delay before automatic indexing.
- `zoektSearch.maxResults`: maximum line matches shown in the result view.

Binary lookup order:

1. Explicit setting value.
2. Bundled binary for the current platform.
3. Workspace `.tools/bin/<command>`.
4. `<command>` from `PATH`.

## Optional External Zoekt

Linux x64 releases include the required Zoekt runtime. Other platforms can still use the extension by installing Zoekt separately:

```bash
go install github.com/sourcegraph/zoekt/cmd/zoekt@latest
go install github.com/sourcegraph/zoekt/cmd/zoekt-git-index@latest
go install github.com/sourcegraph/zoekt/cmd/zoekt-index@latest
```

Then either put those commands on `PATH`, or configure their paths in VS Code settings.

## Build From Source

Install dependencies:

```bash
npm install
```

Validate the extension JavaScript:

```bash
npm run check
```

Build a VSIX package:

```bash
npm run package
```

Install the generated package:

```bash
code --install-extension zoekt-workspace-search-<version>.vsix --force
```

## Internal Release Package

For internal distribution, keep the generated `.vsix` from:

```bash
npm run package
```

Then publish that file to your internal release system. Users can install the VSIX directly without cloning this repository.

For Linux x64, the release package is self-contained. If you want self-contained packages for macOS, Windows, or Linux arm64, add binaries under the matching directory before packaging:

```text
bin/linux-x64/
bin/linux-arm64/
bin/darwin-x64/
bin/darwin-arm64/
bin/win32-x64/
bin/win32-arm64/
```

## Marketplace Publishing

Create a VS Code Marketplace publisher and Personal Access Token, then update `publisher` in `package.json`.

Publish:

```bash
npm run publish -- -p <token>
```

For public Marketplace distribution, prefer platform-specific VSIX packages if you bundle native binaries for multiple platforms. This keeps download size reasonable.

## Notes

- Large workspaces need an initial indexing pass before results are useful.
- Search reads existing local index files and does not rebuild the index.
- Indexing is a separate child process and does not run in the webview UI.
- The extension does not use `zoekt-webserver`.
- The extension does not start a local HTTP server.
- Bundled binaries are currently Linux x64 only.
- Index files can be large. A large monorepo may produce hundreds of MB of index data.
- If search results look stale, run `Zoekt Search: Build or Refresh Index`.
- If reload feels slow, increase `zoektSearch.autoIndexDebounceMs` or disable `zoektSearch.autoIndex`.

## License

MIT
