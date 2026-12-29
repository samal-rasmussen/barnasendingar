// Keep these entries in sync with the HTML. Run node --run check:templates
// for the replacement entries after changing a template.
type Tag = keyof HTMLElementTagNameMap | `svg:${keyof SVGElementTagNameMap}`;

export const templates = {
	grid: { element: 'div', refs: { toolbar: 'div', items: 'div' } },
	'grid-item': { element: 'div', refs: {} },
	'limit-select': {
		element: 'div',
		refs: { episodes: 'div', minuteGroup: 'div', minutes: 'div', none: 'button' }
	},
	'limit-select-option': { element: 'button', refs: {} },
	player: { element: 'div', refs: { video: 'video', message: 'div', overlay: 'div' } },
	'quality-select': { element: 'div', refs: { label: 'label', select: 'select' } },
	scene: { element: 'div', refs: { canvas: 'canvas', error: 'p' } },
	tile: {
		element: 'button',
		refs: { title: 'span', image: 'img', length: 'span', watched: 'span' }
	},

	'demo-page': {
		element: 'div',
		refs: {
			stage: 'div',
			hint: 'span',
			track: 'button',
			progress: 'span',
			steps: 'span',
			markers: 'span',
			head: 'span',
			home: 'button',
			scene: 'select',
			total: 'select',
			previous: 'button',
			toggle: 'button',
			pause: 'span',
			play: 'span',
			next: 'button',
			repeat: 'button',
			current: 'span',
			length: 'span',
			beat: 'select',
			speed: 'select',
			scenery: 'button',
			guides: 'button',
			sound: 'button',
			choices: 'div',
			background: 'select',
			flowers: 'select',
			mixer: 'div',
			animal: 'select',
			landscape: 'select',
			cues: 'button',
			mute: 'button'
		}
	},
	'demo-moment': { element: 'option', refs: {} },
	'demo-step': { element: 'span', refs: { number: 'span' } },
	'demo-cue': { element: 'span', refs: {} },
	'episode-page': {
		element: 'div',
		refs: {
			back: 'button',
			showTitle: 'h1',
			episodeTitle: 'p',
			fullscreen: 'button',
			quality: 'div',
			player: 'div'
		}
	},
	'home-page': { element: 'h1', refs: { grid: 'div', parents: 'button' } },
	'not-found-page': { element: 'div', refs: { home: 'button' } },
	'parents-page': { element: 'div', refs: { back: 'button', step: 'div' } },
	'parents-digits': {
		element: 'div',
		refs: { question: 'h2', dots: 'div', digits: 'div', message: 'span', wait: 'span' }
	},
	'parents-settings': {
		element: 'div',
		refs: {
			limitSelect: 'div',
			ask: 'button',
			chooseCode: 'button',
			reset: 'button',
			oneMore: 'button',
			sleep: 'button'
		}
	},
	'show-page': {
		element: 'h1',
		refs: { title: 'h1', grid: 'div', back: 'button', clear: 'button' }
	},
	'sleep-page': { element: 'div', refs: { scene: 'div', parents: 'button' } },
	'start-page': {
		element: 'div',
		refs: {
			back: 'button',
			title: 'h1',
			limitSelect: 'div',
			count: 'span',
			duration: 'span',
			play: 'button',
			note: 'p',
			list: 'ol',
			bedtime: 'div',
			unlimited: 'p'
		}
	},
	'start-episode': {
		element: 'li',
		refs: { number: 'span', image: 'img', name: 'span', length: 'span' }
	},
	'start-more': { element: 'li', refs: { count: 'span' } }
} as const satisfies Record<string, { element: Tag; refs: Record<string, Tag> }>;

type Templates = typeof templates;
type ElementFor<T> = T extends keyof HTMLElementTagNameMap
	? HTMLElementTagNameMap[T]
	: T extends `svg:${infer Name extends keyof SVGElementTagNameMap}`
		? SVGElementTagNameMap[Name]
		: never;

export type TemplateViews = {
	[Id in keyof Templates]: {
		fragment: DocumentFragment;
		element: ElementFor<Templates[Id]['element']>;
		refs: {
			[Name in keyof Templates[Id]['refs']]: ElementFor<Templates[Id]['refs'][Name]>;
		};
	};
};
