# Web Reader — Spec

## What It Is

A lightweight, client-side web app that fetches markdown files from a GitHub repository subfolder and renders them as a readable book. No server required.

## How It Works

### Input

User provides a GitHub URL pointing to a folder, e.g.:
```
https://github.com/totlsota/ph0n0n_b00k/tree/main/drafts/draft2/
```

The app parses this into: `owner`, `repo`, `branch`, `path`.

### Discovery

1. Fetch `READING_ORDER.md` from the target folder via `raw.githubusercontent.com`
2. Parse the markdown table to extract the reading sequence (filename + chapter title)
3. Build a table of contents from the parsed data

### Content Loading

- Fetch each chapter's `.md` file on demand (lazy — only when the reader navigates to it)
- **Public repos**: Use `https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}/{filename}` (no API key needed, CORS supported)
- **Private repos**: Use GitHub Contents API with token: `https://api.github.com/repos/{owner}/{repo}/contents/{path}/{filename}?ref={branch}` with `Authorization: Bearer <token>` and `Accept: application/vnd.github.raw+json` headers
- Cache fetched chapters in memory so re-navigation is instant

### Rendering

- Convert markdown to HTML using `marked` (fast, small, well-maintained)
- Apply book-style typographic CSS
- Render one chapter at a time (chapter-turning mode)

---

## Tech Stack

| Component | Choice | Rationale |
|-----------|--------|-----------|
| Build tool | Vite | Fast, zero-config, modern |
| Language | TypeScript | Type safety, good DX |
| Framework | None (vanilla) | This is a reader, not an app. No component tree needed |
| Markdown | `marked` | 35KB, fast, extensible |
| Styling | Plain CSS with custom properties | Theming via CSS vars, no runtime cost |
| Fonts | Literata (Google Fonts) | Purpose-built for digital reading |
| Hosting | Static files (GitHub Pages, any CDN) | No server, no backend |

---

## Features

### Core (MVP)

1. **URL Input** — Paste a GitHub folder URL, app fetches READING_ORDER.md and builds the book
2. **Table of Contents** — Sidebar or dropdown listing all chapters by reading order
3. **Chapter Rendering** — One chapter at a time, clean typographic layout
4. **Chapter Navigation** — Previous / Next buttons, plus TOC jump
5. **Dark / Light Mode** — Toggle, respects system preference by default, persists choice to localStorage
6. **Reading Progress** — Track current chapter in localStorage so the reader can resume
7. **Responsive** — Works on desktop and mobile. Comfortable reading width (max ~680px prose column)

### Nice to Have (post-MVP)

- Continuous scroll mode (all chapters loaded progressively)
- Font size adjustment
- Keyboard navigation (left/right arrows for prev/next)
- Search across chapters
- Loading progress indicator per chapter
- Print-friendly stylesheet

---

## READING_ORDER.md Format

The app expects a markdown file containing a table with at minimum a `Filename` column. The app uses the table row order as the reading sequence.

Example:
```markdown
| Read # | Outline # | Filename | Status | Notes |
|--------|-----------|----------|--------|-------|
| 1 | Prologue | `prologue_the_lattice.md` | Final-revised | ... |
| 2 | Ch 1 | `chapter_01_the_assessment.md` | Integrated | |
```

**Parsing rules:**
- Find the first markdown table that has a column header matching `Filename` (case-insensitive)
- Extract filenames from backtick-wrapped values in that column
- Use the `Outline #` column (if present) as the display title, falling back to filename
- Ignore rows where the filename is empty or the table is in a "Superseded" or "Archived" section

---

## UI Layout

```
┌─────────────────────────────────────────────────┐
│  [Book Title]              [TOC] [Theme Toggle]  │
├─────────────────────────────────────────────────┤
│                                                  │
│                                                  │
│         Chapter Title                            │
│         ─────────────                            │
│                                                  │
│         Prose content rendered from              │
│         markdown. Comfortable reading            │
│         width, good line height, serif           │
│         or sans-serif font choice.               │
│                                                  │
│         Multiple paragraphs flow                 │
│         naturally...                             │
│                                                  │
│                                                  │
├─────────────────────────────────────────────────┤
│  [← Previous]          3 / 34         [Next →]   │
└─────────────────────────────────────────────────┘
```

