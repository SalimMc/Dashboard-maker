/**
 * @file Identities: turns git authors (name + email) into GitHub logins and keeps one record per person.
 *
 * Git only records a name and an email. GitHub links commits to accounts, so the commit list of the API
 * teaches us email -> login and name -> login. GitHub "noreply" emails carry the login themselves.
 * Authors GitHub cannot link keep their git name as identifier.
 */

const NOREPLY = /^(?:\d+\+)?([A-Za-z0-9-]+)@users\.noreply\.github\.com$/i;

/**
 * Whether a login belongs to a bot account (GitHub Apps, Dependabot, Renovate…).
 * @param {string} login - GitHub login or git name.
 * @returns {boolean} True for bots.
 */
export function isBot(login) {
  return /\[bot\]$|^(dependabot|renovate|github-actions|greenkeeper|snyk-bot|codecov)\b|-bot$/i.test(login);
}

/**
 * Creates a resolver and person registry.
 * @returns {{learn: Function, resolve: Function, fromApiUser: Function, people: Record<string, object>, person: Function}} The registry.
 */
export function createIdentities() {
  const byEmail = new Map();
  const byName = new Map();
  /** @type {Record<string, {login: string, name: string, avatar: string | null, url: string | null, bot: boolean}>} */
  const people = {};

  /**
   * Records (or completes) a person.
   * @param {string} login - Identifier (GitHub login, or git name for unlinked authors).
   * @param {{name?: string, avatar?: string | null, linked?: boolean}} [info] - Extra information.
   * @returns {string} The login.
   */
  function person(login, { name, avatar = null, linked = false } = {}) {
    const p = people[login] || (people[login] = { login, name: name || login, avatar: null, url: null, bot: isBot(login) });
    if (avatar && !p.avatar) p.avatar = avatar;
    if (linked && !p.url) p.url = `https://github.com/${login}`;
    if (name && p.name === login) p.name = name;
    return login;
  }

  /**
   * Learns identities from API objects: commits (author + commit.author) or users (login, avatar_url).
   * @param {object[]} apiCommits - Items of GET /repos/{repo}/commits.
   * @returns {void}
   */
  function learn(apiCommits) {
    for (const c of apiCommits) {
      const user = c.author;
      const gitAuthor = c.commit?.author;
      if (!user?.login || !gitAuthor) continue;
      byEmail.set(gitAuthor.email.toLowerCase(), user.login);
      if (!byName.has(gitAuthor.name)) byName.set(gitAuthor.name, user.login);
      person(user.login, { name: gitAuthor.name, avatar: user.avatar_url, linked: true });
    }
  }

  /**
   * Finds the identifier of a git author.
   * @param {string} name - Git author name.
   * @param {string} email - Git author email.
   * @returns {string} The GitHub login when known, otherwise the git name.
   */
  function resolve(name, email) {
    const mail = (email || '').toLowerCase();
    const noreply = NOREPLY.exec(mail);
    const login = byEmail.get(mail) || (noreply && noreply[1]) || byName.get(name);
    if (login) return person(login, { name, linked: true, avatar: `https://github.com/${login}.png?size=64` });
    return person(name, { name });
  }

  /**
   * Records a GitHub user seen in an API object (PR author, issue author…).
   * @param {{login: string, avatar_url?: string} | null} user - API user object.
   * @returns {string | null} The login, or null for deleted accounts.
   */
  function fromApiUser(user) {
    return user?.login ? person(user.login, { avatar: user.avatar_url, linked: true }) : null;
  }

  return { learn, resolve, fromApiUser, people, person };
}
