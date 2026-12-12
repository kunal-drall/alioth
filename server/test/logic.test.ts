// Offline tests for Alioth's own logic. No network, no API key needed.
process.env.COINGECKO_API_KEY ??= 'test-key-not-used'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  address,
  blockhash,
  createKeyPairSignerFromPrivateKeyBytes,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  partiallySignTransaction,
} from '@solana/kit'
import { mainPools, networkOf, type PoolRow } from '../src/market.js'
import { runPreTradeCheck, type CheckInput } from '../src/precheck.js'
import { computeDeltas } from '../src/receipt.js'
import { buildPracticeTransaction, cosign, memoReason, messageHash, parseMemo, positionsFrom } from '../src/practice.js'
import { cashAfter, rebalance, START_USD } from '../src/autopilot.js'
import { BadRequest, chainTokenAddress, tokenAddress, walletAddress } from '../src/validate.js'
import { addressFamily, fromPoolSearch } from '../src/lookup.js'

const base: CheckInput = {
  symbol: 'TEST',
  liquidityUsd: 2_000_000,
  oldestPoolCreatedAt: '2024-01-01T00:00:00Z',
  mintAuthority: 'no',
  freezeAuthority: 'no',
  isHoneypot: 'no',
  top10HolderPct: 18,
  holderCount: 40_000,
  largestHolder: { pct: 6, label: null },
  developerHoldingPct: 0,
  gtScore: 80,
  gtVerified: true,
  listedOnCoinGecko: false,
  categories: ['Meme'],
  launchpad: null,
  recentFlow: { buysUsd: 60_000, sellsUsd: 40_000, window: 'the last 300 trades (2 h)' },
  now: new Date('2026-12-10T00:00:00Z'),
}

test('pre-trade check: established token looks standard', () => {
  const r = runPreTradeCheck(base)
  assert.equal(r.verdict, 'looks-standard')
  assert.ok(r.findings.every((f) => f.level !== 'risk'))
})

test('pre-trade check: mint + freeze authority on an unverified token is high risk', () => {
  const r = runPreTradeCheck({ ...base, mintAuthority: 'yes', freezeAuthority: 'yes', gtVerified: false })
  assert.equal(r.verdict, 'high-risk')
  assert.deepEqual(
    r.findings.filter((f) => f.level === 'risk').map((f) => f.id).sort(),
    ['freeze', 'mint'],
  )
  assert.equal(r.findings[0]?.level, 'risk', 'risks are sorted first')
})

test('pre-trade check: regulated issuer powers are explained, not flagged as scams', () => {
  const r = runPreTradeCheck({ ...base, symbol: 'AAPLx', mintAuthority: 'yes', freezeAuthority: 'yes', categories: ['Tokenized Stock'] })
  assert.equal(r.findings.find((f) => f.id === 'mint')?.level, 'info')
  assert.equal(r.findings.find((f) => f.id === 'freeze')?.level, 'warn')
  assert.notEqual(r.verdict, 'high-risk')
})

test('pre-trade check: new, thin, concentrated, sold-off token', () => {
  const r = runPreTradeCheck({
    ...base,
    liquidityUsd: 20_000,
    oldestPoolCreatedAt: '2026-12-09T18:00:00Z',
    top10HolderPct: 71,
    recentFlow: { buysUsd: 1_000, sellsUsd: 9_000, window: 'the last 120 trades (30 min)' },
    launchpad: { completed: false, graduationPct: 42 },
  })
  assert.equal(r.verdict, 'high-risk')
  const ids = r.findings.filter((f) => f.level === 'risk').map((f) => f.id)
  for (const id of ['liquidity', 'age', 'holders', 'launchpad']) assert.ok(ids.includes(id), `expected ${id} risk`)
  assert.equal(r.findings.find((f) => f.id === 'pressure')?.level, 'warn')
  assert.match(r.findings.find((f) => f.id === 'pressure')!.detail, /30 min/)
})

// Shapes taken from live CoinGecko data for SOL, USDC and a pump.fun token on 2026-12-11.
const widelyHeld: CheckInput = {
  ...base,
  symbol: 'SOL',
  holderCount: 3_918_797,
  listedOnCoinGecko: true,
  top10HolderPct: 60,
  largestHolder: { pct: 30, label: 'LP' },
  oldestPoolCreatedAt: '2026-12-05T21:51:01Z',
  categories: [],
}

