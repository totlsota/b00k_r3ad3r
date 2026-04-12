/** Chapter rendering, navigation, and reading state. */

import { marked } from 'marked';
import type { RepoInfo } from './github';
import { fetchFile, fetchFileByPath } from './github';
import type { Chapter } from './parser';

interface ReaderState {
  info: RepoInfo;
  token?: string;
  chapters: Chapter[];
  currentIndex: number;
  cache: Map<string, string>; // filename -> rendered HTML
}

let state: ReaderState | null = null;

// DOM references (set once in init)
let elContent: HTMLElement;
let elTocList: HTMLElement;
let elProgress: HTMLElement;
let elPrev: HTMLButtonElement;
let elNext: HTMLButtonElement;
let elTitle: HTMLElement;

const PROGRESS_KEY = 'web-reader-progress';

function getProgressKey(): string {
  if (!state) return PROGRESS_KEY;
  return `${PROGRESS_KEY}:${state.info.owner}/${state.info.repo}/${state.info.path}`;
}

function saveProgress(): void {
  if (!state) return;
  localStorage.setItem(getProgressKey(), String(state.currentIndex));
}

function loadProgress(): number {
  const saved = localStorage.getItem(getProgressKey());
  if (saved !== null) {
    const n = parseInt(saved, 10);
    if (!isNaN(n)) return n;
  }
  return 0;
}

function updateURL(): void {
  if (!state) return;
  const params = new URLSearchParams(window.location.search);
  // Keep the repo param as-is, just update chapter
  params.set('chapter', String(state.currentIndex + 1));
  const newUrl = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState(null, '', newUrl);
}

function updateNav(): void {
  if (!state) return;
  const { currentIndex, chapters } = state;

  elPrev.disabled = currentIndex <= 0;
  elNext.disabled = currentIndex >= chapters.length - 1;
  elProgress.textContent = `${currentIndex + 1} / ${chapters.length}`;

  // Update TOC active state
  const items = elTocList.querySelectorAll('.toc-item');
  items.forEach((item, i) => {
    item.classList.toggle('active', i === currentIndex);
  });
}

async function renderChapter(index: number): Promise<void> {
  if (!state) return;
  if (index < 0 || index >= state.chapters.length) return;

  state.currentIndex = index;
  updateNav();
  updateURL();
  saveProgress();

  const chapter = state.chapters[index];

  // Check cache
  if (state.cache.has(chapter.filename)) {
    elContent.innerHTML = state.cache.get(chapter.filename)!;
    window.scrollTo({ top: 0 });
    return;
  }

  // Show loading
  elContent.innerHTML = '<div class="chapter-loading">Loading chapter...</div>';

  try {
    let markdown: string;
    if (state.info.type === 'blob') {
      // Single file mode: info.path is the full file path
      markdown = await fetchFileByPath(state.info, state.info.path, state.token);
    } else {
      markdown = await fetchFile(state.info, chapter.filename, state.token);
    }
    const html = await marked.parse(markdown);
    state.cache.set(chapter.filename, html);
    // Ensure we're still on the same chapter (user might have navigated during fetch)
    if (state.currentIndex === index) {
      elContent.innerHTML = html;
      window.scrollTo({ top: 0 });
    }
  } catch (err) {
    if (state.currentIndex === index) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      elContent.innerHTML = `
        <div class="chapter-error">
          <p>Failed to load chapter: ${escapeHtml(msg)}</p>
          <button onclick="window.__retryChapter()">Retry</button>
        </div>
      `;
    }
  }
}

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function buildTOC(): void {
  if (!state) return;
  elTocList.innerHTML = '';

  state.chapters.forEach((chapter, i) => {
    const li = document.createElement('li');
    li.className = 'toc-item';

    const a = document.createElement('a');
    a.href = '#';
    a.textContent = chapter.title;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      renderChapter(i);
      closeTOC();
    });

    li.appendChild(a);
    elTocList.appendChild(li);
  });
}

function closeTOC(): void {
  document.getElementById('toc-panel')?.classList.add('hidden');
  document.getElementById('toc-overlay')?.classList.add('hidden');
}

function toggleTOC(): void {
  const panel = document.getElementById('toc-panel')!;
  const overlay = document.getElementById('toc-overlay')!;
  const isOpen = !panel.classList.contains('hidden');
  panel.classList.toggle('hidden', isOpen);
  overlay.classList.toggle('hidden', isOpen);

  // Scroll active item into view
  if (!isOpen) {
    const active = panel.querySelector('.toc-item.active');
    active?.scrollIntoView({ block: 'center' });
  }
}

export function initReader(
  info: RepoInfo,
  chapters: Chapter[],
  token?: string
): void {
  elContent = document.getElementById('chapter-content')!;
  elTocList = document.getElementById('toc-list')!;
  elProgress = document.getElementById('chapter-progress')!;
  elPrev = document.getElementById('btn-prev') as HTMLButtonElement;
  elNext = document.getElementById('btn-next') as HTMLButtonElement;
  elTitle = document.getElementById('book-title')!;

  state = {
    info,
    token,
    chapters,
    currentIndex: 0,
    cache: new Map(),
  };

  // Set book title from repo name
  elTitle.textContent = info.repo.replace(/[_-]/g, ' ');

  // Hide navigation footer for single-chapter books
  const footer = document.querySelector('.reader-footer') as HTMLElement;
  if (chapters.length <= 1) {
    footer.classList.add('hidden');
  } else {
    footer.classList.remove('hidden');
  }

  // Build table of contents
  buildTOC();

  // Navigation buttons
  elPrev.addEventListener('click', () => {
    if (state && state.currentIndex > 0) {
      renderChapter(state.currentIndex - 1);
    }
  });

  elNext.addEventListener('click', () => {
    if (state && state.currentIndex < state.chapters.length - 1) {
      renderChapter(state.currentIndex + 1);
    }
  });

  // TOC toggle
  document.getElementById('btn-toc')!.addEventListener('click', toggleTOC);
  document.getElementById('btn-toc-close')!.addEventListener('click', closeTOC);
  document.getElementById('toc-overlay')!.addEventListener('click', closeTOC);

  // Close book button
  document.getElementById('btn-close')!.addEventListener('click', () => {
    document.getElementById('reader')!.classList.add('hidden');
    document.getElementById('landing')!.classList.remove('hidden');
    // Clear repo param from URL
    const params = new URLSearchParams(window.location.search);
    params.delete('repo');
    params.delete('chapter');
    const base = window.location.pathname;
    window.history.replaceState(null, '', params.toString() ? `${base}?${params}` : base);
    state = null;
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (!state) return;
    // Don't interfere with input fields
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (e.key === 'ArrowLeft' && state.currentIndex > 0) {
      renderChapter(state.currentIndex - 1);
    } else if (e.key === 'ArrowRight' && state.currentIndex < state.chapters.length - 1) {
      renderChapter(state.currentIndex + 1);
    }
  });

  // Retry handler (called from error button)
  (window as unknown as Record<string, () => void>).__retryChapter = () => {
    if (state) renderChapter(state.currentIndex);
  };

  // Determine starting chapter
  const params = new URLSearchParams(window.location.search);
  const chapterParam = params.get('chapter');
  let startIndex = loadProgress();

  if (chapterParam) {
    const n = parseInt(chapterParam, 10) - 1; // 1-indexed in URL
    if (!isNaN(n) && n >= 0 && n < chapters.length) {
      startIndex = n;
    }
  }

  // Show reader, hide landing
  document.getElementById('landing')!.classList.add('hidden');
  document.getElementById('reader')!.classList.remove('hidden');

  renderChapter(startIndex);
}
