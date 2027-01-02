import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain, storyScripts } from './runtime.ts';

const minuteMs = 60 * 1000;
const hourMs = 60 * minuteMs;

function fakeStorage(initial?: object | string) {
	const items = new Map<string, string>();
	if (initial !== undefined) {
		items.set('bs:viewing:limit', typeof initial === 'string' ? initial : JSON.stringify(initial));
	}
	return {
		items,
		writes: 0,
		getItem(key: string) {
			return items.get(key) ?? null;
		},
		setItem(key: string, value: string) {
			this.writes += 1;
			items.set(key, String(value));
		}
	};
}

let lastKey = 0;
function ep(durationSec?: number) {
	lastKey += 1;
	return {
		id: String(lastKey),
		mediaId: String(lastKey),
		title: `Partur ${lastKey}`,
		durationSec
	};
}

const minutes = (amount: number, askAtStart = false) => ({ unit: 'minutes', amount, askAtStart });
const episodes = (amount: number, askAtStart = false) => ({ unit: 'episodes', amount, askAtStart });
const none = (askAtStart = false) => ({ unit: 'none', amount: 0, askAtStart });

/** Loads BS.limit with a fake clock, and with the given settings if any. */
function setup(settings?: object, storage: object = fakeStorage()) {
	const errors: string[] = [];
	const events: string[] = [];
	const context: Record<string, string> = {};
	const clock = { now: 1_798_380_000_000 };
	const { limit } = loadRuntime(
		[
			'core/state.js',
			'core/data.js',
			'core/schema.js',
			'core/storage.js',
			'core/trip-rules.js',
			'core/limit.js',
			...storyScripts
		],
		{
			localStorage: storage,
			// The module already asks for the time while it loads.
			Date: { now: () => clock.now },
			BS: {
				errors: {
					report: (message: string) => void errors.push(message),
					note: (text: string) => void events.push(text),
					setContext: (name: string, value: string) => void (context[name] = value)
				}
			}
		}
	).BS;
	limit.now = () => clock.now;
	// The first scene of those a trip can get.
	limit.random = () => 0;
	if (settings) {
		limit.setSettings(settings);
	}

	/** Lets some time of an episode play. */
	function watch(seconds: number) {
		clock.now += seconds * 1000;
		limit.played(seconds);
	}

	/** Plays an episode to its end, reporting it as the episode page does. */
	function playWhole(durationSec?: number, playedSec = durationSec ?? 600) {
		const episode = ep(durationSec);
		assert.equal(limit.mayStart(episode), true);
		limit.started(episode);
		watch(playedSec);
		limit.ended(durationSec);
	}

	return { limit, clock, errors, events, context, watch, playWhole };
}

/** How many episodes of one length a trip has, played and as planned. */
function countTrip(settings: object, durationSec: number, playedSec = durationSec) {
	const { limit, watch } = setup(settings);
	const show = { title: 'Alfa', episodes: Array.from({ length: 14 }, () => ep(durationSec)) };
	let episode = show.episodes[0];
	const plan = limit.preview(show, episode, settings);
	const planned = plan.episodes.length;
	limit.started(episode, show, { choice: settings, plan });
	let played = 0;
	while (episode) {
		assert.ok(played < 12, 'trip continued beyond 12 episodes');
		watch(playedSec);
		limit.ended(durationSec);
		played += 1;
		episode = limit.nextEpisode(show, episode);
	}
	return { played, planned };
}

test('30 minutes on real episode lengths', () => {
	const table: [show: string, durationSec: number, count: number][] = [
		['Timmy tíð', 546, 3],
		['Mouk', 672, 3],
		['My little pony', 1284, 1],
		['KAKUMiKS', 2108, 1],
		['Klintrimús, a 75-minute film', 4512, 1]
	];
	for (const [show, durationSec, count] of table) {
		assert.deepEqual(countTrip(minutes(30), durationSec), { played: count, planned: count }, show);
	}
});

test('in minutes, the next episode needs time left and may end 5 minutes past the limit', () => {
	assert.equal(countTrip(minutes(30), 300).played, 6);
	// Slightly shorter measured playback must not add an unannounced seventh.
	assert.equal(countTrip(minutes(30), 300, 299).played, 6);

	const { limit, playWhole } = setup(minutes(30));
	playWhole(20 * 60);
	assert.equal(limit.mayStart(ep(15 * 60)), true);
	assert.equal(limit.mayStart(ep(15 * 60 + 1)), false);
});