test('pre-trade check: widely held token is not flagged for exchange wallets or new pools', () => {
  const r = runPreTradeCheck({ ...widelyHeld, recentFlow: { buysUsd: 10_000, sellsUsd: 90_000, window: 'the last 300 trades (5 min)' } })
  assert.equal(r.verdict, 'looks-standard')
  assert.equal(r.findings.find((f) => f.id === 'holders')?.level, 'info')
  assert.equal(r.findings.find((f) => f.id === 'whale')?.level, 'info')
  assert.equal(r.findings.find((f) => f.id === 'pressure')?.level, 'info')
  assert.equal(r.findings.find((f) => f.id === 'age'), undefined, 'new pools do not make SOL young')
  assert.equal(r.findings.find((f) => f.id === 'established')?.title, 'Widely held: 3.9M holders')
})

test('pre-trade check: a stablecoin issuer\'s powers are explained, verdict stays standard', () => {
  const r = runPreTradeCheck({ ...widelyHeld, symbol: 'USDC', mintAuthority: 'yes', freezeAuthority: 'yes' })
  assert.equal(r.findings.find((f) => f.id === 'mint')?.level, 'info')
  assert.equal(r.findings.find((f) => f.id === 'freeze')?.level, 'warn')
  assert.equal(r.verdict, 'looks-standard')
  assert.equal(r.headline, 'USDC looks standard, with 1 thing to know.')
})

test('pre-trade check: verified and listed is not enough without a wide holder base', () => {
  const r = runPreTradeCheck({ ...widelyHeld, symbol: 'TWO', holderCount: 7_480, oldestPoolCreatedAt: '2026-12-08T00:00:00Z' })
  assert.equal(r.verdict, 'high-risk')
  assert.equal(r.findings.find((f) => f.id === 'holders')?.level, 'risk')
  assert.equal(r.findings.find((f) => f.id === 'age')?.level, 'warn')
  assert.equal(r.findings.find((f) => f.id === 'established'), undefined)
})

test('pre-trade check: pool age is stated as a lower bound', () => {
  const r = runPreTradeCheck({ ...base, oldestPoolCreatedAt: '2026-04-30T00:00:00Z' })
  assert.equal(r.findings.find((f) => f.id === 'age')?.title, 'Trading for at least 224 days')
})

const WALLET = 'Bx8ZgYgRu7Q7jVd5gN5rPTk1tLLbSLhQ2ZVgkqWmYkVR'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

test('receipt: USDC -> BONK with a new token account', () => {
  const tx = {
    blockTime: 1_797_000_000,
    slot: 1,
    meta: {
      err: null,
      fee: 15_000,
      // index 0 = wallet, 1 = wallet's USDC account, 2 = new BONK account
      preBalances: [100_000_000, 2_039_280, 0],
      postBalances: [100_000_000 - 15_000 - 2_039_280, 2_039_280, 2_039_280],
      preTokenBalances: [{ accountIndex: 1, mint: USDC, owner: WALLET, uiTokenAmount: { amount: '25000000', decimals: 6 } }],
      postTokenBalances: [
        { accountIndex: 1, mint: USDC, owner: WALLET, uiTokenAmount: { amount: '15000000', decimals: 6 } },
        { accountIndex: 2, mint: BONK, owner: WALLET, uiTokenAmount: { amount: '50000000000', decimals: 5 } },
      ],
    },
    transaction: { message: { accountKeys: [{ pubkey: WALLET, signer: true }, { pubkey: 'x1', signer: false }, { pubkey: 'x2', signer: false }] } },
  }
  const r = computeDeltas(tx, WALLET)
  assert.equal(r.feeLamports, 15_000)
  assert.equal(r.depositLamports, 2_039_280)
  const byMint = Object.fromEntries(r.deltas.map((d) => [d.mint, d.amount]))
  assert.equal(byMint[USDC], -10)
  assert.equal(byMint[BONK], 500_000)
  assert.equal(byMint['So11111111111111111111111111111111111111112'], undefined, 'fee and deposit are not counted as a SOL trade')
})

