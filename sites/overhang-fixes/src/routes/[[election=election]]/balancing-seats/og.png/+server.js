import { entriesFor } from '#lib/site.js';
import { ogGet } from '#lib/server/og.js';

export const prerender = true;
export const entries = () => entriesFor('balancing-seats');
export const GET = ogGet('balancing-seats');
