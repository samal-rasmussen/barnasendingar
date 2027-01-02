import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

/** The route table over pages that only note which of them was shown. */
function setup(status: 'awake' | 'asleep') {
	const { BS } = loadRuntime(['core/routes.js']);
	const shown: string[] = [];
	const episode = { id: 'one', title: 'Partur 1', mediaId: 'one' };
	const show = { id: 'alfa', title: 'Alfa', episodes: [episode] };
	BS.data = { getShow: () => show, getEpisode: () => episode };
	BS.limit = { status: () => status, mayStart: () => true, needsStart: () => false };
	for (const name of [
		'home',
		'show',
		'episode',
		'start',
		'demo',
		'themes',
		'parents',
		'notFound',
		'sleep'
	]) {
		BS.pages[name] = { render: () => void shown.push(name) };
	}
	const open = (render: (root: object, params: object) => void) => {
		render({}, { show: show.id, id: episode.id });
		return shown.pop();
	};
	return { BS, open };
}

test('every address shows the sleep page while asleep, except the parents page', () => {
	const { BS, open } = setup('asleep');
	const names = BS.routes.map((route: { name: string }) => route.name);
	assert.deepEqual(
		names,
		BS.definitions.routes.map((route: { name: string }) => route.name)
	);
	for (const route of BS.routes) {
		assert.equal(open(route.render), route.name === 'parents' ? 'parents' : 'sleep', route.name);
	}
	assert.equal(open(BS.renderNotFound), 'sleep');
});

test('awake, every address shows its own page', () => {
	const { BS, open } = setup('awake');
	for (const route of BS.routes) assert.equal(open(route.render), route.name);
	assert.equal(open(BS.renderNotFound), 'notFound');
});