test('only time that plays is counted, and the first episode may be asked about again', () => {
	const { limit, clock, watch } = setup(minutes(15));
	const film = ep(75 * 60);
	limit.started(film);
	// As when the start screen shows the episode page after started().
	assert.equal(limit.mayStart(film), true);
	watch(60);
	clock.now += hourMs;
	watch(60);
	assert.equal(limit.mayStart(ep(18 * 60)), true);
	assert.equal(limit.mayStart(ep(18 * 60 + 1)), false);
});

test('in episodes, one counts when it ends or is left after more than half', () => {
	const { limit, watch, playWhole } = setup(episodes(2));
	playWhole(600);
	limit.started(ep(600));
	watch(300);
	limit.left(0.5);
	assert.equal(limit.mayStart(ep(75 * 60)), true);
	limit.started(ep(600));
	watch(306);
	limit.left(0.51);
	assert.equal(limit.mayStart(ep(600)), false);
	assert.equal(limit.status(), 'awake');

	limit.sleep();
	assert.equal(limit.status(), 'asleep');
	assert.equal(countTrip(episodes(12), 36).played, 12);
});

test('a missing length falls back to the last one played, then to allowed', () => {
	const known = setup(minutes(30));
	known.playWhole(20 * 60);
	assert.equal(known.limit.mayStart(ep()), false);

	const unknown = setup(minutes(30));
	unknown.playWhole(undefined, 20 * 60);
	assert.equal(unknown.limit.mayStart(ep()), true);
	unknown.playWhole(undefined, 10 * 60);
	assert.equal(unknown.limit.mayStart(ep()), false, 'no time left');
});

test('asleep for two hours, then a new trip', () => {
	const { limit, clock, playWhole } = setup(episodes(1));
	playWhole(600);
	limit.sleep();
	assert.equal(limit.mayStart(ep(600)), false);

	clock.now += 2 * hourMs;
	assert.equal(limit.status(), 'asleep');
	clock.now += 1;
	assert.equal(limit.status(), 'awake');
	playWhole(600);
	assert.equal(limit.mayStart(ep(600)), false);
});

test('a rest ends even when its end cannot be saved', () => {
	const storage = fakeStorage();
	const { limit, clock, playWhole } = setup(episodes(1, true), storage);
	playWhole(600);
	limit.sleep();
	storage.setItem = () => {
		throw new Error('full');
	};
	clock.now += 2 * hourMs + 1;
	assert.equal(limit.status(), 'awake');
	assert.equal(limit.needsStart(), true);
	assert.equal(limit.mayStart(ep(600)), true);
});

test('a half-used trip is gone after two hours, also when an episode was paused', () => {
	const { limit, clock, watch, playWhole } = setup(episodes(2));
	playWhole(600);
	limit.started(ep(600));
	watch(60);
	clock.now += 3 * hourMs;
	// Resumed: this is now the first episode of a new trip.
	watch(540);
	limit.ended(600);
	assert.equal(limit.mayStart(ep(600)), true);
	playWhole(600);
	assert.equal(limit.mayStart(ep(600)), false);
});

test('the rest starts again when the clock goes backwards', () => {
	const { limit, clock, playWhole } = setup(episodes(1));
	playWhole(600);
	limit.sleep();
	clock.now -= 24 * hourMs;
	assert.equal(limit.status(), 'asleep');
	clock.now += 2 * hourMs;
	assert.equal(limit.status(), 'asleep');
	clock.now += 1;
	assert.equal(limit.status(), 'awake');
});

test('oneMore() allows exactly one more episode, however early the trip ended', () => {
	const { limit, watch, playWhole } = setup(episodes(3));
	playWhole(600);
	limit.sleep();
	limit.oneMore();
	limit.oneMore();
	assert.equal(limit.status(), 'awake');
	limit.started(ep(600));
	watch(60);
	limit.left(0.1);
	playWhole(75 * 60);
	assert.equal(limit.mayStart(ep(600)), false);
	assert.equal(limit.status(), 'asleep');

	// It is for a sleeping app: a running trip keeps its own limit.
	const running = setup(episodes(3));
	running.playWhole(600);
	running.limit.oneMore();
	running.playWhole(600);
	assert.equal(running.limit.mayStart(ep(600)), true);
});

