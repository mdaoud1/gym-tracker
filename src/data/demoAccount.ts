// The shared public demo account (seeded by scripts/seed-demo/seed.ts). Its password is public on
// purpose: it is printed in the README. It only ever sees its own data, like any other user.
export const DEMO_EMAIL = 'demo@example.com'
export const DEMO_PASSWORD = 'gym-demo-2026'

/** True for the /demo link, which signs visitors straight into the demo account. */
export function isDemoLink(pathname: string): boolean {
  return pathname.replace(/\/+$/, '').toLowerCase() === '/demo'
}
