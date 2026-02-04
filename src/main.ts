/** Entry point: URL handling, app initialization. */

import { initTheme } from './theme';
import { parseGitHubUrl, fetchFile } from './github';
import { parseReadingOrder } from './parser';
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
  let info;
  try {
    info = await parseGitHubUrl(repoUrl, token);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Invalid URL');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Open Book';
    return;
  }

  try {
    // Fetch READING_ORDER.md
    const readingOrderMd = await fetchFile(info, 'READING_ORDER.md', token || undefined);

    // Parse chapters
    const chapters = parseReadingOrder(readingOrderMd);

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

  // Restore saved token
  const savedToken = localStorage.getItem(TOKEN_KEY);
  const tokenInput = document.getElementById('gh-token') as HTMLInputElement;
  if (savedToken) {
    tokenInput.value = savedToken;
    // Auto-expand the token section if a token is saved
    const details = document.querySelector('.token-details') as HTMLDetailsElement;
    if (details) details.open = true;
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