test('reset() makes the next episode the first of a new trip', () => {
	const { limit, playWhole } = setup(minutes(15));
	limit.setCode('1234');
	playWhole(10 * 60);
	limit.reset();
	playWhole(75 * 60);
	limit.sleep();
	limit.reset();
	assert.equal(limit.status(), 'awake');
	playWhole(75 * 60);
	assert.equal(limit.mayStart(ep(60)), false);
	assert.deepEqual(plain(limit.getSettings()), minutes(15));
	assert.equal(limit.checkCode('1234'), true);
});

test('asking at the start: before each trip, not during one', () => {
	const { limit, clock, playWhole } = setup(episodes(1, true));
	assert.equal(limit.needsStart(), true);
	playWhole(600);
	assert.equal(limit.needsStart(), false);
	limit.sleep();
	assert.equal(limit.needsStart(), false);
	clock.now += 2 * hourMs + 1;
	assert.equal(limit.needsStart(), true);
	assert.equal(setup(episodes(1)).limit.needsStart(), false);
});

test('asking at the start with no limit keeps a trip that never ends', () => {
	const storage = fakeStorage();
	const { limit, clock, playWhole } = setup(none(true), storage);
	assert.equal(limit.status(), 'awake');
	assert.equal(limit.needsStart(), true);
	for (let i = 0; i < 20; i += 1) {
		playWhole(1200);
		assert.equal(limit.needsStart(), false);
	}
	limit.sleep();
	assert.equal(limit.status(), 'awake');
	assert.equal(limit.getTrip().total, undefined);
	assert.equal(JSON.parse(storage.items.get('bs:viewing:limit')!).trip.scene, undefined);
	clock.now += 2 * hourMs + 1;
	assert.equal(limit.needsStart(), true);
});

test('changing the settings keeps the trip, and removing the limit wakes the app', () => {
	const { limit, playWhole } = setup(episodes(1));
	playWhole(600);
	assert.equal(limit.mayStart(ep(600)), false);
	limit.setSettings(episodes(2));
	assert.equal(limit.mayStart(ep(600)), true);
	limit.sleep();
	limit.setSettings(episodes(12));
	assert.equal(limit.status(), 'asleep');
	limit.setSettings(none(true));
	assert.equal(limit.status(), 'awake');
	limit.setSettings(none());
	assert.equal(limit.status(), 'off');
	// The old trip is gone.
	limit.setSettings(episodes(1));
	assert.equal(limit.mayStart(ep(600)), true);
});

test('the start choices stop at the last playable episode and skip impossible minute budgets', () => {
	const { limit } = setup();
	const show = { episodes: [600, 1508, 873, 1090, 945, 120, 600].map(ep) };
	show.episodes[5].mediaId = '';
	const start = show.episodes[1];
	assert.deepEqual(plain(limit.choices(episodes(6), show, start)), {
		initial: { unit: 'episodes', amount: 4 },
		episodes: [1, 2, 3, 4],
		minutes: [30, 45, 60]
	});
	assert.deepEqual(plain(limit.choices(minutes(15), show, start).initial), {
		unit: 'episodes',
		amount: 1
	});
	assert.deepEqual(plain(limit.choices(minutes(90), show, start).initial), {
		unit: 'episodes',
		amount: 4
	});
	assert.equal(limit.choices(episodes(6)).episodes.length, 12);
	assert.equal(limit.choices(minutes(90)).minutes.length, 7);
});

test('equivalent minute presets share a button, including at the grace boundary', () => {
	const { limit } = setup();
	const show = { episodes: [ep(1200), ep(2100), ep(1200)] };
	const choices = limit.choices(minutes(45), show, show.episodes[0]);
	assert.deepEqual(plain(choices.minutes), [15, 60]);
	assert.deepEqual(plain(choices.initial), { unit: 'minutes', amount: 15 });
	assert.deepEqual(plain(limit.choices(minutes(15), show, show.episodes[2]).minutes), []);
});

