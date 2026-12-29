// The API after the plain scripts in index.html have registered their parts.
// Both tsc projects read this file. Nothing here is loaded by the browser.
import type * as Pixi from 'pixi.js';
import type * as Catalogue from '../shared-types.js';

declare global {
	type Show = Catalogue.Show;
	type ShowId = Catalogue.ShowId;
	type EpisodeId = Catalogue.EpisodeId;
	type MediaId = Catalogue.MediaId;
	// A parser returns null on failure. An optional field can yield undefined.
	type Schema<T> = (value: unknown, issues?: string[], path?: string) => T | null;
	type Parsed<S extends Record<string, Schema<unknown>>> = {
		[K in keyof S]: Exclude<ReturnType<S[K]>, null>;
	};
	type StoredValues = Parsed<ReturnType<typeof createBSStorageSchemas>>;
	type ThemeId = StoredValues['display:theme']['id'];
	type StoreKey = keyof StoredValues;
	type ReporterStorageKey = 'bs:errors:reporterId';
	type DemoParams = Decoded<'demo'>;
	type Episode = Catalogue.Episode;

	interface Window {
		BS: typeof BS;
		PIXI: typeof Pixi;
	}

	// Keep the page's decisions out of components, even through a local alias.
	type ComponentBS = Pick<
		App,
		| 'components'
		| 'html'
		| 'state'
		| 'derive'
		| 'batch'
		| 'each'
		| 'createScope'
		| 'dom'
		| 'input'
		| 'logError'
		| 'logEvent'
		| 'setErrorContext'
	>;
	type PlayerBS = ComponentBS & Pick<App, 'playback'>;
	type SceneBS = ComponentBS & Pick<App, 'scene' | 'stories' | 'audio' | 'sleepSound'>;

	interface Readable<T> {
		readonly val: T;
		subscribe: (apply: (value: T) => void) => Cleanup;
	}
	interface State<T> extends Readable<T> {
		val: T;
	}
	type Binding<T> = Readable<T> | (() => T);
	type HtmlList = { mount: (parent: Node) => void };
	type HtmlChild =
		Node | string | number | null | Binding<string | number | null> | HtmlList | HtmlChild[];
	type HtmlTag<K extends keyof HTMLElementTagNameMap> = (
		first?: HtmlProps<HTMLElementTagNameMap[K]> | HtmlChild,
		...children: HtmlChild[]
	) => HTMLElementTagNameMap[K];
	type IconName =
		| 'back'
		| 'lock'
		| 'fullscreen'
		| 'episodes'
		| 'play'
		| 'pause'
		| 'frame'
		| 'replay'
		| 'palette'
		| 'scenery'
		| 'guides'
		| 'sound'
		| 'muted'
		| 'more'
		| 'moon'
		| 'zzz';
}

// Only expose properties the UI needs. In particular, HTML setters and
// methods are never valid inputs. Native DOM types supply the value types.
type HtmlProperty =
	| 'className'
	| 'id'
	| 'title'
	| 'hidden'
	| 'tabIndex'
	| 'onclick'
	| 'onkeydown'
	| 'src'
	| 'alt'
	| 'htmlFor'
	| 'value'
	| 'selected'
	| 'disabled'
	| 'controls'
	| 'autoplay'
	| 'preload';

type Properties<E> = Pick<E, keyof E & HtmlProperty> & {
	role?: 'alert' | 'status' | 'group' | 'img';
	'aria-label'?: string;
	'aria-disabled'?: boolean;
	'aria-live'?: 'polite';
	'aria-hidden'?: boolean;
	'aria-pressed'?: boolean;
	'aria-expanded'?: boolean;
	'aria-controls'?: string;
};

type HtmlProps<E> = {
	[K in keyof Properties<E>]?: K extends 'onclick' | 'onkeydown'
		? Properties<E>[K]
		: Properties<E>[K] | Binding<Properties<E>[K]>;
};

type TagName = (typeof BS.definitions.tags)[number];

type Loaded = (error: Error | null) => void;
type Cleanup = () => void;
type Render = (root: HTMLElement) => void;

type ScopeEvents = DocumentEventMap &
	WindowEventMap & {
		webkitfullscreenchange: Event;
		webkitfullscreenerror: Event;
	};

interface Scope {
	interval: (callback: Cleanup, ms: number) => void;
	timer: (callback: Cleanup) => (ms: number) => void;
	listen: <K extends keyof ScopeEvents>(
		target: Document | Window,
		type: K,
		handler: (event: ScopeEvents[K]) => void,
		capture?: boolean
	) => void;
	cleanup: (release: Cleanup) => void;
	destroy: Cleanup;
}

