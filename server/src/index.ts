import { serve } from '@hono/node-server'
import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { UpstreamError } from './coingecko.js'
import { ConfigError, env } from './env.js'
import { buildSwap, quote } from './jupiter.js'
import * as discover from './discover.js'
import * as market from './market.js'
import * as practice from './practice.js'
import { LogoError, logo } from './logo.js'
import { receipt } from './receipt.js'
import { buildTransfer, NATIVE_SOL } from './transfer.js'
import { earnOptions } from './earn.js'
import { createOnrampSession, ONRAMP_ASSETS, onrampConfigured, plainIp, type OnrampAsset } from './onramp.js'
import { league } from './league.js'
import { autopilotDetail, autopilotList, STRATEGY_IDS, startAutopilot } from './autopilot.js'
import { CHAIN_IDS, CHAIN_MAX_PAGE, chainById, chainList, chainTokens, networksFor } from './chains.js'
import { lookup } from './lookup.js'
import { practiceTradesCsv, realTradesCsv } from './export.js'
import * as v from './validate.js'

const app = new Hono()

// ---------- Per-IP rate limits ----------
/**
 * The caller's IP. Railway's edge sets X-Real-IP to the client's remote address; X-Forwarded-For is not used
 * because a client can put anything in it.
 */
function clientIp(c: Context): string | null {
  return plainIp(c.req.header('x-real-ip'))
}

function perMinute(limit: number) {
  const hits = new Map<string, { windowStart: number; count: number }>()
  return async (c: Context, next: () => Promise<void>) => {
    const ip = clientIp(c) ?? 'local'
    const now = Date.now()
    const h = hits.get(ip)
    if (!h || now - h.windowStart > 60_000) hits.set(ip, { windowStart: now, count: 1 })
    else if (++h.count > limit) return c.json({ error: 'Too many requests. Slow down a little.' }, 429)
    if (hits.size > 50_000) hits.clear()
    await next()
  }
}
// The website's address pages read the API from the browser. Only GET, only Alioth's own site: the API is open,
// but other sites shouldn't spend Alioth's CoinGecko quota from their visitors' browsers.
const localOrigin = /^http:\/\/localhost(:\d+)?$/
app.use(
  '/v1/*',
  cors({
    origin: (origin) => (env.webOrigins.includes(origin) || (!process.env.RAILWAY_ENVIRONMENT_ID && localOrigin.test(origin)) ? origin : null),
    allowMethods: ['GET'],
    maxAge: 86400,
  }),
)

// API calls protect the CoinGecko quota. Logos get their own, larger budget: one list shows 20 of them.
app.use('/v1/*', perMinute(env.rateLimitPerMinute))
app.use('/logo', perMinute(env.rateLimitPerMinute * 4))

// ---------- Token logos (see logo.ts) ----------
app.get('/logo', async (c) => {
  try {
    const l = await logo(c.req.query('url'))
    return c.body(l.body, 200, {
      'content-type': l.type,
      'cache-control': 'public, max-age=86400',
      'x-content-type-options': 'nosniff',
    })
  } catch (err) {
    if (err instanceof LogoError) return c.json({ error: err.message }, err.status)
    throw err
  }
})

app.onError((err, c) => {
  if (err instanceof v.BadRequest) return c.json({ error: err.message }, 400)
  if (err instanceof ConfigError) return c.json({ error: err.message }, 503)
  if (err instanceof UpstreamError) {
    console.warn(`[upstream] ${err.message}`)
    const status = err.status === 404 ? 404 : err.status === 429 ? 503 : err.status === 400 ? 400 : 502
    const message =
      err.source === 'coingecko'
        ? err.status === 404
          ? 'CoinGecko has no data for that yet.'
          : 'Market data is temporarily unavailable.'
        : err.message
    return c.json({ error: message, source: err.source }, err.source === 'coinbase' && err.status === 401 ? 503 : status)
  }
  console.error(err)
  return c.json({ error: 'Something went wrong on our side.' }, 500)
})

app.get('/health', async (c) => {
  let sponsorAddress: string | null = null
  try {
    sponsorAddress = env.solana.devnetSponsorSecretKey ? (await practice.sponsor()).address : null
  } catch {
    sponsorAddress = null
  }
  return c.json({
    ok: true,
    coingeckoConfigured: Boolean(env.coingecko.apiKey),
    coingeckoPlan: env.coingecko.plan,
    practiceSponsor: sponsorAddress,
    practiceSponsorSol: sponsorAddress ? await practice.sponsorBalanceSol() : null,
    aliothFeeBps: env.aliothFeeBps,
    onrampConfigured: onrampConfigured(),
    onrampSandbox: env.cdp.sandbox,
  })
})

// ---------- Market data (CoinGecko) ----------
app.get('/v1/discover/trending', async (c) =>
  c.json(
    await market.trending(
      v.oneOf(c.req.query('duration'), ['5m', '1h', '6h', '24h'] as const, '24h'),
      v.oneOf(c.req.query('network'), CHAIN_IDS, 'solana'),
    ),
  ),
)