test('a short show hides the minute row unless it needs a preset to finish more than twelve clips', () => {
	const { limit } = setup();
	const show = { episodes: Array.from({ length: 13 }, () => ep(30)) };
	assert.deepEqual(plain(limit.choices(minutes(30), show, show.episodes[1]).minutes), []);
	const choices = limit.choices(minutes(30), show, show.episodes[0]);
	assert.deepEqual(plain(choices.minutes), [15]);
	assert.deepEqual(plain(choices.initial), { unit: 'minutes', amount: 15 });
});

test('preview includes only consecutive playable episodes and estimates unknown lengths', () => {
	const { limit } = setup();
	const show = { episodes: [600, 300, undefined, 900, 60].map(ep) };
	const [first, second, , last] = show.episodes;
	const plan = limit.preview(show, first, minutes(30));
	assert.deepEqual(plain(plan.episodes), plain(show.episodes.slice(0, 4)));
	assert.equal(plan.seconds, 2100);
	assert.equal(plan.estimated, true);
	assert.equal(limit.preview(show, last, episodes(6)).episodes.length, 2);
	assert.equal(limit.preview(show, second, none()).episodes.length, 4);
	const unknown = { episodes: [ep(), ep(), ep(), ep()] };
	assert.equal(limit.preview(unknown, unknown.episodes[0], minutes(30)).episodes.length, 3);
	show.episodes[2].mediaId = '';
	assert.equal(limit.preview(show, first, episodes(6)).episodes.length, 2);
	assert.equal(limit.getTrip(), null);
});

test('a saved plan survives a reload, inserted episodes and skipped playback time', () => {
	const storage = fakeStorage();
	const { limit } = setup(minutes(15), storage);
	const show = { episodes: [ep(600), ep(600), ep(60)] };
	const [first, second] = show.episodes;
	limit.started(first, show);
	assert.equal(limit.getTrip().total, 2);
	limit.ended(600);
	show.episodes.splice(1, 0, ep(30));
	const reloaded = setup(undefined, storage).limit;
	assert.equal(reloaded.nextEpisode(show, first).id, second.id);
	reloaded.started(second, show);
	assert.equal(reloaded.getTrip().total, 2);
	reloaded.ended(600);
	assert.equal(reloaded.nextEpisode(show, second), null);
	reloaded.sleep();
	reloaded.oneMore();
	reloaded.started(first, show);
	assert.equal(reloaded.getTrip().total, 3);
	reloaded.ended(600);
	assert.equal(reloaded.status(), 'asleep');
});

test('a reload keeps the promised steps when a rewind has used up their time', () => {
	const storage = fakeStorage();
	const { limit, clock, watch } = setup(minutes(30), storage);
	const show = { episodes: [ep(660), ep(660), ep(660)] };
	const [first, second] = show.episodes;
	limit.started(first, show);
	// Fourteen minutes of an eleven-minute episode.
	watch(840);
	limit.ended(660);
	const reloaded = setup(undefined, storage);
	reloaded.clock.now = clock.now;
	// Planning again from here would find room for one more, not two.
	reloaded.limit.started(second, show);
	assert.equal(reloaded.limit.getTrip().total, 3);
});

test('a used-up plan refuses another episode that the limit alone would allow', () => {
	// Six allowed, but the show had two left when the trip began.
	const counted = setup(episodes(6));
	const short = { episodes: [ep(300), ep(300)] };
	counted.limit.started(short.episodes[0], short);
	counted.watch(300);
	counted.limit.ended(300);
	counted.limit.started(short.episodes[1], short);
	counted.watch(160);
	counted.limit.left(160 / 300);
	assert.equal(counted.limit.getTrip().episodes, 2);
	assert.equal(counted.limit.mayStart(ep(60)), false);
	// The viewer can still browse. Sleep comes with the next attempt to play.
	assert.equal(counted.limit.status(), 'awake');

	// Three eleven-minute episodes fill 30 minutes, with time on the clock for a short fourth.
	const timed = setup(minutes(30));
	const show = { episodes: [ep(660), ep(660), ep(660), ep(60)] };
	const [first, second, third, fourth] = show.episodes;
	timed.limit.started(first, show);
	for (const [episode, next] of [
		[first, second],
		[second, third]
	]) {
		timed.watch(660);
		timed.limit.ended(660);
		assert.equal(timed.limit.nextEpisode(show, episode).id, next.id);
		timed.limit.started(next, show);
	}
	timed.watch(340);
	timed.limit.left(340 / 660);
	assert.equal(timed.limit.mayStart(fourth), false);
});

