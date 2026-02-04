/** GitHub URL parsing and content fetching. */

export interface RepoInfo {
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

/**
 * Parse a GitHub URL into its components.
 * Accepts: https://github.com/{owner}/{repo}/tree/{branch}/{path}
 *
 * Branch names can contain slashes (e.g. "claude/my-feature").
 * When a token is provided, we resolve ambiguous branches via the GitHub API.
 * Without a token, we assume the first path segment after /tree/ is the branch.
 */
export async function parseGitHubUrl(url: string, token?: string): Promise<RepoInfo> {
  const trimmed = url.trim().replace(/\/+$/, '');
  const match = trimmed.match(
    /github\.com\/([^/]+)\/([^/]+)\/tree\/(.+)/
  );
  if (!match) {
    throw new Error(
      'Invalid GitHub URL. Expected format: https://github.com/owner/repo/tree/branch/path'
    );
  }

  const owner = match[1];
  const repo = match[2];
  const branchAndPath = match[3];

  // No slash → entire thing is the branch, no path
  const firstSlash = branchAndPath.indexOf('/');
  if (firstSlash === -1) {
    const info = { owner, repo, branch: branchAndPath, path: '' };
    console.log('[web-reader] parsed URL:', info);
    return info;
  }

  // Try to resolve branches with slashes via the GitHub API
  if (token) {
    const segments = branchAndPath.split('/');
    for (let i = 1; i <= segments.length; i++) {
      const candidate = segments.slice(0, i).join('/');
      try {
        const resp = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${candidate}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (resp.ok) {
          const path = segments.slice(i).join('/');
          const info = { owner, repo, branch: candidate, path };
          console.log('[web-reader] parsed URL (resolved branch via API):', info);
          return info;
        }
      } catch {
        // Network error — continue to next candidate
      }
    }
  }

  // Fallback: first segment is branch, rest is path
  const branch = branchAndPath.substring(0, firstSlash);
  const path = branchAndPath.substring(firstSlash + 1);
  const info = { owner, repo, branch, path };
  console.log('[web-reader] parsed URL (fallback):', info);
  return info;
}

/**
 * Fetch a file's raw content from a GitHub repo.
 * Uses the Contents API with token for private repos, raw.githubusercontent.com for public.
 */
export async function fetchFile(
  info: RepoInfo,
  filename: string,
  token?: string
): Promise<string> {
  const filePath = info.path ? `${info.path}/${filename}` : filename;
  console.log('[web-reader] fetchFile:', { filePath, path: info.path, filename, hasToken: !!token });

  if (token) {
    // Use GitHub Contents API (works for private repos)
    const apiUrl = `https://api.github.com/repos/${info.owner}/${info.repo}/contents/${filePath}?ref=${info.branch}`;
    const resp = await fetch(apiUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.raw+json',
      },
    });
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        throw new Error('Authentication failed. Check your GitHub token and ensure it has "Contents: Read" permission for this repo.');
      }
      if (resp.status === 404) {
        throw new Error(
          `File not found: ${filePath} (branch: ${info.branch}). ` +
          `Check that the file exists on this branch at GitHub. Tried: ${apiUrl}`
        );
      }
      throw new Error(`GitHub API error: ${resp.status} ${resp.statusText}`);
    }
    return resp.text();
  } else {
    // Public repo — use raw.githubusercontent.com
    const rawUrl = `https://raw.githubusercontent.com/${info.owner}/${info.repo}/${info.branch}/${filePath}`;
    const resp = await fetch(rawUrl);
    if (!resp.ok) {
      if (resp.status === 404) {
        throw new Error(
          `File not found: ${filePath} (branch: ${info.branch}). ` +
          `If this is a private repo, add a GitHub token. Tried: ${rawUrl}`
        );
      }
      throw new Error(`Fetch error: ${resp.status} ${resp.statusText}`);
    }
    return resp.text();
  }
}
