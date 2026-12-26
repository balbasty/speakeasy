/** Who is signed in, for display on this device only. It comes from outside the app, so everything is checked and cut to size. */
export interface Account { name: string; email: string }

const EMAIL = /^[\w.!#$%&'*+/=?^`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
export function readAccount(name: unknown, email: unknown): Account | null {
  if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email)) return null;
  // Line breaks, invisible characters and direction marks go: they could make a name look like something else.
  const tidy = typeof name === 'string' ? name.slice(0, 1000).replace(/[\p{C}\p{Z}]+/gu, ' ').trim() : '';
  return { name: [...tidy].slice(0, 80).join('') || email, email };
}
export const sameAccount = (a: Account, b: Account) => a.email.toLowerCase() === b.email.toLowerCase();
