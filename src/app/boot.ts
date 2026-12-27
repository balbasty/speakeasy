import { GOOGLE_CLIENT_ID } from '../config.ts';
import { takeReply, validClientId } from './sync/auth.ts';

/** The first module of the app: takes a reply from Google out of the address before the router, the entrance or anything else reads it. */
const clean = (path: string) => history.replaceState(null, '', path);
const here = typeof window !== 'undefined'; // unit tests have no page
const reply = here ? takeReply(location, clean, () => sessionStorage, Date.now()) : null;
// A real reply always loads the page afresh. One that turns up in an open page is not ours: remove it and take nothing from it.
if (here) addEventListener('hashchange', () => { takeReply(location, clean, () => sessionStorage, 0); });
let held = validClientId(GOOGLE_CLIENT_ID) ? reply : null;
/** Whether somebody has just come back from Google. */
export const hasReply = () => held !== null;
/** Hands the reply over once, so that no second reference to the token stays behind. */
export function claimReply() { const r = held; held = null; return r; }