test('resuming after a two-hour pause plans the remaining steps before the first interlude', () => {
	const { limit, clock, watch } = setup(episodes(6));
	const show = { episodes: [ep(300), ep(300), ep(300)] };
	const [first, second] = show.episodes;
	limit.started(first, show);
	watch(30);
	clock.now += 3 * hourMs;
	watch(270);
	limit.ended(300);
	assert.equal(limit.nextEpisode(show, first).id, second.id);
	assert.equal(limit.getTrip().total, 3);
});

test('a missing planned video ends the trip instead of silently substituting another', () => {
	const { limit } = setup(episodes(3));
	const show = { episodes: [ep(300), ep(300), ep(300)] };
	const [first, second] = show.episodes;
	limit.started(first, show);
	limit.ended(300);
	second.mediaId = '';
	assert.equal(limit.nextEpisode(show, first), null);
	limit.sleep();
	assert.equal(limit.status(), 'asleep');
});

test('switching shows cannot add steps, but a parent can change the limit', () => {
	const { limit } = setup(episodes(6));
	const show = { episodes: [ep(300), ep(300)] };
	const other = { episodes: [ep(60), ep(60), ep(60)] };
	limit.started(show.episodes[0], show);
	limit.ended(300);
	limit.started(other.episodes[0], other);
	assert.equal(limit.getTrip().total, 2);
	limit.setSettings(episodes(4));
	limit.started(other.episodes[0], other);
	assert.equal(limit.getTrip().total, 4);
});

test('with nothing set, nothing is limited or stored', () => {
	const storage = fakeStorage();
	const { limit, context, events, playWhole } = setup(undefined, storage);
	assert.equal(limit.status(), 'off');
	assert.equal(limit.needsStart(), false);
	for (let i = 0; i < 5; i += 1) {
		playWhole(4500);
	}
	const show = { episodes: [ep(600), ep(600)] };
	limit.started(show.episodes[0], show);
	assert.equal(limit.nextEpisode(show, show.episodes[0]).id, show.episodes[1].id);
	limit.left(0.9);
	limit.sleep();
	limit.oneMore();
	limit.reset();
	assert.equal(limit.status(), 'off');
	assert.equal(storage.writes, 0);
	assert.deepEqual(events, []);
	assert.equal(context.limit, 'off');
});

test('the settings view follows start, sleep, reset and the end of a rest', () => {
	const { limit, clock, playWhole } = setup(episodes(1));
	const phases: string[] = [];
	limit.view.subscribe(({ phase }: { phase: string }) => {
		if (phase !== phases.at(-1)) phases.push(phase);
	});
	playWhole(600);
	limit.sleep();
	limit.reset();
	playWhole(600);
	clock.now += 2 * hourMs + 1;
	assert.equal(limit.getTrip(), null);
	assert.deepEqual(phases, ['ready', 'watching', 'asleep', 'ready', 'watching', 'ready']);
});

test('getTrip() gives the scene, the count and whether anything has played', () => {
	const { limit, clock, watch } = setup(episodes(1));
	const trip = () => plain(limit.getTrip());
	const scenery = { background: 1, flowers: 1 };
	assert.equal(limit.getTrip(), null);
	limit.started(ep(600));
	assert.deepEqual(trip(), { scene: 'puffin', scenery, episodes: 0, isNew: true });
	watch(5);
	assert.deepEqual(trip(), { scene: 'puffin', scenery, episodes: 0, isNew: false });
	limit.ended(600);
	limit.sleep();
	assert.deepEqual(trip(), { scene: 'puffin', scenery, episodes: 1, isNew: false, asleepMs: 0 });
	clock.now += 2 * hourMs + 1;
	assert.equal(limit.getTrip(), null);

	const unlimited = setup(none(true)).limit;
	unlimited.started(ep(600));
	assert.equal(unlimited.getTrip().scene, undefined);
	assert.equal(unlimited.getTrip().total, undefined);
});

