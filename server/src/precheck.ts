// Pre-trade check: turns CoinGecko onchain data into plain-language findings.
// Pure functions only, so the scoring is easy to test and explain. These are facts, not advice.

export type Level = 'ok' | 'info' | 'warn' | 'risk'

export interface Finding {
  id: string
  level: Level
  title: string
  detail: string
}

export interface CheckInput {
  symbol: string
  liquidityUsd: number | null
  oldestPoolCreatedAt: string | null
  mintAuthority: string | null
  freezeAuthority: string | null
  isHoneypot: string | boolean | null
  top10HolderPct: number | null
  holderCount: number | null
  largestHolder: { pct: number; label: string | null } | null
  developerHoldingPct: number | null
  gtScore: number | null
  gtVerified: boolean
  categories: string[]
  launchpad: { completed: boolean | null; graduationPct: number | null } | null
  /** Buy vs sell volume over the most recent trades CoinGecko returns, and the time span they cover. */
  recentFlow: { buysUsd: number; sellsUsd: number; window: string } | null
  now?: Date
}

export interface CheckResult {
  verdict: 'looks-standard' | 'be-careful' | 'high-risk'
  headline: string
  findings: Finding[]
}

const usd = (n: number) =>
  n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(0)}K` : `$${n.toFixed(0)}`

/** Issuers of stablecoins and tokenized stocks normally keep freeze/mint powers for compliance. */
export function isRegulatedAsset(categories: string[], gtVerified: boolean): boolean {
  if (!gtVerified) return false
  return categories.some((c) => /stablecoin|tokenized|real world|rwa|xstock|ondo/i.test(c))
}

function yes(v: string | boolean | null | undefined): boolean {
  return v === true || (typeof v === 'string' && v.toLowerCase() === 'yes')
}

export function runPreTradeCheck(input: CheckInput): CheckResult {
  const f: Finding[] = []
  const now = input.now ?? new Date()
  const regulated = isRegulatedAsset(input.categories, input.gtVerified)

  // 1. Liquidity: how much money sits in pools you would trade against.
  if (input.liquidityUsd === null) {
    f.push({ id: 'liquidity', level: 'warn', title: 'Liquidity unknown', detail: 'CoinGecko has no pool liquidity for this token, so prices may be unreliable.' })
  } else if (input.liquidityUsd < 50_000) {
    f.push({ id: 'liquidity', level: 'risk', title: `Very thin liquidity (${usd(input.liquidityUsd)})`, detail: 'Even small trades can move the price a lot, and selling later may be hard.' })
  } else if (input.liquidityUsd < 250_000) {
    f.push({ id: 'liquidity', level: 'warn', title: `Thin liquidity (${usd(input.liquidityUsd)})`, detail: 'Large trades will move the price. Check the price impact on your quote.' })
  } else {
    f.push({ id: 'liquidity', level: 'ok', title: `Liquidity ${usd(input.liquidityUsd)}`, detail: 'Enough money in pools for everyday trade sizes.' })
  }

  // 2. Pool age.
  if (input.oldestPoolCreatedAt) {
    const hours = (now.getTime() - new Date(input.oldestPoolCreatedAt).getTime()) / 3_600_000
    if (hours < 24) {
      f.push({ id: 'age', level: 'risk', title: 'Brand new (under 1 day)', detail: 'Its oldest trading pool is less than a day old. New tokens fail often.' })
    } else if (hours < 24 * 7) {
      f.push({ id: 'age', level: 'warn', title: `Young (${Math.floor(hours / 24)} days)`, detail: 'Its oldest trading pool is less than a week old.' })
    } else {
      const days = Math.floor(hours / 24)
      f.push({ id: 'age', level: 'ok', title: days >= 365 ? `Trading for ${Math.floor(days / 365)}+ years` : `Trading for ${days} days`, detail: 'Age of its oldest trading pool on CoinGecko.' })
    }
  }

  // 3. Mint authority: can someone create more tokens?
  if (yes(input.mintAuthority)) {
    f.push(
      regulated
        ? { id: 'mint', level: 'info', title: 'Issuer can create more tokens', detail: 'Normal for stablecoins and tokenized stocks: the issuer mints when people deposit.' }
        : { id: 'mint', level: 'risk', title: 'Creator can still mint more', detail: 'New tokens can be created at any time, which would dilute what you hold.' },
    )
  } else if (input.mintAuthority !== null) {
    f.push({ id: 'mint', level: 'ok', title: 'Supply is fixed', detail: 'No one can mint more of this token.' })
  }

  // 4. Freeze authority: can someone freeze your balance?
  if (yes(input.freezeAuthority)) {
    f.push(
      regulated
        ? { id: 'freeze', level: 'warn', title: 'Issuer can freeze balances', detail: 'Regulated issuers keep this power for compliance. Your tokens can be frozen.' }
        : { id: 'freeze', level: 'risk', title: 'Creator can freeze your tokens', detail: 'Whoever controls this token can stop you from selling or moving it.' },
    )
  } else if (input.freezeAuthority !== null) {
    f.push({ id: 'freeze', level: 'ok', title: 'Cannot be frozen', detail: 'No one can freeze your balance of this token.' })
  }

  // 5. Honeypot (can you sell?).
  if (yes(input.isHoneypot)) {
    f.push({ id: 'honeypot', level: 'risk', title: 'Flagged as a honeypot', detail: 'Buyers may be unable to sell. Avoid.' })
  }

  // 6. Holder concentration.
  if (input.top10HolderPct !== null) {
    const pct = input.top10HolderPct
    const level: Level = pct > 50 ? 'risk' : pct > 30 ? 'warn' : 'ok'
    const detail =
      level === 'ok'
        ? 'Ownership is fairly spread out.'
        : 'A few wallets hold a large share. If they sell, the price can drop fast. (Includes exchanges and pools.)'
    f.push({ id: 'holders', level, title: `Top 10 wallets hold ${pct.toFixed(0)}%`, detail })
  }
  if (input.largestHolder && input.largestHolder.pct > 20) {
    const who = input.largestHolder.label ? ` (${input.largestHolder.label})` : ''
    f.push({ id: 'whale', level: 'warn', title: `One wallet holds ${input.largestHolder.pct.toFixed(0)}%${who}`, detail: 'Could be an exchange, a pool or the team. Worth knowing before you buy.' })
  }

  // 7. Developer holdings.
  if (input.developerHoldingPct !== null && input.developerHoldingPct > 10) {
    f.push({
      id: 'dev',
      level: input.developerHoldingPct > 25 ? 'risk' : 'warn',
      title: `Creator holds ${input.developerHoldingPct.toFixed(0)}%`,
      detail: 'The wallet that launched the token still holds a large share.',
    })
  }

  // 8. Launchpad bonding curve.
  if (input.launchpad && input.launchpad.completed === false) {
    const g = input.launchpad.graduationPct
    f.push({ id: 'launchpad', level: 'risk', title: 'Still on a launchpad curve', detail: `It has not graduated to a normal pool yet${g !== null ? ` (${g.toFixed(0)}% of the way)` : ''}. Prices here are very volatile.` })
  }

  // 9. Recent sell pressure from actual trades.
  if (input.recentFlow) {
    const { buysUsd, sellsUsd, window } = input.recentFlow
    const total = buysUsd + sellsUsd
    if (total > 0) {
      const sellShare = sellsUsd / total
      const pct = (sellShare * 100).toFixed(0)
      if (sellShare > 0.65) {
        f.push({ id: 'pressure', level: 'warn', title: `Heavy selling: ${pct}% of recent volume`, detail: `${usd(sellsUsd)} sold vs ${usd(buysUsd)} bought over ${window}.` })
      } else {
        f.push({ id: 'pressure', level: 'ok', title: `Buys ${100 - Number(pct)}% / sells ${pct}%`, detail: `${usd(buysUsd)} bought vs ${usd(sellsUsd)} sold over ${window}.` })
      }
    }
  }

  // 10. GeckoTerminal trust score.
  if (input.gtScore !== null) {
    const s = input.gtScore
    f.push({
      id: 'gtscore',
      level: s < 30 ? 'warn' : 'info',
      title: `GT Score ${s.toFixed(0)}/100${input.gtVerified ? ' · verified' : ''}`,
      detail: 'CoinGecko\'s onchain trust score, based on pool, transactions, age, info and holders.',
    })
  }

  const risks = f.filter((x) => x.level === 'risk').length
  const warns = f.filter((x) => x.level === 'warn').length
  const verdict: CheckResult['verdict'] = risks > 0 ? 'high-risk' : warns >= 2 ? 'be-careful' : 'looks-standard'
  const headline =
    verdict === 'high-risk'
      ? `${input.symbol} has ${risks} serious red flag${risks > 1 ? 's' : ''}.`
      : verdict === 'be-careful'
        ? `${input.symbol} has ${warns} things to know before buying.`
        : `Nothing unusual found for ${input.symbol}.`

  const order: Record<Level, number> = { risk: 0, warn: 1, info: 2, ok: 3 }
  f.sort((a, b) => order[a.level] - order[b.level])
  return { verdict, headline, findings: f }
}
