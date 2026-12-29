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
		| 'load'
		| 'templates'
		| 'dom'
		| 'input'
		| 'logError'
		| 'logEvent'
		| 'setErrorContext'
	>;
	type SceneBS = ComponentBS & Pick<App, 'scene' | 'audio' | 'sleepSound'>;

	type TemplateView<Id extends string> = {
		fragment: DocumentFragment;
		element: Id extends keyof Roots ? Roots[Id] : HTMLElement;
		refs: string extends Id ? Record<string, Element> : Id extends keyof Refs ? Refs[Id] : HTMLRefs;
	};
}

type Loaded = (error: Error | null) => void;
type Cleanup = () => void;
type Render = (root: HTMLElement) => void;

interface App {
	start: () => void;
	loadApp: (root: HTMLElement) => void;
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
		getText: (
			url: string,
			callback: (error: Error | null, text?: string) => void,
			timeoutMs?: number
		) => void;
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
		getEpisode: (show: Show, title: string) => Episode | undefined;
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
		clear: (element: Element) => void;
		replace: (placeholder: Element, element: Element) => void;
		setLit: (button: Element, lit: boolean) => void;
		setDuration: (element: HTMLElement, seconds: number) => void;
		setTitle: (...parts: string[]) => void;
	};
	load: (fileName: string) => void;
	templates: {
		loadTimeoutMs: number;
		load: (callback: Loaded) => void;
		clone: <Id extends string>(id: Id) => TemplateView<Id>;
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
	coast: (stage: PixiStage, setting: CoastSetting) => MeadowPieces | undefined;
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

// Templates use HTML elements by default. Name the exceptions where the
// caller needs a more specific element for a template ref.
type HTMLRefs = Record<string, HTMLElement>;
interface Roots {
	tile: HTMLButtonElement;
	'limit-select-option': HTMLButtonElement;
	'demo-moment': HTMLOptionElement;
}
interface Refs {
	scene: { canvas: HTMLCanvasElement; error: HTMLElement };
	'start-episode': HTMLRefs & { image: HTMLImageElement };
	tile: HTMLRefs & { image: HTMLImageElement };
	player: HTMLRefs & { video: HTMLVideoElement };
	'quality-select': HTMLRefs & { select: HTMLSelectElement };
	'limit-select': HTMLRefs & { none: HTMLButtonElement };
	'parents-settings': HTMLRefs & Record<'reset' | 'oneMore' | 'sleep', HTMLButtonElement>;
	'demo-page': HTMLRefs &
		Record<'scene' | 'total' | 'beat' | 'speed' | 'animal' | 'landscape', HTMLSelectElement>;
}
