import type { Part } from '../lib/part.ts';
import { Title } from './bits.tsx';

/** In place of a page whose file is not there yet, which is mostly only for a moment. */
export const Coming = ({ part }: { part: Part<object> }) => part.failed ? <><Title>This page did not load</Title><p>Check your connection, then try again.</p><p class="row"><button type="button" class="btn main" onClick={() => location.reload()}>Try again</button></p></> : <p class="coming" role="status">Loading…</p>;
