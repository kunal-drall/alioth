// Links to Alioth's site open in the app when it's installed (Android App Links: app.json intentFilters and
// landing/api/assetlinks.js, served at /.well-known/assetlinks.json). alioth.fun/<address> and /<chain>/<address> go to the check
// screen, which works out whether the address is a token or a wallet. Every other link is left as it is.
import { isChainId } from '@/features/alioth/chains'

const SITE_LINK =
  /^https:\/\/(?:alioth\.fun|www\.alioth\.fun|alioth-sigma\.vercel\.app)\/(?:([a-z]+)\/)?([0-9a-zA-Z]{32,44})\/?(?:[?#].*)?$/

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const m = path.match(SITE_LINK)
    if (!m) return path
    const [, chain, address] = m
    if (chain && !isChainId(chain)) return path
    return `/check?q=${encodeURIComponent(address!)}${chain ? `&network=${chain}` : ''}`
  } catch {
    return path
  }
}
