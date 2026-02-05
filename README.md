# 📖 Web Reader

A lightweight, client-side web application that turns GitHub-hosted markdown into a beautiful reading experience. No server required.

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite)
![License](https://img.shields.io/badge/License-ISC-green)

---

## What is this?

**Web Reader** fetches markdown books from GitHub repositories and presents them in a clean, distraction-free reading interface. Perfect for:

- 📚 Reading long-form markdown documents
- 📝 Reviewing draft manuscripts stored in GitHub
- 📖 Consuming documentation with proper typography
- 🔒 Accessing private repository content with your GitHub token

Simply paste a GitHub folder URL containing a `READING_ORDER.md` manifest, and start reading.

---

## Features

| Feature | Description |
|---------|-------------|
| 📑 **Table of Contents** | Sidebar navigation with jump-to-chapter |
| 🌓 **Dark/Light Mode** | Toggle with system preference detection |
| 💾 **Progress Tracking** | Resumes where you left off |
| ⌨️ **Keyboard Navigation** | Arrow keys for prev/next chapter |
| 🔗 **Shareable URLs** | Deep-link to specific chapters |
| 🔒 **Private Repos** | Supports GitHub PAT authentication |
| 📱 **Responsive** | Works on desktop and mobile |
| ⚡ **Fast** | Lazy-loads chapters with in-memory caching |

---

## Installation

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- npm (comes with Node.js)

### Setup

```bash
# Clone the repository
git clone https://github.com/totlsota/b00k_r3ad3r.git
cd b00k_r3ad3r

# Install dependencies
npm install
```

---

## Usage

### Development Server

```bash
npm run dev
```

Opens the app at `http://localhost:5173` with hot reload.

### Production Build

```bash
npm run build
```

Creates optimized static files in the `/dist` directory.

### Preview Production Build

```bash
npm run preview
```

Serves the built app locally to test before deployment.

---

## How to Use the App

### 1. Prepare Your Book Repository

Your GitHub repository needs a `READING_ORDER.md` file in the book's folder. This file defines the table of contents using a markdown table:

```markdown
| Read # | Outline # | Filename | Status | Notes |
|--------|-----------|----------|--------|-------|
| 1 | Prologue | `prologue.md` | Final | Introduction |
| 2 | Chapter 1 | `chapter_01.md` | Draft | The beginning |
| 3 | Chapter 2 | `chapter_02.md` | Draft | Rising action |
```

**Required columns:**
- `Filename` — Must contain backtick-wrapped `.md` filenames (e.g., `` `chapter_01.md` ``)

**Optional columns:**
- `Outline #` — Used as the display title in the TOC
- Any other columns are ignored

### 2. Open Web Reader

Navigate to the app in your browser and paste your GitHub folder URL:

```
https://github.com/owner/repo/tree/branch/path/to/book/
```

### 3. Start Reading

- Use the **TOC sidebar** to jump between chapters
- Use **← Previous** / **Next →** buttons or **arrow keys**
- Toggle **dark/light mode** with the sun/moon icon
- Your progress is saved automatically

### URL Parameters

Share direct links to specific chapters:

```
https://your-app.com/?repo=https://github.com/owner/repo/tree/main/book&chapter=3
```

| Parameter | Description |
|-----------|-------------|
| `repo` | GitHub folder URL |
| `chapter` | Chapter number (1-indexed) |

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `←` | Previous chapter |
| `→` | Next chapter |

---

## Using GitHub Personal Access Token (PAT)

A GitHub PAT is required to access **private repositories**. For public repos, no token is needed.

### Creating a GitHub Personal Access Token

1. **Go to GitHub Settings**
   - Click your profile picture → **Settings**
   - Or visit: https://github.com/settings/tokens

2. **Navigate to Developer Settings**
   - Scroll down and click **Developer settings** (left sidebar)
   - Click **Personal access tokens** → **Tokens (classic)**

3. **Generate New Token**
   - Click **Generate new token** → **Generate new token (classic)**
   - You may need to confirm your password

4. **Configure the Token**
   - **Note:** Give it a descriptive name (e.g., "Web Reader")
   - **Expiration:** Choose an expiration period
   - **Scopes:** Check the `repo` box (required for private repo access)

   ```
   ☑ repo    Full control of private repositories
     ☑ repo:status
     ☑ repo_deployment
     ☑ public_repo
     ☑ repo:invite
     ☑ security_events
   ```

5. **Generate and Copy**
   - Click **Generate token**
   - **Copy the token immediately** — you won't see it again!

### Using Your Token in Web Reader

1. On the Web Reader landing page, you'll see an optional **GitHub Token** field
2. Paste your token there
3. The token is stored **only in your browser's localStorage** (never sent to any server)
4. It persists across sessions until you clear it

> ⚠️ **Security Note:** Your token is stored locally in your browser only. Web Reader is entirely client-side and never transmits your token to any external server.

---

## Deployment

Web Reader builds to static files — deploy anywhere that serves HTML:

### GitHub Pages

```bash
npm run build
# Deploy the /dist folder to GitHub Pages
```

### Netlify / Vercel

Connect your repository and set:
- **Build command:** `npm run build`
- **Publish directory:** `dist`

### Any Static Host

Upload the contents of `/dist` to your web server.

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **TypeScript** | Type-safe JavaScript |
| **Vite** | Build tool & dev server |
| **Marked.js** | Markdown to HTML conversion |
| **Vanilla CSS** | No framework, just CSS custom properties |

**No runtime frameworks** — Pure vanilla JavaScript for minimal bundle size and maximum performance.

---

## Project Structure

```
b00k_r3ad3r/
├── index.html          # Single-page app entry
├── package.json        # Dependencies & scripts
├── tsconfig.json       # TypeScript configuration
├── vite.config.ts      # Vite build configuration
├── src/
│   ├── main.ts         # App initialization & URL handling
│   ├── github.ts       # GitHub API integration
│   ├── parser.ts       # READING_ORDER.md parser
│   ├── reader.ts       # Reader UI & navigation
│   ├── theme.ts        # Dark/light mode toggle
│   └── style.css       # All styling
└── dist/               # Production build output
```

---

## Browser Support

Works in all modern browsers with ES2020 support:
- Chrome / Edge 80+
- Firefox 74+
- Safari 14+

---

## License

ISC License — see [package.json](./package.json) for details.
