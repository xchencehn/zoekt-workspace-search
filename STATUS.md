# Project Status

Last updated: 2026-06-02

## Current State

`Zoekt Workspace Search` is a functional VS Code extension for local indexed workspace search.

The current source package version is `0.4.12`.

Implemented:

- VS Code Activity Bar view named `Zoekt`.
- Inline search input and refresh-index button.
- Local search through `zoekt -jsonl`.
- Grouped result display by file.
- Click-to-open search results.
- Manual indexing command.
- Automatic debounced indexing after workspace file changes.
- Default index storage in VS Code extension global storage.
- Per-workspace index reuse based on workspace path hashing.
- Linux x64 bundled runtime:
  - `zoekt`
  - `zoekt-git-index`
  - `zoekt-index`
- No Sourcegraph server dependency.
- No `zoekt-webserver` dependency.
- No local HTTP service dependency.

## Packaging Status

The extension can be packaged with:

```bash
npm install
npm run check
npm run package
```

The generated `.vsix` package is suitable for internal Release distribution. Linux x64 users can install the VSIX directly without installing Go or Zoekt separately.

## Known Limitations

- Bundled binaries are Linux x64 only.
- macOS, Windows, and Linux arm64 users must install Zoekt separately or receive platform-specific bundled binaries.
- The repository includes native binaries, so the git checkout is relatively large.
- Public Marketplace publishing should use real `publisher` and `repository` metadata instead of placeholders.
- Automatic indexing is debounce-based and reruns Zoekt indexing. It is not a fine-grained incremental index scheduler implemented inside the extension.
- The file watcher is scoped to the current workspace and delayed after activation, but very large workspaces can still create watcher overhead.
- The extension currently supports the first workspace folder as the primary workspace.
- Query syntax is Zoekt syntax; it is not identical to VS Code's built-in search syntax.
- No test suite is currently included.
- No screenshots or animated GIFs are included in the README yet.
- Binary provenance and checksums should be documented before public release.

## Recommended Internal Release Steps

1. Build a VSIX package.
2. Upload the VSIX to the internal release system.
3. Ask users to install via `Install from VSIX...` or:

```bash
code --install-extension zoekt-workspace-search-<version>.vsix
```

4. Test on large repositories over Remote SSH.
5. Collect feedback on:
   - activation latency
   - automatic indexing behavior
   - result UI
   - index storage size
   - stale result handling

## Recommended Before Public Marketplace Release

- Replace placeholder publisher/repository metadata.
- Add screenshots or GIFs to README.
- Add release checksums.
- Document the exact Zoekt version or commit used for bundled binaries.
- Consider platform-specific VSIX packages.
- Add basic smoke tests for query execution and result parsing.
- Validate behavior on fresh Linux x64 machines.
- Validate behavior on Remote SSH and local VS Code.

## Operational Notes

Default index location:

```text
<VS Code globalStorage>/zoekt-tools.zoekt-workspace-search/indexes/<workspace-name>-<hash>/
```

For VS Code Remote SSH this is typically:

```text
~/.vscode-server/data/User/globalStorage/zoekt-tools.zoekt-workspace-search/indexes/
```

Search reads existing index files. Indexing only happens when:

- the refresh command/button is used, or
- automatic indexing is enabled and file changes are observed after debounce.

