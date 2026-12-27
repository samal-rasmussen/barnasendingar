export interface Show {
	img: string;
	title: string;
	url: string;
	episodes: Episode[];
}
export interface Episode {
	date: string;
	/** Length in whole seconds. Missing without video, or when the scraper couldn't read it. */
	durationSec: number | undefined;
	id: string;
	img: string;
	mediaId: string | undefined;
	showTitle: string;
	sortKey: string;
	title: string;
	url: string;
}