// Keep the key and value paired even when a caller has a union of keys.
type StoreWrite = { [K in StoreKey]: [key: K, value: StoredValues[K]] }[StoreKey];

export interface App {
	state: <T>(initial: T) => State<T>;
	batch: (update: Cleanup) => void;
	derive: <T>(compute: () => T) => Readable<T>;
	each: <T>(
		items: Readable<readonly T[]>,
		key: (item: T) => string | number,
		render: (item: Readable<T>) => HTMLElement | { element: HTMLElement; destroy?: Cleanup }
	) => HtmlList;
	createScope: () => Scope;
	createViewingSession: (
		show: Show,
		episode: Episode,
		selection?: StartSelection
	) => ViewingSession;
	start: () => void;
	logError: (message: string, error: unknown) => void;
	logEvent: (text: string) => void;
	setErrorContext: (name: string, value: string) => void;
	errors: {
		report: (message: string, error: unknown, uncaught?: boolean) => void;
		note: (text: string) => void;
		setContext: (name: string, value: string) => void;
	};
	boot: { showLoading: () => void; showError: (retry: () => void) => void; hide: () => void };
	http: {
		getJson: (
			url: string,
			callback: (error: Error | null, result?: unknown) => void,
			timeoutMs?: number
		) => void;
	};
	data: {
		loadShowsTimeoutMs: number;
		load: (callback: Loaded) => void;
		getShows: () => Show[];
		getShow: (id: ShowId) => Show | undefined;
		getEpisode: (show: Show, id: EpisodeId) => Episode | undefined;
		getNextEpisode: (show: Show, episode: Episode) => Episode | undefined;
		playlistUrl: (mediaId: MediaId) => string;
	};
	schema: {
		string: () => Schema<string>;
		number: () => Schema<number>;
		boolean: () => Schema<boolean>;
		picklist: <const T extends readonly (string | number)[]>(choices: T) => Schema<T[number]>;
		object: <S extends Record<string, Schema<unknown>>>(shape: S) => Schema<Parsed<S>>;
		array: <T>(item: Schema<T>, mode?: 'skipInvalid') => Schema<T[]>;
		record: <T>(item: Schema<T>, mode?: 'skipInvalid') => Schema<Record<string, T>>;
		optional: <T>(parse: Schema<T>) => Schema<T | undefined>;
		fallback: <T>(parse: Schema<T>, fallback: NoInfer<T>) => Schema<T>;
		check: <T>(parse: Schema<T>, expected: string, test: (value: T) => boolean) => Schema<T>;
		transform: <T, U>(
			parse: Schema<T>,
			convert: (value: T, report: (field: keyof T & string, expected: string) => void) => U
		) => Schema<U>;
	};
	storage: {
		onChange: (key: StoreKey, refresh: Cleanup) => void;
		read: <K extends StoreKey>(key: K) => StoredValues[K];
		write: (...args: StoreWrite) => boolean;
	};
	watched: {
		setWatched: (show: Show, episode: Episode) => boolean;
		isWatched: (show: Show, episode: Episode) => boolean;
		clearWatched: (show: Show) => boolean;
	};
	stories: () => { id: string; title: string }[];
	tripRules: {
		phase: (state: LimitState) => TripPhase;
		transition: (state: LimitState, event: LimitEvent, now: number) => LimitState;
		fits: (choice: LimitChoice, trip: Trip, duration: number | undefined) => boolean;
		isNew: (trip: Trip) => boolean;
		plan: (show: Show, episode: Episode, choice: LimitChoice, current?: Trip) => ViewingPlan;
		choices: App['limit']['choices'];
	};
	limit: {
		watchClock: () => Cleanup;
		view: Readable<{ settings: LimitSettings; phase: TripPhase }>;
		restMs: number;
		now: () => number;
		random: () => number;
		getSettings: () => LimitSettings;
		setSettings: (settings: LimitSettings) => boolean;
		status: () => 'off' | 'awake' | 'asleep';
		needsStart: () => boolean;
		nextScene: () => string;
		getTrip: () => TripProgress | null;
		mayStart: (episode: Episode) => boolean;
		choices: (usual: LimitChoice, show?: Show, episode?: Episode) => LimitChoices;
		preview: (show: Show, episode: Episode, choice: LimitChoice) => ViewingPlan;
		started: (episode: Episode, show?: Show, selection?: StartSelection) => boolean;
		nextEpisode: (show: Show, episode: Episode) => Episode | undefined | null;
		played: (seconds: number) => 'fresh' | 'continued';
		ended: (durationSec: number | undefined) => boolean;
		left: (fractionPlayed: number) => boolean;
		sleep: () => boolean;
		reset: () => boolean;
		oneMore: () => boolean;
		hasCode: () => boolean;
		checkCode: (code: string) => boolean;
		setCode: (code: string) => boolean;
	};
	whenAwake: (callback: () => void) => Cleanup;
	input: {
		hasTouch: () => boolean;
		current: () => InputMethod;
		onChange: (listener: (method: InputMethod) => void) => Cleanup;
		navigateButtons: (event: KeyboardEvent) => void;
		navigateToolbar: (event: KeyboardEvent) => void;
	};
	dom: {
		onRemove: (node: Node, cleanup: Cleanup) => void;
		dispose: (node: Node) => void;
		clear: (element: Element) => void;
		litClass: (lit: Readable<boolean>, classes?: string) => () => string;
		scope: (node: Node) => Scope;
		parts: (count: number) => string;
		setDuration: (element: HTMLElement, seconds: number) => void;
		setTitle: (...parts: string[]) => void;
	};
	html: { [K in TagName]: HtmlTag<K> } & {
		icon: (name: IconName, extraClass?: string) => SVGSVGElement;
		iconButton: (name: IconName, label: string, onclick?: () => void) => HTMLButtonElement;
	};
	createRouter: (options: RouterOptions) => Router;
	router: AppRouter;
	routes: RouteDefinition[];
	renderNotFound: RouterOptions['notFound'];
	theme: { current: Readable<ThemeId>; choose: (id: ThemeId) => boolean };
	pages: {
		themes: { render: Render; open: () => void };
		home: { render: Render; rememberShow: (show: Show) => void };
		show: {
			render: (root: HTMLElement, show: Show) => void;
			rememberEpisode: (show: Show, episode: Episode) => void;
		};
		start: { render: (root: HTMLElement, show: Show, episode: Episode) => Cleanup };
		episode: {
			render: (
				root: HTMLElement,
				show: Show,
				episode: Episode,
				selection?: StartSelection
			) => Cleanup;
		};
		sleep: { render: (root: HTMLElement) => Cleanup };
		parents: { render: Render; waitMs: number; open: () => void };
		notFound: { render: Render };
		demo: { render: (root: HTMLElement, params: DemoParams) => Cleanup };
	};
	components: {
		header: HeaderFactory;
		tile: TileFactory;
		grid: GridFactory;
		limitSelect: LimitSelectFactory;
		qualitySelect: QualitySelectFactory;
		player: PlayerFactory;
		scene: ((options: SceneOptions) => ScenePlayer) & { speed: number; dimAfterMs: number };
	};
	playback: {
		catchRejection: (result: unknown, onRejected: (error: unknown) => void) => boolean;
		fullscreen: (
			element: HTMLElement,
			video: HTMLVideoElement,
			overlay: HTMLElement,
			onChange?: (fullscreen: boolean) => void
		) => {
			enter: (expected: boolean) => void;
			exit: Cleanup;
			showControls: Cleanup;
			destroy: Cleanup;
		};
		monitor: (
			video: HTMLVideoElement,
			hls: HlsInstance | null
		) => {
			note: (event: Event) => void;
			describe: () => string;
			switched: (level: number) => void;
			picked: (index: number) => void;
			destroy: Cleanup;
		};
		stream: (video: HTMLVideoElement, callbacks: StreamCallbacks) => VideoStream;
	};
	audio: {
		open: (voiceLevel?: number, outsideLevel?: number) => SceneAudio;
		between: (from: number, to: number) => number;
		swell: (context: AudioContext, output: AudioNode, shape: Swell) => GainNode;
		noise: (
			context: AudioContext,
			output: AudioNode,
			noise: AudioBuffer,
			sound: NoiseShape
		) => void;
		load: (context: AudioContext, files: string[]) => void;
		sample: (
			context: AudioContext,
			output: AudioNode,
			file: string,
			at: number,
			volume: number,
			pitch: number
		) => boolean;
	};
	frameStats: () => {
		add: (elapsed: number) => void;
		read: () => { fps: number; p95: number | null; p99: number | null };
	};
	sceneBenchmark: (stage: HTMLElement, mix: BenchmarkMix, close: Cleanup) => Cleanup;
	reportSceneBenchmark: (
		report: SceneBenchmarkReport,
		done: (status: BenchmarkStatus) => void
	) => void;
	sceneQuality: (remember: boolean) => SceneQuality;
	reportSceneQuality: (report: SceneQualityReport) => void;
	sleepSound: { start: (night: string, session?: SceneAudio) => SleepSound };
	scene: Scene;
}