test('practice memo parsing and average-cost positions', () => {
  const memo = '[171] Alioth practice: Buy $25.00 of BONK at $0.00002 (CoinGecko) | alioth:v1|buy|DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263|1250000|0.00002|BONK'
  const p = parseMemo(memo)
  assert.deepEqual(p, { side: 'buy', mint: BONK, quantity: 1_250_000, priceUsd: 0.00002, symbol: 'BONK', wallet: null })
  assert.equal(parseMemo('random memo'), null)
  assert.equal(parseMemo('alioth:v1|buy|notanaddress|1|1|X'), null)

  const positions = positionsFrom([
    { signature: 'a', side: 'buy', mint: BONK, symbol: 'BONK', quantity: 100, priceUsd: 1, blockTime: 1 },
    { signature: 'b', side: 'buy', mint: BONK, symbol: 'BONK', quantity: 100, priceUsd: 3, blockTime: 2 },
    { signature: 'c', side: 'sell', mint: BONK, symbol: 'BONK', quantity: 50, priceUsd: 4, blockTime: 3 },
  ])
  assert.equal(positions[0]?.quantity, 150)
  assert.equal(positions[0]?.costUsd, 300) // avg cost 2 * 150
  assert.equal(positions[0]?.realizedUsd, 100) // 50 * (4 - 2)
})

test('practice transaction: wallet signs, server verifies and co-signs; tampering is rejected', async () => {
  const seed = (n: number) => Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + n) % 256)
  const sponsor = await createKeyPairSignerFromPrivateKeyBytes(seed(1))
  const user = await createKeyPairSignerFromPrivateKeyBytes(seed(2))
  const lifetime = { blockhash: blockhash('EETubP5AKHgjPAhzPAFcb8BAY1hMH639CWCFTqi3hq1k'), lastValidBlockHeight: 100n }

  const tx = buildPracticeTransaction({ feePayer: sponsor.address, wallet: user.address, memo: 'Alioth practice test', blockhash: lifetime })
  const order = { wallet: user.address, messageHash: messageHash(tx) }

  // Unsigned: rejected.
  await assert.rejects(cosign(getBase64EncodedWireTransaction(tx), order, sponsor), /did not sign/)

  // What the wallet does over Mobile Wallet Adapter: add the user's signature only.
  const userSigned = await partiallySignTransaction([user.keyPair], tx)
  const full = await cosign(getBase64EncodedWireTransaction(userSigned), order, sponsor)
  assert.ok(getSignatureFromTransaction(full))
  assert.ok(full.signatures[sponsor.address], 'sponsor signed')
  assert.ok(full.signatures[address(user.address)], 'user signature kept')

  // A different message (e.g. a swapped memo) must not get the sponsor's signature.
  const other = buildPracticeTransaction({ feePayer: sponsor.address, wallet: user.address, memo: 'something else', blockhash: lifetime })
  const otherSigned = await partiallySignTransaction([user.keyPair], other)
  await assert.rejects(cosign(getBase64EncodedWireTransaction(otherSigned), order, sponsor), /does not match/)

  // A signature from the wrong key in the user's slot is rejected before we spend any fee.
  const impostor = await createKeyPairSignerFromPrivateKeyBytes(seed(3))
  const forged = { ...userSigned, signatures: { ...userSigned.signatures, [user.address]: (await partiallySignTransaction([impostor.keyPair], buildPracticeTransaction({ feePayer: sponsor.address, wallet: impostor.address, memo: 'Alioth practice test', blockhash: lifetime }))).signatures[impostor.address] } }
  await assert.rejects(cosign(getBase64EncodedWireTransaction(forged as typeof userSigned), order, sponsor), /invalid/)
})

