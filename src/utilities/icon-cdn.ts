import { IconRegistry } from './icons.js';

/** A third-party icon library that `registerCdnIconLibraries()` can register, fetched from jsDelivr. */
export type CdnIconLibrary = 'tabler' | 'heroicons' | 'lucide' | 'bootstrap';

// 리졸버는 순수 fetch 만 한다 — 캐싱(성공 · 네거티브)과 진행 중 요청 합치기는 IconRegistry.resolve() 의 몫이다.
// IconResolver 계약: HTTP 실패(404 등) → undefined(없음 확정, 네거티브 캐시) · 네트워크 오류 → throw(일시 오류, 다시 시도).
async function fetchSvg(url: string): Promise<string | undefined> {
  const response = await fetch(url);
  if (!response.ok) return undefined;
  return await response.text();
}

const RESOLVERS: Record<CdnIconLibrary, (name: string) => Promise<string | undefined>> = {
  // https://tabler.io/icons — `name` / `name:filled`
  tabler: (name) => {
    const [iconName, style = 'outline'] = name.split(':');
    return fetchSvg(`https://cdn.jsdelivr.net/npm/@tabler/icons@3.40.0/icons/${style}/${iconName}.svg`);
  },
  // https://heroicons.com — `name` / `name:solid` / `name:solid:20`
  heroicons: (name) => {
    const [iconName, style = 'outline', size = '24'] = name.split(':');
    return fetchSvg(`https://cdn.jsdelivr.net/npm/heroicons@2.2.0/${size}/${style}/${iconName}.svg`);
  },
  // https://lucide.dev
  lucide: (name) => fetchSvg(`https://cdn.jsdelivr.net/npm/lucide-static@0.577.0/icons/${name}.svg`),
  // https://icons.getbootstrap.com
  bootstrap: (name) => fetchSvg(`https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/icons/${name}.svg`),
};

/**
 * Registers third-party icon libraries that are fetched from jsDelivr on first use, so `<u-icon lib="tabler">` and the
 * like resolve.
 *
 * Nothing is registered until this is called: an app that only uses the built-in set and its own libraries ships no
 * outside address. Call it once at startup, before the first icon of those libraries renders.
 *
 * @param libs - the libraries to register; all four when omitted.
 */
export function registerCdnIconLibraries(libs: readonly CdnIconLibrary[] = ['tabler', 'heroicons', 'lucide', 'bootstrap']): void {
  for (const lib of libs) IconRegistry.register(lib, RESOLVERS[lib]);
}
