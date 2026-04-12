/** GitHub URL parsing and content fetching. */

export interface RepoInfo {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  type: 'tree' | 'blob';
}

export interface DirEntry {
  name: string;
  type: 'file' | 'dir';
}

/**
 * Parse a GitHub URL into its components.
 * Accepts:
 *   https://github.com/{owner}/{repo}/tree/{branch}/{path}  (folder)
 *   https://github.com/{owner}/{repo}/blob/{branch}/{path}  (single file)
 *
 * Branch names can contain slashes (e.g. "claude/my-feature").
 * When a token is provided, we resolve ambiguous branches via the GitHub API.
 * Without a token, we assume the first path segment after /tree/ or /blob/ is the branch.
 */
export async function parseGitHubUrl(url: string, token?: string): Promise<RepoInfo> {
  const trimmed = url.trim().replace(/\/+$/, '');
  const match = trimmed.match(
    /github\.com\/([^/]+)\/([^/]+)\/(tree|blob)\/(.+)/
  );
  if (!match) {
    throw new Error(
      'Invalid GitHub URL. Expected format:\n' +
      '  https://github.com/owner/repo/tree/branch/path (folder)\n' +
      '  https://github.com/owner/repo/blob/branch/file.md (file)'
    );
  }

  const owner = match[1];
  const repo = match[2];
  const type = match[3] as 'tree' | 'blob';
  const branchAndPath = match[4];

  // No slash → entire thing is the branch, no path
  const firstSlash = branchAndPath.indexOf('/');
  if (firstSlash === -1) {
    const info: RepoInfo = { owner, repo, branch: branchAndPath, path: '', type };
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
          const info: RepoInfo = { owner, repo, branch: candidate, path, type };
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
  const info: RepoInfo = { owner, repo, branch, path, type };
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

/**
 * Fetch a file by its full path (not relative to info.path).
 * Used for blob URLs where the path already includes the filename.
 */
export async function fetchFileByPath(
  info: RepoInfo,
  fullPath: string,
  token?: string
): Promise<string> {
  console.log('[web-reader] fetchFileByPath:', { fullPath, hasToken: !!token });

  if (token) {
    const apiUrl = `https://api.github.com/repos/${info.owner}/${info.repo}/contents/${fullPath}?ref=${info.branch}`;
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
        throw new Error(`File not found: ${fullPath} (branch: ${info.branch}).`);
      }
      throw new Error(`GitHub API error: ${resp.status} ${resp.statusText}`);
    }
    return resp.text();
  } else {
    const rawUrl = `https://raw.githubusercontent.com/${info.owner}/${info.repo}/${info.branch}/${fullPath}`;
    const resp = await fetch(rawUrl);
    if (!resp.ok) {
      if (resp.status === 404) {
        throw new Error(`File not found: ${fullPath} (branch: ${info.branch}).`);
      }
      throw new Error(`Fetch error: ${resp.status} ${resp.statusText}`);
    }
    return resp.text();
  }
}

/**
 * List directory contents via the GitHub Contents API.
 * Works for public repos without a token (rate limited).
 */
export async function listDirectory(
  info: RepoInfo,
  token?: string
): Promise<DirEntry[]> {
  const dirPath = info.path || '';
  const apiUrl = `https://api.github.com/repos/${info.owner}/${info.repo}/contents/${dirPath}?ref=${info.branch}`;
  console.log('[web-reader] listDirectory:', { dirPath, apiUrl });

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const resp = await fetch(apiUrl, { headers });
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) {
      throw new Error('Authentication failed or rate limited. Try adding a GitHub token.');
    }
    if (resp.status === 404) {
      throw new Error(`Directory not found: ${dirPath || '/'} (branch: ${info.branch}).`);
    }
    throw new Error(`GitHub API error: ${resp.status} ${resp.statusText}`);
  }

  const data = await resp.json();
  if (!Array.isArray(data)) {
    throw new Error('Expected a directory but got a file. Use a /blob/ URL for single files.');
  }

  return data.map((item: { name: string; type: string }) => ({
    name: item.name,
    type: item.type === 'dir' ? 'dir' as const : 'file' as const,
  }));
}
