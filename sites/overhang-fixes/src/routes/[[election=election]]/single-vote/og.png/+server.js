import { entriesFor } from '#lib/site.js';
import { ogGet } from '#lib/server/og.js';

export const prerender = true;
export const entries = () => entriesFor('single-vote');
export const GET = ogGet('single-vote');
