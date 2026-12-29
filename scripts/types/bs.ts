// The API after the plain scripts in index.html have registered their parts.
// Both tsc projects read this file. Nothing here is loaded by the browser.
import type * as Pixi from 'pixi.js';
import type * as Catalogue from '../shared-types.js';

declare global {
	type Show = Catalogue.Show;
	type Episode = Catalogue.Episode;

	interface Window {
		BS: App;
		PIXI: typeof Pixi;
	}

	// Keep the page's decisions out of components, even through a local alias.
	type ComponentBS = Pick<
		App,
		| 'components'
		| 'html'
		| 'state'
		| 'derive'
		| 'each'
		| 'createScope'
		| 'dom'
		| 'input'
		| 'logError'
		| 'logEvent'
		| 'setErrorContext'
	>;
	type SceneBS = ComponentBS & Pick<App, 'scene' | 'audio' | 'sleepSound'>;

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
		'back' | 'lock' | 'fullscreen' | 'play' | 'pause' | 'frame' | 'replay' | 'sleeping-lamb';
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

type TagName =
	| 'div'
	| 'span'
	| 'p'
	| 'h1'
	| 'h2'
	| 'section'
	| 'ol'
	| 'li'
	| 'img'
	| 'button'
	| 'label'
	| 'select'
	| 'option'
	| 'video'
	| 'canvas';

type Loaded = (error: Error | null) => void;
type Cleanup = () => void;
type Render = (root: HTMLElement) => void;

type ScopeEvents = DocumentEventMap &
	WindowEventMap & {
		webkitfullscreenchange: Event;
		webkitfullscreenerror: Event;
	};

interface Scope {
	listen: <K extends keyof ScopeEvents>(
		target: Document | Window,
		type: K,
		handler: (event: ScopeEvents[K]) => void,
		capture?: boolean
	) => void;
	cleanup: (release: Cleanup) => void;
	destroy: Cleanup;
}

interface App {
	state: <T>(initial: T) => State<T>;
	derive: <T>(compute: () => T) => Readable<T>;
	each: <T>(
		items: Readable<readonly T[]>,
		key: (item: T) => string | number,
		render: (item: Readable<T>) => HTMLElement | { element: HTMLElement; destroy?: Cleanup }
	) => HtmlList;
	createScope: () => Scope;
	createViewingSession: (show: Show, episode: Episode) => ViewingSession;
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
		getShow: (title: string) => Show | undefined;
		getEpisode: (show: Show, id: string) => Episode | undefined;
		getNextEpisode: (show: Show, episode: Episode) => Episode | undefined;
		playlistUrl: (mediaId: string) => string;
	};
	storage: {
		read: (key: string) => Record<string, unknown>;
		write: (key: string, value: object) => boolean;
	};
	watched: {
		setWatched: (show: Show, episode: Episode) => void;
		isWatched: (show: Show, episode: Episode) => boolean;
		clearWatched: (show: Show) => void;
	};
	limit: {
		restMs: number;
		now: () => number;
		random: () => number;
		getSettings: () => LimitSettings;
		setSettings: (settings: LimitSettings) => void;
		status: () => 'off' | 'awake' | 'asleep';
		needsStart: () => boolean;
		hasTrip: () => boolean;
		getTrip: () => TripProgress | null;
		mayStart: (episode: Episode) => boolean;
		choices: (usual: LimitChoice, show?: Show, episode?: Episode) => LimitChoices;
		preview: (show: Show, episode: Episode, choice: LimitChoice) => ViewingPlan;
		started: (episode: Episode, show?: Show, preview?: ViewingPlan) => void;
		nextEpisode: (show: Show, episode: Episode) => Episode | undefined | null;
		played: (seconds: number) => void;
		ended: (durationSec: number | undefined) => void;
		left: (fractionPlayed: number) => void;
		sleep: () => void;
		reset: () => void;
		oneMore: () => void;
		hasCode: () => boolean;
		checkCode: (code: string) => boolean;
		setCode: (code: string) => void;
	};
	whenAwake: (callback: () => void) => Cleanup;
	input: {
		hasTouch: () => boolean;
		current: () => InputMethod;
		onChange: (listener: (method: InputMethod) => void) => Cleanup;
		navigateButtons: (event: KeyboardEvent) => void;
	};
	dom: {
		onRemove: (node: Node, cleanup: Cleanup) => void;
		dispose: (node: Node) => void;
		clear: (element: Element) => void;
		setLit: (button: Element, lit: boolean) => void;
		setDuration: (element: HTMLElement, seconds: number) => void;
		setTitle: (...parts: string[]) => void;
	};
	html: { [K in TagName]: HtmlTag<K> } & {
		icon: (name: IconName, extraClass?: string) => SVGSVGElement;
		iconButton: (name: IconName, label: string, onclick?: () => void) => HTMLButtonElement;
	};
	createRouter: (options: RouterOptions) => Router;
	router: Router;
	routes: RouteDefinition[];
	renderNotFound: RouterOptions['notFound'];
	pages: {
		home: { render: Render; rememberShow: (show: Show) => void };
		show: {
			render: (root: HTMLElement, show: Show) => void;
			rememberEpisode: (show: Show, episode: Episode) => void;
		};
		start: { render: (root: HTMLElement, show: Show, episode: Episode) => void };
		episode: { render: (root: HTMLElement, show: Show, episode: Episode) => Cleanup };
		sleep: { render: (root: HTMLElement) => Cleanup };
		parents: { render: (root: HTMLElement) => Cleanup; waitMs: number; open: () => void };
		notFound: { render: Render };
		demo: { render: (root: HTMLElement, params: Params) => Cleanup };
	};
	components: {
		tile: TileFactory;
		grid: GridFactory;
		limitSelect: LimitSelectFactory;
		qualitySelect: QualitySelectFactory;
		player: PlayerFactory;
		scene: ((options: SceneOptions) => ScenePlayer) & { speed: number; dimAfterMs: number };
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
	sceneQuality: (remember: boolean) => SceneQuality;
	reportSceneQuality: (report: SceneQualityReport) => void;
	sleepSound: { start: (night: string, session?: SceneAudio) => SleepSound };
	scene: Scene;
}

interface Router {
	start: () => void;
	href: (name: string, params?: Params) => string;
	go: (name: string, params?: Params, options?: GoOptions) => void;
	back: (name: string, params?: Params) => void;
	refresh: () => void;
	current: () => { name: string | null; params: Params } | null;
}

interface Scene {
	motion: SceneMotion;
	width: number;
	height: number;
	margin: number;
	maxSteps: number;
	journey: LayOutWay;
	sizeFor: (shown: number) => number;
	timeline: (total: number, timing: SceneTiming) => SceneTimeline;
	stories: Record<string, SceneDefinition>;
	breathMs: number;
	direct: (
		stage: PixiStage,
		definition: SceneDefinition,
		story: SceneStory,
		timeline: SceneTimeline,
		total: number
	) => SceneDraw;
	stage: (canvas: HTMLCanvasElement, height: number) => PixiStage;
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
	track: (
		audio: SceneAudio,
		cues: SceneCue[],
		night: string,
		speed: number
	) => (time: number) => void;
	ambience: (audio: SceneAudio, night: string, duration: number) => (time: number) => void;
	paint: (scale: number, textures: PIXI.Texture[]) => Paint;
	coastalPieces: (paint: Paint, land: boolean) => { shore: CoastPieces; meadow?: MeadowPieces };
	lambPieces: (paint: Paint) => LambPieces;
}