test('knows how long the app has been asleep, however the trip ended', () => {
	const storage = fakeStorage();
	const { limit, clock, watch, playWhole } = setup(episodes(3), storage);
	const asleepMs = () => limit.getTrip().asleepMs;
	playWhole(600);
	assert.equal(asleepMs(), undefined);
	// Put to sleep by a parent, long after the last episode.
	clock.now += hourMs;
	limit.sleep();
	assert.equal(asleepMs(), 0);
	clock.now += minuteMs;
	limit.sleep();
	assert.equal(asleepMs(), minuteMs);

	// One more, which ends the trip again when it ends or is left.
	for (const end of [() => limit.ended(600), () => limit.left(0.9)]) {
		limit.oneMore();
		assert.equal(asleepMs(), undefined);
		assert.equal(JSON.parse(storage.items.get('bs:viewing:limit')!).trip.asleepAt, undefined);
		limit.started(ep(600));
		watch(500);
		end();
		assert.equal(limit.status(), 'asleep');
		assert.equal(asleepMs(), 0);
		clock.now += minuteMs;
		assert.equal(asleepMs(), minuteMs);
	}

	// Set back: it starts again from now, not from a time to come.
	clock.now -= hourMs;
	assert.equal(asleepMs(), 0);
	clock.now += minuteMs;
	assert.equal(asleepMs(), minuteMs);
});

test('a sleeping trip stored without its time has slept since the last playing', () => {
	const now = 1_798_380_000_000;
	const trip = { scene: 'puffin', episodes: 1, lastPlayedAt: now - hourMs, asleep: true };
	const { limit } = setup(undefined, fakeStorage({ ...episodes(1), trip }));
	assert.equal(limit.getTrip().asleepMs, hourMs);
});

test('each trip gets a random scene, never the same twice in a row', () => {
	const storage = fakeStorage();
	const { limit } = setup(episodes(1), storage);
	const stored = () => JSON.parse(storage.items.get('bs:viewing:limit')!);
	const next = (random: number): string => {
		limit.random = () => random;
		limit.reset();
		limit.started(ep(600));
		return limit.getTrip().scene;
	};
	const seen = new Set<string>();
	let last = '';
	// Walk down the choices after two repeated low draws, skipping the previous story.
	for (const random of [0, 0, 0, 0.999, 0.88, 0.7, 0.55, 0.4, 0.2]) {
		const scene = next(random);
		assert.notEqual(scene, last);
		assert.equal(stored().lastScene, scene);
		seen.add(scene);
		last = scene;
	}
	assert.deepEqual([...seen].sort(), [
		'collie',
		'fish',
		'fulmar',
		'hare',
		'lamb',
		'puffin',
		'seal'
	]);

	// The trip keeps its scene, asleep too.
	limit.random = () => 0.999;
	limit.ended(600);
	limit.sleep();
	assert.equal(limit.getTrip().scene, last);
});

test('the animal promised on the start screen is the one the next trip gets', () => {
	const storage = fakeStorage({ ...episodes(1, true), lastScene: 'puffin' });
	const { limit } = setup(undefined, storage);
	// The first story is the last trip's, so the draw skips it.
	assert.equal(limit.nextScene(), 'lamb');
	limit.random = () => 0.999;
	assert.equal(limit.nextScene(), 'lamb');

	// A reload and another tab keep the promise.
	const again = setup(undefined, storage).limit;
	again.random = () => 0.5;
	assert.equal(again.nextScene(), 'lamb');
	assert.equal(again.getTrip(), null);
	again.started(ep(600));
	assert.equal(again.getTrip().scene, 'lamb');
	assert.deepEqual(plain(again.getTrip().scenery), { background: 3, flowers: 3 });

	// The trip used it up. The next promise is a new draw.
	again.reset();
	assert.equal(again.nextScene(), 'fulmar');
});

test('a promised animal survives a failed save, and a retired story is drawn again', () => {
	const full = fakeStorage(episodes(1, true));
	full.setItem = () => {
		throw new Error('full');
	};
	const { limit } = setup(undefined, full);
	limit.random = () => 0.999;
	assert.equal(limit.nextScene(), 'collie');
	limit.random = () => 0;
	assert.equal(limit.nextScene(), 'collie');

	const retired = setup(undefined, fakeStorage({ ...episodes(1, true), nextScene: 'whale' }));
	assert.equal(retired.limit.nextScene(), 'puffin');
});