### TOC Panel (slide-in or dropdown)

```
┌──────────────────────┐
│  Table of Contents   │
│  ──────────────────  │
│  ● Prologue          │  ← current
│  ○ Ch 1: Assessment  │
│  ○ Ch 2: Home        │
│  ○ Ch 3: Escape      │
│  ...                 │
│  ○ Ch 30: Sound...   │
└──────────────────────┘
```

---

## Theming

Two themes via CSS custom properties:

**Light mode:**
- Background: warm off-white (`#faf8f5`)
- Text: dark warm gray (`#2d2d2d`)
- Accent: muted blue or warm brown

**Dark mode:**
- Background: near-black (`#1a1a1a`)
- Text: soft cream (`#e0dcd5`)
- Accent: muted gold or warm gray

Both modes use:
- **Literata** (Google Fonts) for body text — purpose-built for digital long-form reading
- Sans-serif for UI chrome (system font stack)
- Line height: ~1.7 for body text
- Max prose width: ~38em (~680px)
- Comfortable paragraph spacing

---

## URL Parsing

GitHub URLs follow this pattern:
```
https://github.com/{owner}/{repo}/tree/{branch}/{path}
```

Parsing:
```typescript
// Input: https://github.com/totlsota/ph0n0n_b00k/tree/main/drafts/draft2/
// Result: { owner: "totlsota", repo: "ph0n0n_b00k", branch: "main", path: "drafts/draft2" }
```

Raw content URL construction:
```typescript
`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}/${filename}`
```

---

## Error Handling

- **Invalid URL**: Show clear error message with expected format
- **READING_ORDER.md not found**: Show error, suggest checking the URL
- **Chapter fetch fails**: Show error inline in the chapter area, allow retry
- **Rate limiting**: Unlikely with raw.githubusercontent.com, but show a message if it happens
- **No table found in READING_ORDER.md**: Show error explaining expected format

---

## File Structure

```
web-reader/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts          # Entry point, URL handling, app init
│   ├── github.ts        # URL parsing, raw content fetching
│   ├── parser.ts        # READING_ORDER.md table parsing
│   ├── reader.ts        # Chapter rendering, navigation state
│   ├── theme.ts         # Dark/light mode toggle + persistence
│   └── style.css        # All styling (custom properties for themes)
├── SPEC.md              # This file
└── README.md            # Usage instructions (if needed)
```

---

## Implementation Phases

### Phase 1: Skeleton
- Vite project setup
- HTML shell with layout structure
- CSS with theme variables
- Theme toggle working

### Phase 2: GitHub Integration
- URL input + parsing
- Fetch READING_ORDER.md from raw.githubusercontent.com
- Parse the markdown table

### Phase 3: Chapter Rendering
- Fetch individual chapter files
- Render markdown to HTML via `marked`
- Chapter navigation (prev/next/TOC)

### Phase 4: Polish
- Reading progress persistence
- Loading states
- Error states
- Keyboard navigation
- Mobile responsiveness
- Scroll-to-top on chapter change

---

## Resolved Decisions

1. **Font choice**: **Literata** (Google Fonts) for body text. Designed specifically for long-form digital reading. System sans-serif stack for UI chrome. Loaded via Google Fonts CDN `<link>` tag.

2. **URL as query parameter**: Yes. `?repo=...&chapter=N` format. The repo URL and optional chapter number are stored in the browser URL bar so links are shareable and bookmarkable. The app reads these on load.

3. **Private repo support**: Yes (MVP). The app provides an optional GitHub personal access token (PAT) input. Token is stored in localStorage. When present, requests use the GitHub Contents API (`api.github.com/repos/.../contents/...`) with `Authorization: Bearer <token>` header instead of `raw.githubusercontent.com`. The token input is clearly labeled as stored locally only.

4. **READING_ORDER.md format flexibility**: Support the existing format only. Keep parser simple.

---

*Spec written 2026-02-04*
