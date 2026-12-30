import { entriesFor } from '#lib/site.js';
import { ogGet } from '#lib/server/og.js';

export const prerender = true;
export const entries = () => entriesFor('weighted-votes');
export const GET = ogGet('weighted-votes');