// The router splits paths on slashes. A segment starting with a colon
// needs a value, while each declared query parameter is optional.
type Route = (typeof BS.definitions.routes)[number];
type RouteName = Route['name'];
type Definition<K extends RouteName> = Extract<Route, { name: K }>;
type Segment<S> = S extends `:${infer Key}` ? Key : never;
type PathKeys<P> = P extends `${infer Head}/${infer Tail}`
	? Segment<Head> | PathKeys<Tail>
	: Segment<P>;
type PathParams<K extends RouteName> = PathKeys<Definition<K>['path']>;
type QueryParams<K extends RouteName> =
	Definition<K> extends { query: readonly (infer Q extends string)[] } ? Q : never;
type PathValue<P> = P extends 'show' ? ShowId : P extends 'id' ? EpisodeId : string;
type Decoded<K extends RouteName> = { [P in PathParams<K>]: PathValue<P> } & Partial<
	Record<QueryParams<K>, string>
>;
type Destination = {
	[K in RouteName]: [PathParams<K>] extends [never]
		? [name: K, params?: [QueryParams<K>] extends [never] ? undefined : Decoded<K>]
		: [name: K, params: Decoded<K>];
}[RouteName];
export type PageRenderers = {
	[K in RouteName]: (root: HTMLElement, params: Decoded<K>) => void | Cleanup;
};
type AppRouter = Pick<Router, 'start' | 'refresh'> & {
	href: (...args: Destination) => string;
	go: (...args: [...Destination, options?: GoOptions]) => void;
	back: (...args: Destination) => void;
	current: () =>
		| {
				[K in RouteName]: { name: K; params: Decoded<K>; back: Cleanup };
		  }[RouteName]
		| { name: null; params: Params; back: null }
		| null;
};

