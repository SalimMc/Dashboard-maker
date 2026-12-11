/**
 * @file Parsing and validation of dashboard targets.
 *
 * A target is what a dashboard is about: either a repository (`{ kind: 'repo', repo: 'owner/name' }`)
 * or a GitHub user / organization profile (`{ kind: 'user', login: 'name' }`).
 *
 * This module is shared: it runs in the browser (setup page) and in Node (build), so it must only use
 * standard JavaScript, no DOM and no Node built-ins.
 */

/** GitHub login rules: 1 to 39 letters, digits or single hyphens, not starting with a hyphen. */
export const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/** GitHub repository name rules: 1 to 100 letters, digits, dots, hyphens or underscores, never "." or "..". */
export const REPO_NAME_RE = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;

/**
 * Checks that a string is a valid "owner/name" repository identifier.
 * The check is strict on purpose: the value ends up in git and API URLs.
 * @param {string} full - Candidate "owner/name".
 * @returns {boolean} True when both parts follow GitHub's naming rules.
 */
export function isRepoFullName(full) {
  if (typeof full !== 'string') return false;
  const parts = full.split('/');
  return parts.length === 2 && LOGIN_RE.test(parts[0]) && REPO_NAME_RE.test(parts[1]);
}

/**
 * Turns what a person typed into a target.
 * Accepted forms: a github.com URL (with or without scheme, "www." or trailing path such as /tree/main),
 * "owner/name", "@login" or a bare "login".
 * @param {string} input - Free text typed in the setup page or written in the config.
 * @returns {{kind: 'repo', repo: string} | {kind: 'user', login: string} | null} The target, or null if unusable.
 */
export function parseTarget(input) {
  if (typeof input !== 'string') return null;
  let text = input.trim().replace(/^@/, '');
  text = text.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\/?/i, '');
  text = text.replace(/\.git$/i, '').replace(/[?#].*$/, '');
  const parts = text.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.length === 1) return LOGIN_RE.test(parts[0]) ? { kind: 'user', login: parts[0] } : null;
  const repo = `${parts[0]}/${parts[1]}`;
  return isRepoFullName(repo) ? { kind: 'repo', repo } : null;
}

/**
 * Short human label of a target, used in titles.
 * @param {{kind: string, repo?: string, login?: string}} target - A target returned by parseTarget().
 * @returns {string} "owner/name" or "@login".
 */
export function targetLabel(target) {
  return target.kind === 'repo' ? target.repo : `@${target.login}`;
}

/**
 * URL of a target on github.com.
 * @param {{kind: string, repo?: string, login?: string}} target - A target returned by parseTarget().
 * @returns {string} The https URL of the repository or profile.
 */
export function targetUrl(target) {
  return `https://github.com/${target.kind === 'repo' ? target.repo : target.login}`;
}
