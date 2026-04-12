/** Entry point: URL handling, app initialization. */

import { initTheme } from './theme';
import { parseGitHubUrl, fetchFile, listDirectory } from './github';
import type { RepoInfo } from './github';
import { parseReadingOrder } from './parser';
import type { Chapter } from './parser';
import { initReader } from './reader';

const TOKEN_KEY = 'web-reader-gh-token';

function showError(message: string): void {
  // Remove any existing error
  const existing = document.querySelector('.landing-error');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.className = 'landing-error';
  div.textContent = message;

  const form = document.getElementById('repo-form')!;
  form.insertAdjacentElement('afterend', div);
}

function clearError(): void {
  document.querySelector('.landing-error')?.remove();
}

/**
 * Handle a single .md file (blob URL).
 * Creates a one-chapter book from the file.
 */
function openSingleFile(info: RepoInfo): Chapter[] {
  // info.path is the full path to the .md file
  const filename = info.path.split('/').pop() || info.path;
  const title = filename.replace(/\.md$/, '').replace(/[_-]/g, ' ');

  return [{ index: 0, title, filename }];
}

/**
 * Handle a directory (tree URL).
 * Tries READING_ORDER.md first; falls back to listing .md files in the directory.
 */
async function openDirectory(info: RepoInfo, token?: string): Promise<Chapter[]> {
  // Try READING_ORDER.md first
  try {
    const readingOrderMd = await fetchFile(info, 'READING_ORDER.md', token);
    return parseReadingOrder(readingOrderMd);
  } catch {
    // No READING_ORDER.md — fall back to directory listing
  }

  // List directory and collect .md files
  const entries = await listDirectory(info, token);
  const mdFiles = entries
    .filter((e) => e.type === 'file' && e.name.endsWith('.md'))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (mdFiles.length === 0) {
    throw new Error(
      'No markdown files found in this directory. ' +
      'Point to a folder containing .md files or use a direct /blob/ link to a file.'
    );
  }

  return mdFiles.map((filename, index) => ({
    index,
    title: filename.replace(/\.md$/, '').replace(/[_-]/g, ' '),
    filename,
  }));
}

async function openBook(repoUrl: string, token?: string): Promise<void> {
  clearError();

  // Save token if provided
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  }

  const submitBtn = document.querySelector('.repo-submit') as HTMLButtonElement;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Loading...';

  // Parse URL (async — resolves branch names with slashes via API when token present)
  let info: RepoInfo;
  try {
    info = await parseGitHubUrl(repoUrl, token);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Invalid URL');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Open Book';
    return;
  }

  try {
    let chapters: Chapter[];

    if (info.type === 'blob') {
      // Single file URL
      chapters = openSingleFile(info);
    } else {
      // Directory URL — try READING_ORDER, then directory listing
      chapters = await openDirectory(info, token);
    }

    // Update URL with repo param
    const params = new URLSearchParams(window.location.search);
    params.set('repo', repoUrl);
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', newUrl);

    // Launch reader
    initReader(info, chapters, token || undefined);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Failed to load book');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Open Book';
  }
}

function init(): void {
  // Initialize theme
  initTheme();

  // Restore saved token (but keep the section closed)
  const savedToken = localStorage.getItem(TOKEN_KEY);
  const tokenInput = document.getElementById('gh-token') as HTMLInputElement;
  if (savedToken) {
    tokenInput.value = savedToken;
  }

  // Form submission
  const form = document.getElementById('repo-form')!;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const urlInput = document.getElementById('repo-url') as HTMLInputElement;
    const token = tokenInput.value.trim() || undefined;
    openBook(urlInput.value.trim(), token);
  });

  // Check for repo in URL params (shareable link)
  const params = new URLSearchParams(window.location.search);
  const repoParam = params.get('repo');
  if (repoParam) {
    const urlInput = document.getElementById('repo-url') as HTMLInputElement;
    urlInput.value = repoParam;
    const token = tokenInput.value.trim() || undefined;
    openBook(repoParam, token);
  }
}

// Go
init();
