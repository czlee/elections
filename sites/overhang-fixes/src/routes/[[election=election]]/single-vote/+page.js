/** The electorate boundaries each election was held on, if not the map's default (2025). */
const BOUNDARIES = /** @type {Record<string, () => Promise<any>>} */ ({
	'2017': () => import('$common/data/electorates-2014.topo.json'),
	'2020': () => import('$common/data/electorates-2020.topo.json'),
	'2023': () => import('$common/data/electorates-2020.topo.json')
});

export async function load({ params }) {
	return { boundaries: (await BOUNDARIES[params.election ?? '']?.())?.default };
}