// ---------- Chains (Solana trades, Base practices, the rest can be checked and followed) ----------
app.get('/v1/chains', async (c) => c.json(await chainList()))
app.get('/v1/chains/:id/trending', async (c) =>
  c.json(
    await market.trending(
      v.oneOf(c.req.query('duration'), ['5m', '1h', '6h', '24h'] as const, '6h'),
      v.oneOf(c.req.param('id'), CHAIN_IDS, 'solana'),
    ),
  ),
)
app.get('/v1/chains/:id/tokens', async (c) => {
  const page = Number(c.req.query('page') ?? '1')
  if (!Number.isInteger(page) || page < 1 || page > CHAIN_MAX_PAGE) throw new v.BadRequest(`page must be 1 to ${CHAIN_MAX_PAGE}`)
  return c.json(await chainTokens(v.oneOf(c.req.param('id'), CHAIN_IDS, 'solana'), page, c.req.query('stablecoins') === 'include'))
})
app.get('/v1/screeners', (c) => c.json({ screeners: market.screenerList(), attribution: market.ATTRIBUTION }))
app.get('/v1/screeners/:id', async (c) =>
  c.json(await market.screener(v.oneOf(c.req.param('id'), Object.keys(market.SCREENERS) as market.ScreenerId[], 'safer-movers'))),
)
/**
 * Token routes take ?network= with any chain Discover covers. Without it, a 0x address means Base and anything else
 * a Solana mint, which is how apps before 0.5.0 call them.
 */
function tokenOn(c: Context): [string, market.Network] {
  const raw = c.req.param('address')
  const network = c.req.query('network')
  if (!network) {
    const address = v.tokenAddress(raw)
    return [address, market.networkOf(address)]
  }
  const chain = chainById(v.oneOf(network, CHAIN_IDS, 'solana'))
  return [v.chainTokenAddress(raw, chain.addressKind, chain.name), chain.id]
}
app.get('/v1/tokens/:address', async (c) => c.json(await market.token(...tokenOn(c))))
app.get('/v1/tokens/:address/check', async (c) => c.json(await market.preTradeCheck(...tokenOn(c))))
app.get('/v1/tokens/:address/chart', async (c) => {
  const [address, net] = tokenOn(c)
  return c.json(await market.chart(address, v.oneOf(c.req.query('range'), market.CHART_RANGE_IDS, '7d'), net))
})
/** Which chains a pasted 0x address trades on, so the app can open the right one. */
app.get('/v1/tokens/:address/networks', async (c) => {
  const raw = c.req.param('address')
  if (!/^0x[0-9a-fA-F]{40}$/.test(raw)) return c.json({ networks: [market.networkOf(v.tokenAddress(raw))] })
  return c.json({ networks: await networksFor(raw.toLowerCase()) })
})
app.get('/v1/prices', async (c) => c.json(await market.prices(v.tokenAddresses(c.req.query('addresses'), 100))))
app.get('/v1/wallets/:address/portfolio', async (c) => c.json(await market.walletPortfolio(v.walletAddress(c.req.param('address')))))
/** What a shared or typed address is: a token (a pool opens its token) or a wallet. ?network= is a hint from a link. */
app.get('/v1/lookup/:address', async (c) => {
  const hint = c.req.query('network')
  return c.json(await lookup(c.req.param('address'), hint ? v.oneOf(hint, CHAIN_IDS, CHAIN_IDS[0]!) : undefined))
})
app.get('/v1/stocks', async (c) => c.json(await market.stocks()))
app.get('/v1/discover/movers', async (c) => c.json(await discover.movers(v.oneOf(c.req.query('window'), ['24h', '7d'] as const, '24h'))))
app.get('/v1/themes', async (c) => c.json(await discover.themes()))
app.get('/v1/themes/:id', async (c) => c.json(await discover.theme(v.oneOf(c.req.param('id'), discover.THEME_IDS, discover.THEME_IDS[0]!))))
app.get('/v1/tokens/:address/story', async (c) => c.json(await market.tokenStory(...tokenOn(c))))
app.get('/v1/stocks/:id', async (c) => c.json(await market.stock(v.slug(c.req.param('id')))))

// ---------- Trading (mainnet, Jupiter route, user signs in their wallet) ----------
app.get('/v1/quote', async (c) => {
  const amount = c.req.query('amount') ?? ''
  if (!/^[1-9][0-9]{0,24}$/.test(amount)) throw new v.BadRequest('amount must be an integer in the token\'s smallest unit')
  const wallet = c.req.query('wallet')
  return c.json(
    await quote({
      inputMint: v.solanaAddress(c.req.query('inputMint'), 'inputMint'),
      outputMint: v.solanaAddress(c.req.query('outputMint'), 'outputMint'),
      amount,
      slippageBps: Math.min(v.positiveInt(c.req.query('slippageBps') ?? 50, 'slippageBps'), 300),
      wallet: wallet ? v.solanaAddress(wallet, 'wallet') : null,
    }),
  )
})

async function jsonBody(c: Context): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    if (body && typeof body === 'object') return body as Record<string, unknown>
  } catch {
    // fall through
  }
  throw new v.BadRequest('Expected a JSON body')
}
const str = (x: unknown) => (typeof x === 'string' ? x : undefined)

