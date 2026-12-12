/**
 * @file Details of every pull request and issue for the badges: sizes, commits, time as a draft, reviews, requests,
 * first labels and reopenings. One GraphQL call per page; nothing without a token.
 */

import { unix } from './time.js';

/** Items per call: more would go over the limits of GitHub on the number of nodes. */
const PAGE = { pulls: 50, issues: 100 };

const STATES = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes' };

const PULLS = `query($owner: String!, $name: String!, $cursor: String) { repository(owner: $owner, name: $name) {
  items: pullRequests(first: ${PAGE.pulls}, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) { pageInfo { hasNextPage endCursor } nodes {
    number createdAt mergedAt closedAt isDraft additions deletions author { __typename login avatarUrl }
    commits(first: 1) { totalCount nodes { commit { authoredDate } } }
    reviews(first: 50) { nodes { author { __typename login avatarUrl } state submittedAt comments { totalCount } } }
    timelineItems(first: 50, itemTypes: [READY_FOR_REVIEW_EVENT, CONVERT_TO_DRAFT_EVENT, REVIEW_REQUESTED_EVENT, LABELED_EVENT]) { nodes {
      __typename
      ... on ReadyForReviewEvent { createdAt }
      ... on ConvertToDraftEvent { createdAt }
      ... on ReviewRequestedEvent { createdAt requestedReviewer { __typename ... on User { login avatarUrl } } }
      ... on LabeledEvent { createdAt actor { __typename login avatarUrl } }
    } }
  } } } }`;

const ISSUES = `query($owner: String!, $name: String!, $cursor: String) { repository(owner: $owner, name: $name) {
  items: issues(first: ${PAGE.issues}, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) { pageInfo { hasNextPage endCursor } nodes {
    number
    timelineItems(first: 20, itemTypes: [REOPENED_EVENT, LABELED_EVENT]) { nodes {
      __typename
      ... on ReopenedEvent { createdAt actor { __typename login avatarUrl } }
      ... on LabeledEvent { createdAt actor { __typename login avatarUrl } }
    } }
  } } } }`;

/**
 * Seconds a pull request spent as a draft.
 * @param {object} node - Pull request.
 * @param {object[]} events - Its "ready for review" and "convert to draft" events, oldest first.
 * @param {number} now - Unix seconds.
 * @returns {number} The sum of its draft periods.
 */
export function draftTime(node, events, now) {
  const draftFirst = events.length ? events[0].__typename === 'ReadyForReviewEvent' : node.isDraft;
  let since = draftFirst ? unix(node.createdAt) : null;
  let total = 0;
  for (const e of events) {
    const ready = e.__typename === 'ReadyForReviewEvent';
    if (ready && since != null) total += unix(e.createdAt) - since;
    since = ready ? null : since ?? unix(e.createdAt);
  }
  return total + (since == null ? 0 : (unix(node.closedAt) ?? now) - since);
}

/**
 * Who put the first label on an item.
 * @param {object[]} events - Timeline, oldest first.
 * @param {(user: object | null) => string | null} person - See readPullFacts().
 * @returns {{login: string | null, t: number} | null} Null without any label.
 */
function firstLabel(events, person) {
  const e = events.find((x) => x.__typename === 'LabeledEvent');
  return e ? { login: person(e.actor), t: unix(e.createdAt) } : null;
}

/**
 * Facts of one pull request.
 * @param {object} node - GraphQL node.
 * @param {(user: object | null) => string | null} person - Login of a person; null for a bot or a deleted account.
 * @param {number} now - Unix seconds.
 * @returns {object} { number, login, created, merged, add, del, commits, started (first commit), draft (seconds),
 *   reviews: [{ login, state, time, comments }], requests: [{ login, time }], label: { login, t } | null }.
 */
export function readPullFacts(node, person, now) {
  const events = node.timelineItems.nodes;
  const of = (...types) => events.filter((e) => types.includes(e.__typename));
  return {
    number: node.number, login: person(node.author), created: unix(node.createdAt), merged: unix(node.mergedAt), add: node.additions, del: node.deletions,
    commits: node.commits.totalCount, started: unix(node.commits.nodes[0]?.commit.authoredDate), draft: draftTime(node, of('ReadyForReviewEvent', 'ConvertToDraftEvent'), now),
    reviews: node.reviews.nodes.filter((r) => r.submittedAt && person(r.author)).map((r) => ({ login: person(r.author), state: STATES[r.state] || 'commented', time: unix(r.submittedAt), comments: r.comments.totalCount })),
    requests: of('ReviewRequestedEvent').filter((e) => person(e.requestedReviewer)).map((e) => ({ login: person(e.requestedReviewer), time: unix(e.createdAt) })),
    label: firstLabel(events, person),
  };
}

/**
 * Reads the facts of a repository.
 * @param {{gh: object, repo: string, limits: {pulls: number, issues: number}, seen: (user: object) => string}} source - GitHub
 *   client, "owner/name", limits of the config and recorder of people (ctx.seen).
 * @returns {Promise<{pulls: object[], issues: {number: number, reopened: string[], label: object | null}[]} | null>} Null
 *   without a token, or when GitHub refuses.
 */
export async function readItemFacts({ gh, repo, limits, seen }) {
  if (!gh.hasToken) return null;
  const [owner, name] = repo.split('/');
  const person = (u) => (u?.__typename === 'User' ? seen({ login: u.login, avatar_url: u.avatarUrl }) : null);
  const all = async (query, limit) => {
    const nodes = [];
    for (let cursor = null, more = true; more && nodes.length < limit;) {
      const { items } = (await gh.graphql(query, { owner, name, cursor })).repository;
      nodes.push(...items.nodes);
      [cursor, more] = [items.pageInfo.endCursor, items.pageInfo.hasNextPage];
    }
    return nodes.slice(0, limit);
  };
  try {
    const [pulls, issues] = [await all(PULLS, limits.pulls), await all(ISSUES, limits.issues)];
    const now = Math.floor(Date.now() / 1000);
    return {
      pulls: pulls.map((node) => readPullFacts(node, person, now)),
      issues: issues.map(({ number, timelineItems: { nodes } }) => ({ number, reopened: nodes.filter((e) => e.__typename === 'ReopenedEvent').map((e) => person(e.actor)).filter(Boolean), label: firstLabel(nodes, person) })),
    };
  } catch (err) {
    console.warn(`  ! details of the pull requests of ${repo} not read, their badges are left out: ${err.message}`);
    return null;
  }
}
