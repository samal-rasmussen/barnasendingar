export type ShowId = string & { readonly kind: 'show' };
export type EpisodeId = string & { readonly kind: 'episode' };
export type MediaId = string & { readonly kind: 'media' };

export interface Show {
	id: ShowId;
	img: string;
	title: string;
	episodes: Episode[];
}
export interface Episode {
	/** Length in whole seconds. Missing without video, or when the scraper couldn't read it. */
	durationSec: number | undefined;
	id: EpisodeId;
	img: string;
	mediaId: MediaId | undefined;
	title: string;
}
