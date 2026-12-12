/**
 * @file Icons, names, rules and units of the badges (scripts/lib/badges-live.js, badges-fixed.js) and of the achievements
 * (scripts/lib/milestones.js), by id. They share their names when they are about the same thing.
 */

import { fmtNum } from '../core/format.js';
import { count, later } from '../core/i18n.js';

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

/**
 * Writes a duration with its biggest unit.
 * @param {number} seconds - Duration.
 * @returns {string} For example "3 days".
 */
function duration(seconds) {
  if (seconds < 2 * MINUTE) return count(seconds, 'second');
  if (seconds < 2 * HOUR) return count(Math.round(seconds / MINUTE), 'minute');
  return seconds < 2 * DAY ? count(Math.round(seconds / HOUR), 'hour') : count(Math.round(seconds / DAY), 'day');
}

/** Writes a value, by unit. */
export const UNITS = {
  commits: (n) => count(n, 'commit'), lines: (n) => count(n, 'line'), days: (n) => count(n, 'day'), files: (n) => count(n, 'file'), pulls: (n) => count(n, 'pull request'),
  issues: (n) => count(n, 'issue'), languages: (n) => count(n, 'language'), repos: (n) => count(n, 'repository', 'repositories'), years: (n) => count(n, 'year'), number: fmtNum, duration,
};

/** Live badges: [icon, name, rule, unit]. */
export const LIVE = {
  commits: ['💍', later('Lord of the Commits'), later('most commits'), 'commits'],
  lines: ['🧌', later('Cave troll'), later('most lines added'), 'lines'],
  deleted: ['🐉', later('Dragon'), later('most lines deleted: burns everything to ashes'), 'lines'],
  merged: ['🏰', later('King of the merge'), later('most pull requests merged'), 'pulls'],
  solved: ['🐛', later('Exterminator'), later('most issues solved'), 'issues'],
  streak: ['🔥', later('On fire'), later('most days in a row with a commit'), 'days'],
  night: ['🦉', later('Night owl'), later('most commits between midnight and 5:00'), 'commits'],
  early: ['🐦', later('Early bird'), later('most commits between 5:00 and 9:00'), 'commits'],
  lunch: ['🍝', later('Lunch break'), later('most commits between 12:00 and 14:00'), 'commits'],
  weekend: ['🏖️', later('Weekend shift'), later('most commits on Saturdays and Sundays'), 'commits'],
  burst: ['🔫', later('Machine gun'), later('most commits within 10 minutes'), 'commits'],
  volcano: ['🌋', later('Volcano'), later('most lines changed in one day'), 'lines'],
  bigbang: ['💥', later('Big bang'), later('biggest single commit'), 'lines'],
  packer: ['🎒', later('Packer'), later('most files in a single commit'), 'files'],
  small: ['🤏', later('Baby steps'), later('most commits of fewer than 10 lines'), 'commits'],
  tests: ['🧪', later('Mad scientist'), later('most commits touching tests'), 'commits'],
  polyglot: ['🌍', later('Polyglot'), later('most languages written'), 'languages'],
  prefixes: ['🦋', later('Shapeshifter'), later('most different prefixes in commit messages (feat:, fix:, docs:…)'), 'number'],
  speedrun: ['🚀', later('Speedrun'), later('pull request merged the fastest'), 'duration'],
  snail: ['🐌', later('Snail'), later('pull request open the longest before its merge'), 'duration'],
  bugs: ['🐞', later('Bug hunter'), later('most pull requests with "fix" or "bug" in the title'), 'pulls'],
  refactor: ['♻️', later('Refactorer'), later('most pull requests with "refactor" or "clean" in the title'), 'pulls'],
  features: ['✨', later('Feature machine'), later('most pull requests with "add", "feat" or "implement" in the title'), 'pulls'],
  novelist: ['📏', later('Novelist'), later('longest pull request titles on average, in characters'), 'number'],
  graveyard: ['🪦', later('Graveyard'), later('most pull requests closed without being merged'), 'pulls'],
  opened: ['📋', later('Product owner'), later('most issues opened'), 'issues'],
  coldcase: ['🗄️', later('Cold case'), later('solved the issue that stayed open the longest'), 'duration'],
  oops: ['😅', later('Oops'), later('most commit messages with "oops", "typo" or "wip"'), 'commits'],
  mirror: ['🎰', later('Jackpot'), later('most commits at a mirror time (11:11, 12:21, 12:34…)'), 'commits'],
  lucky: ['🎲', later('Lucky 7'), later('most commits of exactly 7, 77 or 777 lines'), 'commits'],
  palindrome: ['🪞', later('Palindrome'), later('most commits with a palindromic number of lines (11, 121…)'), 'commits'],
  ghost: ['👻', later('Ghost'), later('most hours of the week when nobody else ever committed'), 'number'],
};

/** Fixed badges: [icon, name, rule]; {n} is the jubilee. */
export const FIXED = {
  founder: ['🐣', later('Founder'), later('wrote the very first commit')],
  firstmerge: ['🩸', later('First blood'), later('author of the first merged pull request')],
  genesis: ['📜', later('Genesis'), later('opened the very first issue')],
  firsttest: ['🔬', later('Patient zero'), later('wrote the first test')],
  firstrevert: ['⏪', later('First revert'), later('was the first to undo a commit')],
  funeral: ['⚰️', later('First funeral'), later('author of the first pull request closed without a merge')],
  commitjubilee: ['🎉', later('Commit {n}'), later('wrote commit number {n}')],
  linejubilee: ['✍️', later('Line {n}'), later('wrote line number {n}')],
  pulljubilee: ['🎂', later('Pull request {n}'), later('opened pull request number {n}')],
  issuejubilee: ['🎈', later('Issue {n}'), later('opened issue number {n}')],
};

const named = (id, rule, unit) => [LIVE[id][0], LIVE[id][1], rule, unit || LIVE[id][3]];

/** Achievements: [icon, name, rule, unit]. */
export const ACHIEVEMENTS = {
  ...Object.fromEntries([
    ['commits', later('commits written')], ['lines', later('lines added')], ['deleted', later('lines deleted')], ['merged', later('pull requests merged')], ['solved', later('issues solved')], ['opened', later('issues opened')],
    ['streak', later('days in a row with a commit')], ['volcano', later('lines changed in one day')], ['burst', later('commits within 10 minutes')], ['night', later('commits between midnight and 5:00')],
    ['early', later('commits between 5:00 and 9:00')], ['weekend', later('commits on Saturdays and Sundays')], ['mirror', later('commits at a mirror time (11:11, 12:21, 12:34…)')],
    ['polyglot', later('languages written')], ['tests', later('commits touching tests')],
  ].map(([id, rule]) => [id, named(id, rule)])),
  bugs: named('bugs', later('commits that repair something'), 'commits'),
  activedays: ['📅', later('Regular'), later('days with a commit'), 'days'],
  marathon: ['🏃', later('Marathon'), later('commits in one day'), 'commits'],
  explorer: ['🧭', later('Explorer'), later('repositories of this dashboard with their commits'), 'repos'],
  quickmerge: ['🚀', later('Speedrunner'), later('pull requests merged within an hour'), 'pulls'],
  veteran: ['🎖️', later('Veteran'), later('years on GitHub'), 'years'],
  stars: ['⭐', later('Superstar'), later('stars received'), 'number'],
  followers: ['👥', later('Influencer'), later('followers'), 'number'],
};

/** Levels of an achievement, lowest first. */
export const LEVELS = [later('Bronze'), later('Silver'), later('Gold'), later('Diamond')];
