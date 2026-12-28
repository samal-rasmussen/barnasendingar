// The API after the plain scripts in index.html have registered their parts.
// Both tsc projects read this file. Nothing here is loaded by the browser.
import type * as Catalogue from '../shared-types.js';

declare global {
	type Show = Catalogue.Show;
	type Episode = Catalogue.Episode;

	interface Window {
		BS: App;
	}

	// Keep the page's decisions out of components, even through a local alias.
	type ComponentBS = Pick<
		App,
		'components' | 'load' | 'templates' | 'dom' | 'logError' | 'logEvent' | 'setErrorContext'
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
	reportLambBenchmark?: (
		report: LeapReport,
		done: (state: 'local' | 'sent' | 'failed') => void
	) => void;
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
		started: (episode: Episode) => void;
		played: (seconds: number) => void;
		ended: (durationSec: number | undefined) => void;
		left: (fractionPlayed: number) => void;
		plan: (show: Show, next: Episode | undefined) => { done: number; total: number } | null;
		sleep: () => void;
		reset: () => void;
		oneMore: () => void;
		hasCode: () => boolean;
		checkCode: (code: string) => boolean;
		setCode: (code: string) => void;
	};
	dom: {
		clear: (element: Element) => void;
		replace: (placeholder: Element, element: Element) => void;
		setLit: (button: Element, lit: boolean) => void;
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
		sleep: { render: (root: HTMLElement) => Cleanup; whenAwake: (callback: () => void) => Cleanup };
		parents: { render: (root: HTMLElement) => Cleanup; waitMs: number; open: () => void };
		notFound: { render: Render };
		demo: { render: (root: HTMLElement, params: Params) => Cleanup };
		leap: { render: (root: HTMLElement, params: Params) => Cleanup };
	};
	components: {
		tile: TileFactory;
		grid: GridFactory;
		limitSelect: LimitSelectFactory;
		qualitySelect: QualitySelectFactory;
		player: PlayerFactory;
		scene: ((options: SceneOptions) => ScenePlayer) & { speed: number; dimAfterMs: number };
		leap: LeapFactory;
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
		load: (context: AudioContext, file: string) => void;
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
	meadow: (template: string) => Element;
	landscape: (slot: Element, shade: HTMLElement, total: number) => (steps: number) => void;
	puffin: (scale: number) => Puffin;
	lamb: (scale: number, baseY: number, stance: number) => Lamb;
	coast: (canvas: HTMLCanvasElement, name: string, height: number) => ScenePicture;
	posePuffin: (scale: number, parts: PuffinParts, smile: (happy: boolean) => void) => Puffin;
	bird: (picture: ScenePicture, scale: number, catchFish: boolean) => Puffin;
	roost: (picture: ScenePicture, touchdown: number) => Roost;
	yard: (picture: ScenePicture, scale: number, baseY: number) => Yard;
	supper: (picture: ScenePicture) => Supper;
	butterfly: (stage: PixiStage, parent: PixiNode, paint: Paint) => Butterfly;
	redAdmiral: (paint: Paint) => { wing: Piece; thorax: Piece };
	flying: (total: number, picture?: ScenePicture) => SceneStory;
	jumping: (total: number, picture?: ScenePicture) => SceneStory;
	eating: (total: number, picture?: ScenePicture) => SceneStory;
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
	paint: (scale: number) => Paint;
	pixiStage: (canvas: HTMLCanvasElement, scale: number, gl: boolean) => PixiStage;
	riggedLamb: (stage: PixiStage, parent: PixiNode, art: LambPieces, stance?: number) => LambRig;
	pixiLeap: (stage: PixiStage, scale: number) => (time: number) => void;
	surface: (canvas: HTMLCanvasElement, scale: number, mode: string) => Surface;
	coastalPieces: (paint: Paint, land: boolean) => { shore: CoastPieces; meadow?: MeadowPieces };
	pasturePieces: (paint: Paint) => PasturePieces;
	pasture: (paint: Paint) => {
		behind: (put: Stamp, time: number, pan: number, zoom: number) => void;
		front: (put: Stamp, time: number, pan: number) => void;
	};
	lambPieces: (paint: Paint) => LambPieces;
	springLamb: (paint: Paint) => (put: Stamp, time: number, pan: number, zoom: number) => ScenePoint;
}

// Templates use HTML elements by default. Name the exceptions where the
// caller needs a more specific element or the drawing contains SVG.
type HTMLRefs = Record<string, HTMLElement>;
interface Roots {
	tile: HTMLButtonElement;
	'limit-select-option': HTMLButtonElement;
	'demo-moment': HTMLOptionElement;
}
interface Refs {
	'scene-canvas': { canvas: HTMLCanvasElement; letters: HTMLElement };
	tile: HTMLRefs & { image: HTMLImageElement };
	player: HTMLRefs & { video: HTMLVideoElement };
	'quality-select': HTMLRefs & { select: HTMLSelectElement };
	'limit-select': HTMLRefs & { none: HTMLButtonElement };
	'parents-settings': HTMLRefs & Record<'reset' | 'oneMore' | 'sleep', HTMLButtonElement>;
	'demo-page': HTMLRefs &
		Record<'scene' | 'total' | 'beat' | 'speed' | 'animal' | 'landscape', HTMLSelectElement>;
	'leap-page': HTMLRefs &
		Record<'renderer' | 'height' | 'beat', HTMLSelectElement> &
		Record<'toggle' | 'track' | 'replay' | 'sound' | 'expand' | 'compare', HTMLButtonElement>;
	'scene-arc': { svg: SVGSVGElement; path: SVGPathElement };
	'scene-fish': { tail: SVGGElement };
}
