import { cached } from '../lib/cache';
import { getJson } from './http';

/**
 * The dictionary's own audio links answer 403, so the same recording is fetched
 * from where it was published, together with the credit its licence requires.
 */
export interface Audio {
  url: string;
  page: string;
  artist: string;
  license: string;
}

export interface CommonsReply {
  query?: {
    pages?: Record<
      string,
      {
        videoinfo?: {
          url: string;
          descriptionurl: string;
          derivatives?: { src: string; type: string }[];
          extmetadata?: Record<string, { value: string } | undefined>;
        }[];
      }
    >;
  };
}

export function parseCommons(reply: CommonsReply | null): Audio | null {
  const info = Object.values(reply?.query?.pages ?? {})[0]?.videoinfo?.[0];
  if (!info) return null;
  const artist = new DOMParser().parseFromString(info.extmetadata?.Artist?.value ?? '', 'text/html').body.textContent;
  // Safari cannot play every Ogg file, so prefer the MP3 copy.
  const url = info.derivatives?.find((d) => d.type.startsWith('audio/mpeg'))?.src ?? info.url;
  if (![url, info.descriptionurl].every((u) => u.startsWith('https://'))) return null;
  return {
    url,
    page: info.descriptionurl,
    artist: artist?.trim() || 'Wikimedia Commons',
    license: info.extmetadata?.LicenseShortName?.value ?? 'see page',
  };
}

export function findRecording(pageId: string): Promise<Audio | null> {
  return cached(`audio:${pageId}`, async () => {
    const params = new URLSearchParams({
      action: 'query', format: 'json', origin: '*', pageids: pageId, prop: 'videoinfo',
      viprop: 'url|derivatives|extmetadata', viextmetadatafilter: 'Artist|LicenseShortName',
    });
    return parseCommons(await getJson<CommonsReply>(`https://commons.wikimedia.org/w/api.php?${params}`));
  });
}