test('the shore and flowers are drawn separately and stay through reload and sleep', () => {
	const storage = fakeStorage();
	const { limit, playWhole } = setup(episodes(2), storage);
	const draws = [0.9, 0.99, 0.27];
	limit.random = () => draws.shift() ?? 0;
	playWhole(600);
	const first = limit.getTrip();
	assert.equal(first.scene, 'collie');
	assert.deepEqual(plain(first.scenery), { background: 4, flowers: 2 });
	const again = setup(undefined, storage).limit;
	again.sleep();
	assert.deepEqual(plain(again.getTrip().scenery), { background: 4, flowers: 2 });
	again.reset();
	again.random = () => 0.6;
	again.started(ep(600));
	assert.deepEqual(plain(again.getTrip().scenery), { background: 3, flowers: 3 });
});

test('old trips keep their view and invalid choices fall back independently', () => {
	for (const scenery of [
		undefined,
		{ background: 0, flowers: 9 },
		{ background: 1.5, flowers: '3' },
		{ background: 2, flowers: null }
	]) {
		const storage = fakeStorage({
			...episodes(1),
			trip: { scene: 'lamb', lastPlayedAt: 1_798_380_000_000, scenery }
		});
		const { limit } = setup(undefined, storage);
		assert.deepEqual(plain(limit.getTrip().scenery), {
			background: scenery?.background === 2 ? 2 : 1,
			flowers: 1
		});
	}
});

test('a stored trip keeps its scene, and one without gets one that stays', () => {
	const trip = { episodes: 1, lastPlayedAt: 1_798_380_000_000, asleep: true };
	const stored = (scene?: string) =>
		fakeStorage({ ...episodes(1), lastScene: 'puffin', trip: { ...trip, scene } });
	for (const scene of ['puffin', 'unknown']) {
		const { limit } = setup(undefined, stored(scene));
		limit.random = () => 0.999;
		assert.equal(limit.getTrip().scene, scene);
	}

	const storage = stored();
	const { limit } = setup(undefined, storage);
	const { scene } = limit.getTrip();
	assert.ok(['fish', 'lamb', 'seal', 'fulmar', 'hare', 'collie'].includes(scene));
	for (const random of [0, 0.999]) {
		limit.random = () => random;
		assert.equal(limit.getTrip().scene, scene);
	}
	assert.equal(JSON.parse(storage.items.get('bs:viewing:limit')!).trip.scene, scene);
});

test('failed writes leave the next trip prompt and the saved code intact', () => {
	const storage = fakeStorage({ unit: 'episodes', amount: 1, askAtStart: true });
	const save = storage.setItem;
	const { limit } = setup(undefined, storage);
	storage.setItem = () => {
		throw new Error('full');
	};
	assert.equal(limit.needsStart(), true);
	assert.equal(limit.setCode('1234'), false);
	assert.equal(limit.hasCode(), false);
	assert.equal(limit.needsStart(), true);
	assert.equal(limit.setSettings(episodes(2, true)), false);
	assert.equal(limit.started(ep(600)), false);
	assert.equal(limit.needsStart(), true);

	storage.setItem = save;
	limit.setSettings(episodes(2, true));
	assert.equal(limit.needsStart(), true);
});

test('the code', () => {
	const { limit } = setup();
	assert.equal(limit.hasCode(), false);
	assert.equal(limit.checkCode(undefined), false);
	limit.setCode('0123');
	assert.equal(limit.hasCode(), true);
	assert.equal(limit.checkCode('0123'), true);
	assert.equal(limit.checkCode('0124'), false);
});

test('the stored format, which a reload picks up', () => {
	const storage = fakeStorage();
	const { limit, clock, context, events, playWhole } = setup(minutes(30), storage);
	limit.setCode('1234');
	playWhole(645);

	assert.deepEqual(JSON.parse(storage.items.get('bs:viewing:limit')!), {
		unit: 'minutes',
		amount: 30,
		askAtStart: false,
		code: '1234',
		lastScene: 'puffin',
		trip: {
			scene: 'puffin',
			scenery: { background: 1, flowers: 1 },
			episodes: 1,
			playedSeconds: 645,
			lastPlayedAt: clock.now,
			lastDurationSec: 645,
			extraEpisodes: 0,
			asleep: false
		}
	});
	assert.equal(context.limit, '30 minutes');
	assert.ok(events.some((text) => text.startsWith('Limit: trip started')));

	const reloaded = setup(undefined, storage);
	assert.equal(reloaded.context.limit, '30 minutes');
	reloaded.clock.now = clock.now;
	assert.equal(reloaded.limit.mayStart(ep(24 * 60)), true);
	assert.equal(reloaded.limit.mayStart(ep(25 * 60)), false);
});

