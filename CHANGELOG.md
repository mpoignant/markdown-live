# Changelog

All notable changes to Markdown Live. Each version has a section titled
`## [x.y.z] - YYYY-MM-DD`; its text becomes the GitHub Release notes when the
`vx.y.z` tag is pushed (see `scripts/release-notes.mjs`), and the release
build fails if the section is missing. Write for users, not for developers.

## [1.0.6] - 2026-12-15

### Fixed
- The version number shown in *About* is now always the version of the app itself.

## [1.0.5] - 2026-12-15

### Added
- Settings window, opened with the gear button in the toolbar or `Cmd+,`: theme, editor font and preview font (with a live sample).
- Your theme and font choices are now remembered between launches.
- A list of the open source components the app includes, under *About* ▸ *Third-party licenses*.

### Changed
- Fonts are now bundled with the app instead of being loaded from Google Fonts. The app looks the same offline and no longer contacts Google.
- The editor font list moved from the toolbar to the settings window.

### Fixed
- Changing the editor font had no effect.

## [1.0.4] - 2026-12-15

### Added
- *File* ▸ *Open Recent* menu.
- The tabs that were open when you quit are reopened at the next launch.
- Folders you allowed for local images are remembered, so the "Allow folder access" prompt does not come back (macOS sandboxed builds).

## [1.0.3] - 2026-12-14

### Added
- When local images cannot be loaded, the preview offers to grant access to their folder (macOS sandboxed builds).

### Fixed
- Images loaded from `https://` addresses are displayed again in the preview.
- Code blocks in the preview now have syntax highlighting colors.
- Text in the preview was unreadable with the dark theme.

## [1.0.2] - 2026-12-14

### Fixed
- Closing a tab with `Cmd+W`, the tab's × button, quitting with `Cmd+Q` or the window's close button now asks whether to save unsaved changes, with clear "Don't save" and "OK" choices.

### Known issues
- Quitting from the Dock closes the app without asking about unsaved changes.

## [1.0.1] - 2026-07-01

### Changed
- The app is now called Markdown Live.

### Fixed
- The preview was blank for files containing code blocks.

## [1.0.0] - 2026-07-01

First release: Markdown editor with split live preview, tabs, light and dark themes, and native file integration (macOS, Windows, Linux).