test('token page pools: fake reserves and empty pools are dropped, busy and liquid pools lead', () => {
  const row = (name: string, liquidityUsd: number, volume24hUsd: number): PoolRow => ({ address: name, name, liquidityUsd, volume24hUsd, createdAt: null })
  // Real CoinGecko figures for SOL on 11 Dec 2026.
  const pools = mainPools([
    row('MONERO / SOL a', 1_835_271_646, 4_001_755),
    row('TENEO / SOL', 0, 40_540_109),
    row('SOL / USDC orca', 14_173_501, 61_846_910),
    row('MONERO / SOL b', 911_338_901, 3_874_269),
    row('SOL / USDC humidifi', 96_230, 33_046_596),
    row('SOL / USDC raydium', 4_888_075, 13_117_449),
    row('quiet but real', 600_000, 2_000),
  ])
  assert.deepEqual(
    pools.map((p) => p.name),
    ['SOL / USDC orca', 'SOL / USDC raydium', 'SOL / USDC humidifi'],
  )
  // A small pool with little trading is kept: below $1M a high ratio is not suspicious on its own.
  assert.equal(mainPools([row('quiet but real', 600_000, 2_000)]).length, 1)
})

test('toBaseUnits converts decimal strings exactly', async () => {
  const { toBaseUnits } = await import('../src/transfer.js')
  assert.equal(toBaseUnits('1', 6), 1_000_000n)
  assert.equal(toBaseUnits('0.000001', 6), 1n)
  assert.equal(toBaseUnits('12.5', 9), 12_500_000_000n)
  assert.throws(() => toBaseUnits('0.0000001', 6))
  assert.throws(() => toBaseUnits('0', 6))
  assert.throws(() => toBaseUnits('1e3', 6))
  assert.throws(() => toBaseUnits('-1', 6))
})

test('US market status follows New York hours and the NYSE holiday list', async () => {
  const { usMarketStatus } = await import('../src/stockcheck.js')
  assert.equal(usMarketStatus(new Date('2026-12-11T15:00:00Z')).open, true) // Fri 10:00 New York
  assert.equal(usMarketStatus(new Date('2026-12-11T21:30:00Z')).open, false) // Fri 16:30 New York
  assert.equal(usMarketStatus(new Date('2026-12-12T16:00:00Z')).open, false) // Saturday
  assert.equal(usMarketStatus(new Date('2026-12-25T16:00:00Z')).open, false) // Christmas
  assert.equal(usMarketStatus(new Date('2026-12-24T19:00:00Z')).open, false) // 14:00 on an early-close day
})

test('factLine states volume against market value and buy/sell balance', async () => {
  const { factLine } = await import('../src/discover.js')
  assert.equal(
    factLine({ change24hPct: 12, change7dPct: 40, volume24hUsd: 5_000_000, marketCapUsd: 10_000_000, buys24h: 700, sells24h: 300 }),
    'Traded $5.0M today, 50% of its market value, buys were 70% of trades, up 40% over 7 days.',
  )
})

test('league week starts Monday 00:00 UTC', async () => {
  const { leagueWeek } = await import('../src/league.js')
  const w = leagueWeek(new Date('2026-12-11T15:00:00Z')) // Friday
  assert.equal(w.start.toISOString(), '2026-12-07T00:00:00.000Z')
  assert.equal(w.end.toISOString(), '2026-12-14T00:00:00.000Z')
  assert.equal(leagueWeek(new Date('2026-12-13T23:59:00Z')).start.toISOString(), '2026-12-07T00:00:00.000Z') // Sunday
  assert.equal(leagueWeek(new Date('2026-12-14T00:00:00Z')).start.toISOString(), '2026-12-14T00:00:00.000Z') // Monday
})

test('league score is realized plus open P&L over money put in this week', async () => {
  const { scoreWallet } = await import('../src/league.js')
  const t = (side: 'buy' | 'sell', mint: string, quantity: number, priceUsd: number) => ({ side, mint, quantity, priceUsd, symbol: 'X', signature: 's', blockTime: 1 })
  const A = 'So11111111111111111111111111111111111111112'
  const B = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
  // Buy 10 A at $10, sell 5 at $12 (+$10 realized); buy 100 B at $1, now $0.90 (-$10 open); A now $11 (+$5 open on 5 left)
  const s = scoreWallet([t('buy', A, 10, 10), t('sell', A, 5, 12), t('buy', B, 100, 1)], { [A]: { usd: 11 }, [B]: { usd: 0.9 } })!
  assert.equal(s.investedUsd, 200)
  assert.ok(Math.abs(s.pnlUsd - 5) < 1e-9)
  assert.ok(Math.abs(s.returnPct - 2.5) < 1e-9)
  assert.equal(scoreWallet([t('sell', A, 1, 1)], {}), null)
})

