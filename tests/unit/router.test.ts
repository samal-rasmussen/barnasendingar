import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain } from './runtime.ts';

/**
 * A fake of the browser's location, history and hashchange event, enough
 * for the router: setting location.hash adds a history entry (with no
 * state) and fires hashchange, replaceState doesn't, and back() and
 * forward() fire hashchange.
 */
function fakeBrowser(initialHash = '') {
	const entries: Array<{ hash: string; state: unknown }> = [{ hash: initialHash, state: null }];
	let index = 0;
	const listeners: Array<() => void> = [];
	const fire = () => listeners.forEach((listener) => listener());
	const move = (step: number) => {
		if (entries[index + step]) {
			index += step;
			fire();
		}
	};

	const location = {
		get hash() {
			return entries[index].hash;
		},
		set hash(value: string) {
			const hash = value.charAt(0) === '#' ? value : '#' + value;
			if (hash === entries[index].hash) {
				return;
			}
			entries.splice(index + 1, entries.length, { hash, state: null });
			index += 1;
			fire();
		}
	};
	const history = {
		get length() {
			return entries.length;
		},
		get state() {
			return entries[index].state;
		},
		replaceState(state: unknown, _title: string, url?: string) {
			entries[index] = { hash: url ?? entries[index].hash, state };
		},
		back: () => move(-1),
		forward: () => move(1)
	};
	const addEventListener = (type: string, listener: () => void) => {
		if (type === 'hashchange') {
			listeners.push(listener);
		}
	};

	return {
		location,
		history,
		addEventListener,
		entries: () => entries.slice(0, index + 1).map((entry) => entry.hash)
	};
}

/** A fake root element, enough for the router to empty it. */
function fakeRoot() {
	const children: string[] = [];
	return {
		children,
		get lastChild() {
			return children.at(-1) ?? null;
		},
		removeChild(child: string) {
			children.splice(children.indexOf(child), 1);
		}
	};
}

/**
 * A router over generic routes. Every render is logged as "name params",
 * and adds a child to the root.
 */
function setup(initialHash = '') {
	const browser = fakeBrowser(initialHash);
	const window = loadRuntime(['core/dom.js', 'core/router.js'], browser);
	const log: string[] = [];
	const root = fakeRoot();
	const page = (name: string) => (_root: unknown, params: object) => {
		log.push(`${name} ${JSON.stringify(plain(params))}`);
		root.children.push(name);
		return () => log.push(`leave ${name}`);
	};

	const router = window.BS.createRouter({
		root,
		routes: [
			{ name: 'home', path: '/', render: page('home') },
			{ name: 'item', path: '/items/:id', render: page('item') },
			{ name: 'part', path: '/items/:id/parts/:part', render: page('part') },
			{ name: 'list', path: '/lists/:id', query: ['sort', 'page'], render: page('list') }
		],
		notFound: (_root: unknown, path: string) => {
			log.push(`not found ${path}`);
		}
	});
	return { router, browser, log, root };
}

test('renders the matching route with decoded params', () => {
	const { router, log } = setup('#/items/S%C3%B8gur%20%2F%201/parts/%231%3F');
	router.start();

	assert.deepEqual(log, ['part {"id":"Søgur / 1","part":"#1?"}']);
	assert.deepEqual(plain(router.current()), {
		name: 'part',
		params: { id: 'Søgur / 1', part: '#1?' }
	});
});

test('an empty address is the root path', () => {
	const { router, log } = setup('');
	router.start();
	assert.deepEqual(log, ['home {}']);
});

test('unmatched and malformed addresses go to notFound', () => {
	for (const hash of ['#/items', '#/items/1/parts', '#/other/1', '#/items/%E0%A4%A']) {
		const { router, log } = setup(hash);
		router.start();
		assert.deepEqual(log, [`not found ${hash.substr(1)}`]);
		assert.equal(router.current().name, null);
	}
});

test('href encodes params, and rejects unknown routes and missing params', () => {
	const { router } = setup();
	assert.equal(router.href('home'), '#/');
	assert.equal(router.href('part', { id: 'a/b', part: 'c d' }), '#/items/a%2Fb/parts/c%20d');
	assert.throws(() => router.href('nope'), /Unknown route: nope/);
	assert.throws(() => router.href('item'), /needs param id/);
});

test('a route gets the query params it lists, decoded, beside those of the path', () => {
	const { router, log } = setup('#/lists/a%20b?page=2&sort=S%C3%B8gur%20%26%20n%3D1&other=x');
	router.start();

	assert.deepEqual(log, ['list {"id":"a b","page":"2","sort":"Søgur & n=1"}']);
	assert.deepEqual(plain(router.current().params), { id: 'a b', page: '2', sort: 'Søgur & n=1' });
});

