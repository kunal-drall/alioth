# Alioth R0 alpha: build plan and hackathon entry

Status: in progress. Last updated 11 December 2026

R0 is the closed alpha from the MVP plan. Its first public outing is the CoinGecko **Long Tail** hackathon, **Seeker Mobile Apps** track. This document scopes the hackathon cut, maps it to the track rules, and lists what is left.

## 1. Track fit and eligibility

**Track:** Long Tail: Seeker Mobile Apps with CoinGecko Data (Solana Mobile × CoinGecko × Superteam).

**Why this track:**
- Alioth is a native Android app. The Consumer and Trading track pages both send native Android apps to the Seeker track, and one project can enter only one track.
- It had the fewest entries when we checked: 93, against 252 in Consumer and 291 in Trading.
- First to third place get the same USDC as the other tracks ($3,000 / $2,000 / $1,250). On top of that come Seeker phones and a CoinGecko Analyst plan.

**Key dates:**

| Date | What |
|---|---|
| 12 Dec, 23:59 UTC | Free Analyst API key form closes (we already have a key) |
| 15 Dec | Submissions close. Coverage says 23:59 UTC; confirm on the listing |
| 22 Dec | Winners announced |
| 31 Dec | Hackathon Analyst access ends. Alioth needs its own plan after that |

**Rule checklist:**

