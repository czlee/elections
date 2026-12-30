// The election a page shows, from its URL. Read these while a component is being set up: they aren't
// reactive, but the layout recreates the page whenever the election changes.
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { DATA, DEFAULT_ID, electionPath } from '#lib/site.js';

/** The election's id, e.g. "2026". */
export const electionId = () => page.params.election ?? DEFAULT_ID;
/** The election's data. */
export const electionData = () => DATA[electionId()];
/** A link to one of this election's pages, e.g. "/bigger-house/". */
export const pageHref = (/** @type {string} */ path) => resolve(/** @type {any} */ (electionPath(electionId(), path)));