test('a query is optional, and what a route does not list or cannot decode is left out', () => {
	for (const [hash, params] of [
		['#/lists/1', '{"id":"1"}'],
		['#/lists/1?', '{"id":"1"}'],
		['#/lists/1?other=x&id=2', '{"id":"1"}'],
		['#/lists/1?sort=%E0%A4%A&page=2', '{"id":"1","page":"2"}'],
		['#/lists/1?sort&page=', '{"id":"1","sort":"","page":""}'],
		// A route without query params still opens, as itself.
		['#/items/1?sort=name', '{"id":"1"}']
	]) {
		const { router, log } = setup(hash);
		router.start();
		assert.equal(log[0].replace(/^\w+ /, ''), params, hash);
	}
});

test('href puts query params after the path, in the order the route lists them', () => {
	const { router } = setup();
	assert.equal(router.href('list', { id: 'a/b' }), '#/lists/a%2Fb');
	assert.equal(
		router.href('list', { page: '2', other: 'x', sort: 'a&b=c d', id: '1' }),
		'#/lists/1?sort=a%26b%3Dc%20d&page=2'
	);
	// Only a route that lists a param puts it in the address.
	assert.equal(router.href('item', { id: '1', sort: 'name' }), '#/items/1');
});

test('a param can be in the path or the query of a route, not both', () => {
	const window = loadRuntime(['core/dom.js', 'core/router.js'], fakeBrowser());
	assert.throws(
		() =>
			window.BS.createRouter({
				root: fakeRoot(),
				routes: [{ name: 'item', path: '/items/:id', query: ['id'], render() {} }],
				notFound() {}
			}),
		/Route item has param id twice/
	);
});

test('a page can keep its query in step without rendering again, and back still finds it', () => {
	const { router, browser, log } = setup('#/');
	router.start();
	router.go('list', { id: '1' });
	router.go('list', { id: '1', page: '2' }, { replace: true, render: false });
	assert.deepEqual(browser.entries(), ['#/', '#/lists/1?page=2']);
	assert.deepEqual(log, ['home {}', 'leave home', 'list {"id":"1"}']);

	router.go('item', { id: '1' });
	// The same page however its params were given, so history takes us back.
	router.back('list', { page: '2', id: '1' });
	assert.deepEqual(browser.entries(), ['#/', '#/lists/1?page=2']);
	// With another query it is another address, which replaces this one.
	router.go('item', { id: '1' });
	router.back('list', { id: '1' });
	assert.deepEqual(browser.entries(), ['#/', '#/lists/1?page=2', '#/lists/1']);
});

test('go adds a history entry and cleans up the page it leaves', () => {
	const { router, browser, log } = setup('#/');
	router.start();

	router.go('item', { id: '1' });

	assert.deepEqual(browser.entries(), ['#/', '#/items/1']);
	assert.deepEqual(log, ['home {}', 'leave home', 'item {"id":"1"}']);
});

test('empties the root before each render', () => {
	const { router, root } = setup('#/');
	router.start();
	router.go('item', { id: '1' });
	router.refresh();
	assert.deepEqual(root.children, ['item']);
});

test('go with replace swaps the current entry', () => {
	const { router, browser, log } = setup('#/items/1');
	router.start();

	router.go('item', { id: '2' }, { replace: true });

	assert.deepEqual(browser.entries(), ['#/items/2']);
	assert.deepEqual(log.at(-1), 'item {"id":"2"}');
});

test('go with replace and render false only changes the address', () => {
	const { router, browser, log } = setup('#/items/1');
	router.start();

	router.go('item', { id: '2' }, { replace: true, render: false });

	assert.deepEqual(browser.entries(), ['#/items/2']);
	assert.deepEqual(log, ['item {"id":"1"}']);
	assert.deepEqual(plain(router.current()), { name: 'item', params: { id: '2' } });
});

test('back uses history when the target is the previous page', () => {
	const { router, browser, log } = setup('#/');
	router.start();
	router.go('item', { id: '1' });
	router.go('part', { id: '1', part: 'a' });

	router.back('item', { id: '1' });
	router.back('home');

	assert.deepEqual(browser.entries(), ['#/']);
	assert.equal(log.at(-1), 'home {}');
});

test('back replaces the page when the target is not the previous page', () => {
	// Opened directly, so there is no app page to go back to.
	const { router, browser } = setup('#/items/1/parts/a');
	router.start();

	router.back('item', { id: '1' });
	router.back('home');

	assert.deepEqual(browser.entries(), ['#/']);
	assert.equal(browser.history.length, 1);
});

test('refresh, replace and address-only changes keep the previous page for back', () => {
	const { router, browser } = setup('#/items/1');
	router.start();
	router.go('part', { id: '1', part: 'a' });

	router.refresh();
	router.go('part', { id: '1', part: 'b' }, { replace: true });
	router.go('part', { id: '1', part: 'c' }, { replace: true, render: false });
	router.back('item', { id: '1' });

	assert.deepEqual(browser.entries(), ['#/items/1']);
});

test('back keeps working after moving with the browser back and forward buttons', () => {
	const { router, browser, log } = setup('#/');
	router.start();
	router.go('item', { id: '1' });
	router.go('part', { id: '1', part: 'a' });

	browser.history.back();
	browser.history.forward();
	router.back('item', { id: '1' });
	router.back('home');

	assert.deepEqual(browser.entries(), ['#/']);
	assert.equal(log.at(-1), 'home {}');
});
