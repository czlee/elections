import { ELECTIONS, DEFAULT_ID } from '#lib/site.js';
import { ogGet } from '#lib/server/og.js';

export const prerender = true;
export const entries = () => ELECTIONS.map((id) => ({ election: id === DEFAULT_ID ? undefined : id }));
export const GET = ogGet('party-vote-coverage');
