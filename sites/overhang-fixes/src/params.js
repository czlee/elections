import { defineParams } from '@sveltejs/kit/params';
import { OTHER_ELECTIONS } from '#lib/site.js';

export const params = defineParams({
	/** The optional [[election]] route segment: an election other than the default. */
	election: (param) => (OTHER_ELECTIONS.includes(param) ? param : undefined)
});