app.post('/v1/swap', async (c) => {
  const body = await jsonBody(c)
  const quoteId = str(body.quoteId)
  if (!quoteId || quoteId.length > 64) throw new v.BadRequest('quoteId is required')
  return c.json(await buildSwap(quoteId, v.solanaAddress(str(body.wallet), 'wallet')))
})

// ---------- Card purchases (Coinbase Onramp) ----------
app.post('/v1/onramp/session', async (c) => {
  const body = await jsonBody(c)
  const asset = (str(body.asset) ?? '').toUpperCase()
  if (!ONRAMP_ASSETS.includes(asset as OnrampAsset)) throw new v.BadRequest(`asset must be one of ${ONRAMP_ASSETS.join(', ')}`)
  const rawAmount = body.amountUsd
  let amountUsd: number | null = null
  if (rawAmount !== undefined && rawAmount !== null) {
    amountUsd = Number(rawAmount)
    if (!Number.isFinite(amountUsd) || amountUsd < 5 || amountUsd > 2500) throw new v.BadRequest('amountUsd must be from 5 to 2,500')
  }
  return c.json(
    await createOnrampSession({
      wallet: v.solanaAddress(str(body.wallet), 'wallet'),
      asset: asset as OnrampAsset,
      amountUsd,
      clientIp: clientIp(c),
    }),
  )
})

// ---------- Autopilot (practice money, rule-based strategies) ----------
app.get('/v1/autopilot', async (c) => c.json(await autopilotList()))
app.get('/v1/autopilot/:id', async (c) => c.json(await autopilotDetail(v.oneOf(c.req.param('id'), STRATEGY_IDS, STRATEGY_IDS[0]!))))

// ---------- Earn ----------
app.get('/v1/earn', async (c) => c.json(await earnOptions()))

// ---------- Weekly practice league (devnet, rebuilt from the chain) ----------
app.get('/v1/league', async (c) => {
  const w = c.req.query('wallet')
  return c.json(await league(w ? v.solanaAddress(w, 'wallet') : undefined))
})

// ---------- CSV export ----------
app.get('/v1/wallets/:address/export', async (c) => {
  const wallet = v.solanaAddress(c.req.param('address'), 'wallet')
  const kind = v.oneOf(c.req.query('kind'), ['real', 'practice'] as const, 'real')
  const csv = kind === 'real' ? await realTradesCsv(wallet) : await practiceTradesCsv(wallet)
  const day = new Date().toISOString().slice(0, 10)
  // The byte-order mark makes Excel read the file as UTF-8 (token symbols can be in any script).
  return c.body(`\uFEFF${csv}`, 200, {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="alioth-${kind}-trades-${day}.csv"`,
  })
})

// ---------- Send (mainnet, the user's wallet signs and sends) ----------
app.post('/v1/transfers', async (c) => {
  const body = await jsonBody(c)
  const mint = str(body.mint) === NATIVE_SOL ? NATIVE_SOL : v.solanaAddress(str(body.mint), 'mint')
  const amount = str(body.amount)
  if (!amount || amount.length > 40) throw new v.BadRequest('amount is required')
  return c.json(
    await buildTransfer({ wallet: v.solanaAddress(str(body.wallet), 'wallet'), to: v.solanaAddress(str(body.to), 'to'), mint, amount }),
  )
})

app.get('/v1/receipts/:signature', async (c) =>
  c.json(await receipt(v.signature(c.req.param('signature')), v.solanaAddress(c.req.query('wallet'), 'wallet'), c.req.query('quoteId'))),
)

// ---------- Practice mode (devnet, fees sponsored by Alioth) ----------
app.post('/v1/practice/orders', async (c) => {
  const body = await jsonBody(c)
  return c.json(
    await practice.buildOrder({
      wallet: v.solanaAddress(str(body.wallet), 'wallet'),
      mint: v.tokenAddress(str(body.mint), 'mint'),
      side: v.oneOf(str(body.side), ['buy', 'sell'] as const, 'buy'),
      usdAmount: v.positiveNumber(body.usdAmount, 'usdAmount', 100_000),
    }),
  )
})
app.post('/v1/practice/orders/:id/submit', async (c) => {
  const body = await jsonBody(c)
  const tx = str(body.transaction)
  if (!tx || tx.length > 4_000) throw new v.BadRequest('transaction (base64) is required')
  return c.json(await practice.submitOrder(c.req.param('id'), tx))
})
app.get('/v1/practice/:wallet', async (c) => c.json(await practice.portfolio(v.solanaAddress(c.req.param('wallet'), 'wallet'))))
app.get('/v1/perks/:wallet', async (c) => c.json(await practice.perks(v.solanaAddress(c.req.param('wallet'), 'wallet'))))

app.notFound((c) => c.json({ error: 'Not found' }, 404))

serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`Alioth server listening on http://localhost:${info.port}`)
  if (!env.coingecko.apiKey) console.warn('COINGECKO_API_KEY is not set: market data routes will fail until it is.')
  startAutopilot()
})

export { app }