test('practice memos carry the wallet and older memos still parse', async () => {
  const { parseMemo } = await import('../src/practice.js')
  const W = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
  assert.equal(parseMemo(`x | alioth:v1|buy|So11111111111111111111111111111111111111112|1.5|100|SOL|${W}`)?.wallet, W)
  assert.equal(parseMemo('x | alioth:v1|buy|So11111111111111111111111111111111111111112|1.5|100|SOL')?.wallet, null)
})

test('CSV cells are quoted and formula-like text is neutralised', async () => {
  const { cell, toCsv } = await import('../src/export.js')
  assert.equal(cell('BONK'), 'BONK')
  assert.equal(cell('a,b'), '"a,b"')
  assert.equal(cell('say "hi"'), '"say ""hi"""')
  assert.equal(cell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
  assert.equal(cell('@SUM(A1)'), "'@SUM(A1)")
  assert.equal(cell('-12.5'), '-12.5')
  assert.equal(cell(-3), '-3')
  assert.equal(cell(null), '')
  assert.equal(toCsv(['a', 'b'], [[1, 'x']]), 'a,b\r\n1,x\r\n')
})

test('growthVsBase measures growth against the base and ignores one bad day', async () => {
  const { growthVsBase } = await import('../src/earn.js')
  const day = 86_400_000
  const base: [number, number][] = []
  const tok: [number, number][] = []
  for (let i = 0; i <= 365; i++) {
    const solUsd = 100 + 30 * Math.sin(i / 20) // the base's dollar price swings
    base.push([i * day, solUsd])
    const ratio = 1.25 * (1 + 0.05 * (i / 365)) // 5% more SOL over the year
    tok.push([i * day, i === 200 ? solUsd * 2 : solUsd * ratio]) // one broken data point
  }
  const g = growthVsBase(tok, base)!
  assert.ok(Math.abs(g.growthPct - 5) < 0.2, `got ${g.growthPct}`)
  assert.equal(g.days, 365)
  assert.equal(growthVsBase(tok.slice(0, 10), base), null)
})

// ---------- Base (practice only) ----------

const AERO = '0x940181a94a35a4569e4529a3cdfb74e38fd98631'

test('a 0x address is a Base token, lowercased; anything else must be a Solana mint', () => {
  assert.equal(tokenAddress('0x940181a94A35A4569E4529A3CDfB74e38FD98631'), AERO)
  assert.equal(networkOf(AERO), 'base')
  assert.equal(networkOf('So11111111111111111111111111111111111111112'), 'solana')
  assert.throws(() => tokenAddress('0x1234'), BadRequest)
  assert.throws(() => tokenAddress('not-an-address'), BadRequest)
})

test('practice memos can name a Base token', () => {
  const wallet = '8Uw9UsWBfY3tmhpgNUjTY9MJho6Lv5xcmbxoVTvmnkwD'
  const memo = `Alioth practice: Buy $10.00 of AERO at $0.33 (CoinGecko) | alioth:v1|buy|${AERO}|30.3|0.33|AERO|${wallet}`
  assert.deepEqual(parseMemo(memo), { side: 'buy', mint: AERO, quantity: 30.3, priceUsd: 0.33, symbol: 'AERO', wallet })
  // Mixed-case or short 0x strings are not something Alioth wrote.
  assert.equal(parseMemo(memo.replace(AERO, AERO.toUpperCase().replace('0X', '0x'))), null)
})

test('the check says what it could not see on Base', () => {
  const evm = { ...base, mintAuthority: null, freezeAuthority: null, isHoneypot: false, network: 'base' as const }
  const r = runPreTradeCheck(evm)
  const ids = r.findings.map((f) => f.id)
  assert.ok(ids.includes('contract'))
  assert.equal(r.findings.find((f) => f.id === 'honeypot')?.level, 'ok')
  assert.ok(!ids.includes('mint') && !ids.includes('freeze'))
  // An info note alone does not change the verdict.
  assert.equal(r.verdict, 'looks-standard')
  // Solana tokens are unchanged.
  assert.ok(!runPreTradeCheck(base).findings.some((f) => f.id === 'contract'))
})

// ---------- Other chains (check and follow only) ----------

test('the check names the chain it could not see contract powers on', () => {
  const arb = { ...base, mintAuthority: null, freezeAuthority: null, isHoneypot: false, network: 'arbitrum', chainName: 'Arbitrum' }
  const r = runPreTradeCheck(arb)
  assert.match(r.findings.find((f) => f.id === 'contract')?.detail ?? '', /^On Arbitrum,/)
  assert.equal(r.findings.find((f) => f.id === 'honeypot')?.level, 'ok')
})

test('an order-book token is judged on trading volume, with no pool or contract findings', () => {
  const hl = {
    ...base,
    liquidityUsd: null,
    mintAuthority: null,
    freezeAuthority: null,
    isHoneypot: 'unknown',
    top10HolderPct: null,
    holderCount: null,
    largestHolder: null,
    network: 'hyperliquid',
    chainName: 'Hyperliquid',
    orderBook: true,
  }
  const busy = runPreTradeCheck({ ...hl, volume24hUsd: 40_000_000 })
  assert.equal(busy.findings.find((f) => f.id === 'liquidity')?.level, 'ok')
  assert.ok(!busy.findings.some((f) => f.id === 'contract' || f.id === 'honeypot'))
  // Missing holder data is said out loud, without changing the verdict.
  assert.equal(busy.findings.find((f) => f.id === 'holders')?.title, 'Holders not reported')
  assert.equal(busy.verdict, 'looks-standard')
  assert.equal(runPreTradeCheck({ ...hl, volume24hUsd: 20_000 }).findings.find((f) => f.id === 'liquidity')?.level, 'warn')
})

test('token addresses are checked against the chain they are on', () => {
  assert.equal(chainTokenAddress('0x912CE59144191C1204E64559FE8253A0E49E6548', 'evm', 'Arbitrum'), '0x912ce59144191c1204e64559fe8253a0e49e6548')
  assert.equal(chainTokenAddress('0x0D01DC56DCAACA66AD901C959B4011EC', 'hypercore', 'Hyperliquid'), '0x0d01dc56dcaaca66ad901c959b4011ec')
  assert.throws(() => chainTokenAddress('0x0d01dc56dcaaca66ad901c959b4011ec', 'evm', 'Arbitrum'), BadRequest)
  assert.throws(() => chainTokenAddress('So11111111111111111111111111111111111111112', 'evm', 'Arbitrum'), BadRequest)
  assert.equal(chainTokenAddress('So11111111111111111111111111111111111111112', 'solana', 'Solana'), 'So11111111111111111111111111111111111111112')
})

// ---------- Autopilot ----------

test('an autopilot memo carries its reason, and parses like any practice trade', () => {
  const memo =
    '[300] Autopilot Trend picker: #2 on CoinGecko’s 24-hour trending list for Solana. Alioth’s check: looks standard, with $2.1M of liquidity. | ' +
    'alioth:v1|buy|DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263|1000|0.00002|Bonk|8Uw9UsWBfY3tmhpgNUjTY9MJho6Lv5xcmbxoVTvmnkwD'
  assert.match(memoReason(memo) ?? '', /^#2 on CoinGecko’s 24-hour trending list for Solana\./)
  assert.equal(parseMemo(memo)?.symbol, 'Bonk')
  // Your own practice memos have no reason.
  assert.equal(memoReason('Alioth practice: Buy $10.00 of BONK at $0.00002 (CoinGecko) | alioth:v1|buy|x'), null)
})

test('a strategy’s cash is its starting money minus buys plus sells', () => {
  assert.equal(
    cashAfter([
      { side: 'buy', quantity: 10, priceUsd: 100 },
      { side: 'sell', quantity: 4, priceUsd: 150 },
    ]),
    START_USD - 1_000 + 600,
  )
})

const parts = [
  { mint: 'A', symbol: 'JitoSOL', what: 'staked SOL', target: 40 },
  { mint: 'B', symbol: 'jlUSDC', what: 'USDC lent', target: 30 },
  { mint: 'C', symbol: 'SPYx', what: 'S&P 500', target: 30 },
]

test('the steady mix invests its cash in target shares on its first run', () => {
  const orders = rebalance({ cashUsd: 10_000, firstRun: true, parts: parts.map((p) => ({ ...p, quantity: 0, priceUsd: 2 })) })
  assert.deepEqual(
    orders.map((o) => [o.side, o.mint, Math.round(o.quantity * o.priceUsd)]),
    [
      ['buy', 'A', 4_000],
      ['buy', 'B', 3_000],
      ['buy', 'C', 3_000],
    ],
  )
})

test('the steady mix rebalances only past 5 points of drift, selling before it buys', () => {
  const at = (a: number, b: number, c: number) =>
    rebalance({ cashUsd: 0, firstRun: false, parts: [a, b, c].map((v, i) => ({ ...parts[i]!, quantity: v, priceUsd: 1 })) })
  assert.deepEqual(at(4_300, 2_900, 2_800), [])
  const orders = at(5_000, 2_500, 2_500)
  assert.deepEqual(
    orders.map((o) => [o.side, o.mint, Math.round(o.quantity)]),
    [
      ['sell', 'A', 1_000],
      ['buy', 'B', 500],
      ['buy', 'C', 500],
    ],
  )
  assert.match(orders[0]!.reason, /drifted to 50\.0% of the mix; its share is 40%/)
})

// ---------- Lookup: what a shared address is ----------

const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const WSOL = 'So11111111111111111111111111111111111111112'
const pool = (network: string, addr: string, baseToken: string, quoteToken: string, reserve: number) => ({
  id: `${network}_${addr}`,
  type: 'pool',
  attributes: { address: addr, reserve_in_usd: String(reserve) },
  relationships: {
    base_token: { data: { id: `${network}_${baseToken}`, type: 'token' } },
    quote_token: { data: { id: `${network}_${quoteToken}`, type: 'token' } },
  },
})

test('a pool address opens the token the pool is for', () => {
  const pools = [pool('solana', 'PooL1111111111111111111111111111111111111', JUP, WSOL, 1_000_000)]
  assert.deepEqual(fromPoolSearch('PooL1111111111111111111111111111111111111', 'solana', pools), {
    kind: 'token',
    address: JUP,
    network: 'solana',
    via: 'pool',
  })
})

test('a token opens on the chain with the most money in its pools, unless a link names the chain', () => {
  const usdc = '0xaf88d065e77c8cc2239327c5edb3a432268e5831'
  const weth = '0x82af49447d8a07e3bd95bd0d56f35241523fbab1'
  const pools = [
    pool('arbitrum', '0x1111111111111111111111111111111111111111', weth, usdc, 5_000_000),
    pool('base', '0x2222222222222222222222222222222222222222', usdc, weth, 40_000),
    // A chain Alioth doesn't cover, whose id starts with a covered one's: ignored.
    pool('arbitrum_nova', '0x3333333333333333333333333333333333333333', usdc, weth, 90_000_000),
  ]
  assert.equal(fromPoolSearch(usdc, 'evm', pools)?.network, 'arbitrum')
  assert.equal(fromPoolSearch(usdc, 'evm', pools, 'base')?.network, 'base')
  // A hint for a chain the token has no pools on is ignored.
  assert.equal(fromPoolSearch(usdc, 'evm', pools, 'bsc')?.network, 'arbitrum')
  // Mixed-case input matches the lowercase ids CoinGecko uses.
  assert.equal(fromPoolSearch(usdc.toUpperCase().replace('0X', '0x'), 'evm', pools)?.via, 'token')
})

test('an address in no pool is not a token as far as the search can tell', () => {
  assert.equal(fromPoolSearch('vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg', 'solana', []), null)
})

test('address families and wallet addresses', () => {
  assert.equal(addressFamily(JUP), 'solana')
  assert.equal(addressFamily('0x9642b23ed1e01df1092b92641051881a322f5d4e'), 'evm')
  assert.equal(addressFamily('0x0d01dc56dcaaca66ad901c959b4011ec'), 'hypercore')
  assert.throws(() => addressFamily('hello'), BadRequest)
  assert.equal(walletAddress('0x9642B23ED1E01DF1092B92641051881A322F5D4E'), '0x9642b23ed1e01df1092b92641051881a322f5d4e')
  assert.equal(walletAddress(JUP), JUP)
  assert.throws(() => walletAddress('0x0d01dc56dcaaca66ad901c959b4011ec'), BadRequest)
})
