import { SCREENSAVER_SCENES, type ScreenSaverCategory } from '../data/content';

export interface AmbientScene {
  id: string;
  category: Exclude<ScreenSaverCategory, 'shuffle'>;
  title: string;
  location: string;
  imageUrl?: string;
  gradient: string;
  accent: string;
}

const WIKIMEDIA_API = 'https://commons.wikimedia.org/w/api.php';
const cache = new Map<string, AmbientScene[]>();

const CATEGORY_QUERIES: Record<Exclude<ScreenSaverCategory, 'shuffle'>, string> = {
  aerials: 'aerial view landscape coastline mountains filetype:bitmap',
  memories: 'sunset golden hour valley lake nature filetype:bitmap',
  portraits: 'wildlife portrait eagle fox deer photography filetype:bitmap',
  snoopy: 'night sky aurora stars milky way filetype:bitmap',
};

const FALLBACK_GRADIENTS: Record<Exclude<ScreenSaverCategory, 'shuffle'>, { gradient: string; accent: string }> = {
  aerials: { gradient: 'linear-gradient(155deg, #0b2436 0%, #10496b 55%, #071929 100%)', accent: '#64d2ff' },
  memories: { gradient: 'linear-gradient(155deg, #2d183b 0%, #7d364d 55%, #1c1026 100%)', accent: '#ff9f0a' },
  portraits: { gradient: 'linear-gradient(155deg, #222638 0%, #434d6e 55%, #141724 100%)', accent: '#ffd60a' },
  snoopy: { gradient: 'linear-gradient(155deg, #0f1d38 0%, #1d3b70 55%, #091224 100%)', accent: '#30d158' },
};

function cleanTitle(raw: string): string {
  return raw
    .replace(/^File:/i, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .slice(0, 56);
}

interface WikimediaPage {
  pageid: number;
  title: string;
  imageinfo?: {
    thumburl?: string;
    url?: string;
    width?: number;
    height?: number;
    extmetadata?: {
      Artist?: { value?: string };
      ImageDescription?: { value?: string };
    };
  }[];
}

async function fetchCategoryPhotos(
  cat: Exclude<ScreenSaverCategory, 'shuffle'>,
  limit = 8
): Promise<AmbientScene[]> {
  if (cache.has(cat)) return cache.get(cat)!;

  const url = new URL(WIKIMEDIA_API);
  url.searchParams.set('action', 'query');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrnamespace', '6');
  url.searchParams.set('gsrsearch', CATEGORY_QUERIES[cat]);
  url.searchParams.set('gsrlimit', String(limit));
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|size|extmetadata');
  url.searchParams.set('iiurlwidth', '3840');
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Wikimedia error ${res.status}`);
  const data = (await res.json()) as { query?: { pages?: Record<string, WikimediaPage> } };
  const pages = Object.values(data.query?.pages ?? {});
  const style = FALLBACK_GRADIENTS[cat];

  const mapped: AmbientScene[] = pages
    .filter((p) => {
      const info = p.imageinfo?.[0];
      return Boolean(info?.thumburl || info?.url) && (info?.width ?? 1920) >= 1200;
    })
    .map((p) => {
      const info = p.imageinfo![0];
      const rawArtist = info.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '').trim();
      return {
        id: `wm-${cat}-${p.pageid}`,
        category: cat,
        title: cleanTitle(p.title),
        location: rawArtist ? `4K Ambient • ${rawArtist.slice(0, 40)}` : '4K Ambient Photography',
        imageUrl: info.thumburl || info.url,
        gradient: style.gradient,
        accent: style.accent,
      };
    });

  if (mapped.length > 0) {
    cache.set(cat, mapped);
  }
  return mapped;
}

export function getFallbackAmbientScenes(category: ScreenSaverCategory): AmbientScene[] {
  const base =
    category === 'shuffle'
      ? SCREENSAVER_SCENES
      : SCREENSAVER_SCENES.filter((s) => s.category === category);
  return (base.length > 0 ? base : SCREENSAVER_SCENES).map((s) => ({ ...s }));
}

export async function fetchAmbientScenes(category: ScreenSaverCategory): Promise<AmbientScene[]> {
  if (category === 'shuffle') {
    const results = await Promise.allSettled([
      fetchCategoryPhotos('aerials', 4),
      fetchCategoryPhotos('memories', 4),
      fetchCategoryPhotos('portraits', 4),
      fetchCategoryPhotos('snoopy', 4),
    ]);
    const combined: AmbientScene[] = [];
    results.forEach((r) => {
      if (r.status === 'fulfilled') combined.push(...r.value);
    });
    return combined.length > 0 ? combined : getFallbackAmbientScenes('shuffle');
  }

  const photos = await fetchCategoryPhotos(category, 8);
  return photos.length > 0 ? photos : getFallbackAmbientScenes(category);
}