interface Router {
	start: () => void;
	href: (name: string, params?: Params) => string;
	go: (name: string, params?: Params, options?: GoOptions) => void;
	back: (name: string, params?: Params) => void;
	refresh: () => void;
	current: () => { name: string | null; params: Params; back: Cleanup | null } | null;
}

interface Scene {
	drawEye: DrawEye;
	flock: DrawFlock;
	locateCast: LocateCast;
	markerTrail: MarkerTrail;
	motion: SceneMotion;
	width: number;
	height: number;
	margin: number;
	maxSteps: number;
	journey: LayOutWay;
	sizeFor: (shown: number) => number;
	timeline: (total: number, timing: SceneTiming) => SceneTimeline;
	register: (id: string, definition: SceneDefinition) => void;
	stories: Record<string, SceneDefinition>;
	breathMs: number;
	direct: (
		stage: PixiStage,
		definition: SceneDefinition,
		story: SceneStory,
		timeline: SceneTimeline,
		total: number
	) => SceneDraw;
	stage: (canvas: HTMLCanvasElement, height: number, art?: TripArt) => PixiStage;
	overlays: (
		stage: PixiStage,
		bed: SceneBed
	) => (
		moment: SceneMoment,
		caption: string,
		anchors: SceneAnchors | undefined,
		ground: number,
		darkness: number
	) => void;
	landscape: (paint: Paint, background: number, setting: CoastSetting) => Landscape;
	flowers: (
		stage: PixiStage,
		flowers: number,
		setting: CoastSetting,
		meadow?: MeadowPieces
	) => void;
	coast: (stage: PixiStage, scenery: Scenery, setting: CoastSetting) => MeadowPieces | undefined;
	puffin: (stage: PixiStage, scale: number, catchFish: boolean) => Puffin;
	roost: (stage: PixiStage, touchdown: number) => Roost;
	yard: (stage: PixiStage, wall: Piece, baseY: number) => Yard;
	supper: (stage: PixiStage) => Supper;
	butterfly: (stage: PixiStage) => Butterfly;
	lamb: (stage: PixiStage, scale: number, baseY: number, stance: number) => Lamb;
	score: (
		story: SceneStory,
		timeline: SceneTimeline,
		total: number,
		from: number,
		to: number
	) => SceneCue[];
	track: (audio: SceneAudio, cues: SceneCue[], speed: number) => (time: number) => void;
	ambience: (audio: SceneAudio, night: string, duration: number) => (time: number) => void;
	paint: (scale: number, textures: PIXI.Texture[], sources?: TripArt['sources']) => Paint;
	coastalPieces: (paint: Paint, land: boolean) => { shore: CoastPieces; meadow?: MeadowPieces };
	sheepHead: (paint: Paint, colour: number) => { head: Piece; ear: Piece };
	sheepMouth: (stage: PixiStage) => SheepMouth;
	bleat: (ms: number, pitch: number) => number;
	lambPieces: (paint: Paint) => LambPieces;
}
