/**
 * Canonical vocabulary for `users.industrySource`.
 *
 * This column started life as a pure classifier provenance tag, then grew two
 * ownership values: `user` (the person corrected the tiers, so the server must
 * stop overwriting them) and `user_declined` (the person said they don't want to
 * answer — a consent fact, not a data gap).
 *
 * Single source of truth: the schema comment, the client reducer and the server
 * write guard all read from here. Adding a value in one place only is how the
 * `'user'` vs `'manual'` drift happened before.
 */

export const INDUSTRY_SOURCE = {
  seed: 'seed',
  ontology: 'ontology',
  ai: 'ai',
  manual: 'manual',
  fallback: 'fallback',
  /** Written by the client when the user corrects a ladder tier. */
  user: 'user',
  /** Written when the user declines to describe their profession. */
  userDeclined: 'user_declined',
} as const;

export type IndustrySource = (typeof INDUSTRY_SOURCE)[keyof typeof INDUSTRY_SOURCE];

/**
 * Sources that mean "a human decided this". Once any industry field carries one
 * of these, server-side classification may only FILL EMPTY fields — never
 * overwrite. Cascade clears (user changes 类别 → children reset) are empty
 * fields afterwards, so the normal auto-fill path still applies.
 */
export const USER_OWNED_INDUSTRY_SOURCES: readonly string[] = [
  INDUSTRY_SOURCE.user,
  INDUSTRY_SOURCE.userDeclined,
];

export function isUserOwnedIndustrySource(source: string | null | undefined): boolean {
  if (!source) return false;
  return USER_OWNED_INDUSTRY_SOURCES.includes(source);
}