| Rule | How Alioth meets it | Status |
|---|---|---|
| Built during the hackathon (from 1 Dec) | First code written 10 Dec | ✅ |
| Start from an official template | Scaffolded with `npx solana-mobile@latest create` using the `expo-kit-wallet` template | ✅ |
| Native Android app (no PWA or webshell) | Expo / React Native development build | ✅ |
| Connect and sign through Mobile Wallet Adapter or Seeker Connect | MWA connect; `signTransactions` for devnet practice trades (server co-signs as fee payer); `signAndSendTransactions` for mainnet swaps | 🟡 code done; test on a device or emulator |
| CoinGecko data at the core, attributed wherever shown | Discover, screeners, pre-trade check, charts, quotes, receipts, portfolio P&L and stocks all run on CoinGecko. Every data screen shows "Data provided by CoinGecko API" | 🟡 server and app screens done; live data needs the API key |
| API key never in the APK | All CoinGecko calls go through `server/`. The key lives only in the server's environment | ✅ |
| Works on devnet or mainnet | Mainnet data and swaps; devnet practice trades | 🟡 code done; `server/Dockerfile` ready; needs a host and a funded devnet sponsor |
| Public GitHub repo, APK in a release, demo video of 3 minutes or less, README sections, 2–4 screenshots | README written with every required section; demo script in `docs/DEMO-SCRIPT.md`; repo, APK, screenshots and video still to do | 🟡 |
| Regional eligibility (Superteam Earn terms and CoinGecko's regional rules) | Not published on the pages we could read. Check the hackathon FAQ or ask in the builders Telegram | ⬜ to confirm |
| Prize payout | First to third place complete KYC with Solana Mobile. Phones ship subject to Seeker availability in the winner's country | note |

**Bonus points the track mentions, and how we take them:**
- **Seeker Genesis Token:** the "Seeker verified" badge comes with the template. Perk, enforced by the server: wallets holding an SGT get 2,000 practice trades a day instead of 200. The limit is counted only after the wallet signs, so the address is proven (`GET /v1/perks/:wallet`).
- **`.skr` domains:** shown in place of wallet addresses (the template has the helper).
- **SKR:** an SKR price card on the You tab.
- **Ready for the dApp Store:** a signed release APK (EAS `dapp-store` profile), app icon, feature graphic in `brand/`, and a privacy policy page in `landing/`.

**Other tracks.** A team can enter several tracks, but only with different projects. Alioth itself can go only to the Seeker track. We recommend putting the remaining days into one strong entry. If someone has spare time, a clearly separate project could go to Trading, for example a standalone execution-quality report for any wallet. Its repo, demo and use case would have to be its own. Reusing Alioth's app under another name risks being judged the same project.

## 2. Scope: what ships in the hackathon cut

R0 in the MVP plan covers wallets, funding, cash, Earn, Solana spot, tokenized stocks, insights, the pre-trade check, receipts and P&L. The track requires Mobile Wallet Adapter, and judges sign with the Fake Wallet. So the hackathon cut uses the phone's wallet and leaves out the parts that need embedded wallets, card payments or yield.

| Feature | Hackathon cut | Notes |
|---|---|---|
| Connect, Seeker badge, `.skr` name, Seeker perks, SKR price card | ✅ | Badge and `.skr` from the template; perk enforced server-side |
| **Discover**: trending tokens on Solana | ✅ | `trending_pools` |
| **Screeners**: Safer movers, New but liquid, Widely held, Big dips | ✅ | Pool `megafilter` (Analyst) |
| **Token page** with chart | ✅ | `tokens/{addr}`, `info`, token OHLCV |
| **Pre-trade check** in plain language | ✅ | `info` (mint and freeze authority, honeypot, holders, GT Score), `top_holders`, `trades`, top pools |
| **Scan to check**: camera QR or pasted address | ✅ | Phone-only feature; Solana Pay and address QR codes |
| **Practice trade** on devnet, network fee paid by Alioth | ✅ | Judges can sign without funds. The paper portfolio is rebuilt from onchain memos |
| **Real swap** on mainnet via Jupiter, signed in the wallet | ✅ | Quote shows the all-in cost against CoinGecko's price |
| **Receipt** after every trade | ✅ | Fill vs CoinGecko's 1-minute candle at trade time; fee, deposit and fill vs quote |
| **Portfolio and P&L** with "what moved it" | ✅ | Wallet `balances` and `pnl` (Analyst) |
| **Tokenized stocks** list and detail | ✅ | `rwas/markets` and `rwas/{id}`: Solana mints, liquidity, spread vs the tokenized average |
| Price alerts with push notifications | P1 | Background polling or Expo push. Ship if time allows |
| Home-screen widget | P2 | After the hackathon |
| Privy embedded wallets, card on-ramp, Earn, cross-chain, perps | Later | R0 continues after the hackathon (see MVP plan) |

## 3. The 3-minute judge flow

1. Install the APK. Open Alioth and connect with the Fake Wallet (or Seed Vault on a Seeker).
2. **Discover:** trending tokens and a screener such as Safer movers. Each row shows price, 24h change and liquidity.
3. Tap a token to see the **pre-trade check**, for example "Creator can still mint more", "Top 10 wallets hold 62%", "Heavy selling: 71% of recent volume".
4. **Scan:** point the camera at a token QR code and get the same check instantly.
5. **Practice buy $25** on devnet. The wallet asks for a signature, Alioth pays the fee, and the receipt links to Solana Explorer.
6. **Portfolio:** shows the practice position valued at CoinGecko's live price, plus real wallet holdings with P&L and what moved them.
7. **Stocks:** pick a stock and see its Solana tokens, issuer, liquidity and spread vs the tokenized average.
8. With funds, a **real swap**: quote, all-in cost, sign, then a receipt showing the fill against CoinGecko's price at that minute.

## 4. Architecture

```
Alioth app (Expo dev build, Android / Seeker)
  ├─ Mobile Wallet Adapter (@wallet-ui/react-native-kit): connect, signTransactions, signAndSendTransactions
  └─ HTTPS ──► Alioth server (Node, Hono)           ← the only place the CoinGecko key exists
                 ├─ CoinGecko Pro API (cached, rate-limited per IP)
                 ├─ Jupiter (quote + swap transaction)
                 ├─ Solana mainnet RPC (receipts, token-account check)
                 └─ Solana devnet RPC (practice trades: Alioth pays the fee, user co-signs)
```

**Server routes** (`server/src/index.ts`):

| Route | Purpose | CoinGecko endpoints |
|---|---|---|
| `GET /v1/discover/trending` | Trending tokens | `/onchain/networks/solana/trending_pools` |
| `GET /v1/screeners/:id` | Screener presets | `/onchain/pools/megafilter` |
| `GET /v1/tokens/:address` | Token page | `/onchain/networks/solana/tokens/{addr}`, `/info` |
| `GET /v1/tokens/:address/check` | Pre-trade check | `/info`, `/top_holders`, `/trades`, top pools |
| `GET /v1/tokens/:address/chart` | Price chart | `/tokens/{addr}/ohlcv/{timeframe}` |
| `GET /v1/prices` | Live prices | `/onchain/simple/networks/solana/token_price/{addrs}` |
| `GET /v1/wallets/:address/portfolio` | Holdings, P&L, movers | `/onchain/wallets/{addr}/balances`, `/pnl` |
| `GET /v1/stocks`, `/v1/stocks/:id` | Tokenized stocks | `/rwas/markets`, `/rwas/{id}`, `/tokens/multi/{addrs}` |
| `GET /v1/quote`, `POST /v1/swap` | All-in quote and swap transaction | `/tokens/multi/{addrs}` for prices and decimals |
| `GET /v1/receipts/:signature` | Trade receipt | 1-minute token OHLCV at block time |
| `POST /v1/practice/orders`, `/:id/submit`, `GET /v1/practice/:wallet` | Devnet practice trades and paper portfolio | prices for each trade and position |
| `GET /v1/perks/:wallet` | Seeker perks (SGT check on mainnet) | none |

**Security notes:**
- **The key stays on the server.** Upstream errors never echo URLs or headers.
- **Inputs are validated.** Every address and id is checked before it goes into an upstream path.
- **Swaps can't be swapped out.** `/v1/swap` builds only from a quote the server issued and stored, never from a client-supplied route.
- **The sponsor signs only what it built.**
  - It co-signs only after checking the signed message hash matches the order it created.
  - The user's signature must verify.
  - Each order can be submitted once.
  - Each wallet gets at most 200 practice trades a day.
  - The sponsor keypair is devnet-only.

## 5. Milestones to the deadline

| By | Milestone |
|---|---|
| 10 Dec | ✅ Scaffold from the official template, AI tools set up, server built with tests. All app screens written (Discover, token page and check, scan, practice and real trade, receipt, portfolio, stocks, profile and perks); typecheck, lint and Android bundle pass |
| 11 Dec | Add the CoinGecko key, fund the devnet sponsor, run on an emulator or device; practice trade end to end; fix what testing finds |
| 12 Dec | Real swap, receipts, portfolio and P&L, stocks. Server deployed. First APK build |
| 13 Dec | Seeker perks, polish, empty and error states, attribution on every screen. Alerts if time allows |
| 14 Dec | README (setup, `.env.example`, "How CoinGecko API is used", "How Solana Mobile is used", screenshots), GitHub release with APK, record the demo |
| 15 Dec | Submit early in the day (UTC) |

## 6. Needs from the team

- [x] **CoinGecko key:** put it in `server/.env` as `COINGECKO_API_KEY=...`. Don't paste it into chat or commit it.
- [x] **Devnet SOL:** fund the practice sponsor at https://faucet.solana.com. The address is printed by `npm run sponsor:new`, and `GET /health` shows it.
- [x] **Android build path**, one of:
  - local: install JDK 17 and Android Studio (SDK and emulator), then run `npm run android`;
  - cloud: an Expo account for EAS Build.
- [ ] **Server hosting:** pick a host (Railway, Render, Fly or Vercel) so the APK has a public backend URL.
- [ ] **Public GitHub repo:** create it when ready (the MVP plan files are git-ignored by default).
- [ ] **Regional eligibility:** confirm in the hackathon FAQ or the builders Telegram.
- [ ] **CoinGecko MCP in Claude Code:** run `/mcp` → `coingecko` → authenticate.
