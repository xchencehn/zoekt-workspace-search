# Changelog

## 0.4.17

- Reduce the search input clear button icon to 7px.

## 0.4.16

- Restyle the search input clear button as a 9px thin icon matching VS Code icon color.

## 0.4.15

- Set final search icon style to 9px, 65deg, up 1px, medium stroke.

## 0.4.14

- Test search icon at 9px with a 10deg handle angle.

## 0.4.13

- Keep existing results visible while a new search is running.
- Reserve vertical scrollbar space to avoid search bar width flicker.

## 0.4.12

- Delay auto-index watcher registration after extension activation.
- Scope the file watcher to the current workspace folder.
- Do not render a result-area empty box for the initial Ready state.

## 0.4.11

- Set the search icon to the selected 8px, 65deg CSS magnifier.

## 0.4.10

- Replace the search button character with a CSS-drawn line magnifier.

## 0.4.9

- Persist only the search box text, not search results.

## 0.4.8

- Remove persistence of the last search results when the view is recreated.

## 0.4.7

- Remove remaining leading indentation from match rows.
- Let line numbers occupy only their natural width.

## 0.4.6

- Remove file header arrows and left indentation.
- Align match rows to the file card edge.
- Keep line number and preview text at the same font size.

## 0.4.5

- Reduce left indentation in grouped search results.
- Move line previews closer to the file card edge while keeping line numbers visible.

## 0.4.4

- Preserve the last search results when the Zoekt view is hidden and shown again.
- Make action buttons larger while keeping the search field shorter.
- Reduce result font size for denser VS Code Search-like output.

## 0.4.3

- Render search results in a VS Code Search-like grouped file layout.
- Show file headers with per-file match counts and indented line matches.

## 0.4.2

- Restore the polished inline search UI.
- Improve result rows with separated file paths, line badges, and code previews.

## 0.4.1

- Remove all Zoekt Web UI integration.
- Keep the extension fully local-index based.

## 0.4.0

- Store default indexes in the extension global storage instead of the workspace.
- Reuse each workspace index by hashing the workspace path.
- Add automatic debounced indexing after file create, change, and delete events.

## 0.3.0

- Bundle Linux x64 Zoekt runtime binaries for self-contained search and indexing.
- Add `zoektSearch.useBundledBinaries`.
- Keep user-configured binary paths as the highest priority.

## 0.2.0

- Rename the extension to `Zoekt Workspace Search`.
- Remove repository-specific assumptions.
- Resolve Zoekt binaries from settings, workspace `.tools/bin`, or `PATH`.
- Build indexes with `zoekt-git-index` for Git workspaces and `zoekt-index` otherwise.
- Keep search input inline in the Zoekt view.

## 0.1.0

- Initial local Zoekt search view.