test('played() writes at most every ten seconds, without losing time', () => {
	const storage = fakeStorage();
	const { limit, watch } = setup(minutes(15), storage);
	limit.started(ep(1200));
	const before = storage.writes;
	for (let i = 0; i < 236; i += 1) {
		watch(0.25);
	}
	assert.equal(storage.writes - before, 5);
	// 59 seconds have played, 9 of them not written yet.
	assert.equal(limit.mayStart(ep(20 * 60 - 59)), true);
	assert.equal(limit.mayStart(ep(20 * 60 - 58)), false);
	limit.left(0.1);
	assert.equal(JSON.parse(storage.items.get('bs:viewing:limit')!).trip.playedSeconds, 59);
});

test('survives broken or unavailable storage, as if no limit were set', () => {
	const denied = () => {
		throw new Error('denied');
	};
	const broken = [
		fakeStorage('{not json'),
		fakeStorage('null'),
		fakeStorage({ unit: 'episodes', amount: 'x', askAtStart: 1, code: 12, trip: 3 }),
		{ getItem: denied, setItem: denied },
		{ getItem: () => null, setItem: denied }
	];
	for (const storage of broken) {
		const { limit, playWhole } = setup(undefined, storage);
		assert.equal(limit.status(), 'off');
		assert.equal(limit.hasCode(), false);
		playWhole(4500);
		playWhole(4500);
	}

	const { limit, errors, watch } = setup(episodes(1), { getItem: denied, setItem: denied });
	limit.setCode('1234');
	watch(60);
	watch(60);
	assert.equal(limit.status(), 'off');
	// Once each: playing asks all the time.
	assert.deepEqual(errors, [
		'Could not read viewing:limit from storage.',
		'Could not save viewing:limit to storage.'
	]);
});

test('the trip rules can replay a queue without storage, a clock or changes to earlier snapshots', () => {
	const { tripRules: rules } = loadRuntime(['core/trip-rules.js']).BS;
	const ready = episodes(2);
	const playing = rules.transition(ready, { type: 'start', queue: ['1', '2'] }, 1000);
	const first = rules.transition(playing, { type: 'ended', duration: 10 }, 11000);
	const asleep = rules.transition(first, { type: 'sleep' }, 12000);
	assert.deepEqual([none(), ready, playing, asleep].map(rules.phase), [
		'off',
		'ready',
		'watching',
		'asleep'
	]);
	assert.deepEqual(plain(playing.trip.queue), ['1', '2']);
	assert.deepEqual(plain(first.trip.queue), ['2']);
	assert.equal(asleep.trip.queue, undefined);
	assert.deepEqual(
		plain(rules.transition(playing, { type: 'ended', duration: 10 }, 11000)),
		plain(first)
	);
});

test('progress and autoplay share one storage read and failed settings stay out of the view', () => {
	const storage = fakeStorage();
	let reads = 0;
	const read = storage.getItem;
	storage.getItem = (key) => {
		reads++;
		return read(key);
	};
	const { limit, watch } = setup(episodes(2), storage);
	const show = { episodes: [ep(10), ep(10)] };
	limit.started(show.episodes[0], show);
	for (let i = 0; i < 40; i++) watch(0.25);
	limit.ended(10);
	assert.equal(limit.nextEpisode(show, show.episodes[0]), show.episodes[1]);
	assert.equal(reads, 1);
	storage.setItem = () => {
		throw new Error('full');
	};
	limit.setSettings(none());
	assert.deepEqual(plain(limit.view.val), { settings: episodes(2), phase: 'watching' });
});

test('the next successful save includes progress from a failed checkpoint', () => {
	const storage = fakeStorage();
	const { limit, watch } = setup(minutes(15), storage);
	limit.started(ep(600));
	const write = storage.setItem;
	storage.setItem = () => {
		throw new Error('full');
	};
	watch(10);
	storage.setItem = write;
	watch(2);
	limit.left(0.02);
	assert.equal(JSON.parse(storage.items.get('bs:viewing:limit')!).trip.playedSeconds, 12);
});
