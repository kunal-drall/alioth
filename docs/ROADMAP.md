# Alioth roadmap

Status of every release stage, R0 to R3. Updated 12 December 2026, for app 0.5.0.

Alioth's goal: understand what you're buying, see the full cost before you buy, and know what happened to your money afterwards. Each stage moves on only when its gate is met.

Status: **Done** · **In progress** · **After the deadline** (after 15 Dec 2026) · **Not started** · **Won't build**

## R0: closed alpha

Android and Seeker, 20–50 testers in the launch market.

| Feature | Status | Notes |
|---|---|---|
| Wallet connection through Mobile Wallet Adapter | Done | Seeker's built-in wallet, Phantom, Solflare |
| Privy wallets (sign in with email, Google or Apple) | After the deadline | Comes with real Base trading in R1 |
| Receive and send | Done | Addresses and `.skr` names |
| Card purchases (Coinbase) | Built, switched off | Turns on when the Coinbase API keys are added to the server. Coinbase's hosted checkout now asks buyers to sign in to Coinbase |
| Earn on SOL | Done | JitoSOL; yield measured from CoinGecko price history |
| Earn on USDC | Done | Jupiter Lend (jlUSDC); Jupiter Lend's current rate, labeled as theirs |
| Automatic sweep of idle USDC into Earn | Not started | Earn is a manual, opt-in swap for now |
| Discover: trending, movers, themes, why it moved | Done | CoinGecko insights and news |
| Pre-trade check for tokens and stocks | Done | Mint and freeze powers, holders, liquidity, pool age, stock issuer powers |
| Real trades on Solana | Done | Jupiter, with every cost itemized before you sign |
| Tokenized stocks | Done | xStocks, traded on Solana |
| Receipts, P&L and CSV export | Done | Receipts priced with CoinGecko's 1-minute candle |
| Practice trades | Done | 200 a day, 2,000 with a Seeker Genesis Token |
| Solana dApp Store listing | In progress | Publisher profile started 12 Dec. The portal uploads the APK and signs with a browser wallet used only for publishing. Icon and banner in [dapp-store](dapp-store/); terms of use at alioth.fun/terms.html |
| Tester round | Not started | |

**Gate:** most testers fund and trade unaided; a meaningful share come back in week 2 for the digest; no fee or receipt mismatches.

## R1: public MVP

| Feature | Status | Notes |
|---|---|---|
| One EVM chain: Base, in practice | Done (0.4.0) | Trending on Base, and the check, charts, *why it moved* and practice trades for any Base token, from CoinGecko's Base data |
| Google Pay | After the deadline | Only through Coinbase's Headless Onramp, which serves US users with US phone numbers and needs approval from Coinbase and Google |
| Samsung Pay | After the deadline | Through Stripe's Crypto Onramp, which needs Stripe's approval; which countries it serves is not confirmed |
| One EVM chain: Base, real trades | After the deadline | Privy EVM wallet plus Relay: Solana USDC in, the Base token out, and back |
| Price alerts | Done | Stored on the phone; work while the app is closed |
| Home-screen widget | Done | Today's risers |
| Weekly digest | Done | Your week: league place, movers and themes |
| Key export | After the deadline | Needed once Privy wallets exist |
| Trust page | Done (0.4.0) | Trust and privacy screen in the app, plus the [privacy policy](PRIVACY.md) |
| iOS, with stocks and Earn switched off | After the deadline | Mobile Wallet Adapter is Android-only, so iOS needs Privy first |

**Gate:** stuck cross-chain orders stay rare and get resolved; legal and app-store checks pass.

### How real Base trades will work

- **Wallet.** A Privy embedded EVM wallet, created when you sign in with your Solana wallet (Sign-In-With-Solana over Mobile Wallet Adapter), so there's no seed phrase to write down. Key export comes with it, through Privy's hosted page.
- **Route.** Relay moves USDC from your Solana wallet into the Base token in one order, and back. Relay can also top up a little ETH for gas, so you never need to buy ETH first. The quote will itemize Relay's fees next to the trading cost against CoinGecko's price, as Solana quotes do now.
- **Receipts.** Relay's order status (waiting, pending, success, refund) becomes the receipt, priced with CoinGecko's minute candle on Base.
- **Secrets.** Privy's app secret and Relay's API key stay on the server. The app ships only Privy's public app and client IDs.
- **Before it ships:** a test order on Relay's testnet to confirm the Solana-side transaction, and a stuck-order playbook (Relay refunds failed orders on the origin chain).

## R2: Pro

| Feature | Status | Notes |
|---|---|---|
| Hyperliquid perps with guardrails | Not started | Leverage cap, stop-loss on by default, liquidation price in plain words |
| Perps practice on Hyperliquid's testnet | Not started | |

**Gate:** users ask for it; blocking by country works; a legal review is done.

## R3: expansion

| Feature | Status |
|---|---|
| More EVM chains | Not started |
| Robinhood Chain stock tokens | Not started |
| Web app | Not started |
| The EU, through a licensed partner | Not started |
| Solana post-quantum keys, once they're live | Not started |
| Alioth's own cross-chain route, once volume justifies it | Not started |

**Gate:** per-country and per-feature checks.

## Added beyond the plan

| Feature | Status | Notes |
|---|---|---|
| Weekly practice league | Done | Ranked by return on practice money, rebuilt from signed devnet memos |
| Seeker Genesis Token perk | Done | 10x practice trades and a green tick in the league |
| Check with Alioth from any app | Done | Select a token or wallet address in any app, or share a link |
| Any wallet's holdings | Done (0.5.0) | Paste, scan or share a Solana or EVM wallet to see what it holds |
| Address pages | Done (0.5.0) | alioth.fun/<address> shows a token's price, chart and check, or a wallet's holdings |
| Autopilot strategies in practice | Done (0.4.0) | Trend picker (Solana), Base trend picker and Steady mix trade their own practice money and explain every trade from CoinGecko data. The trend pickers only buy tokens that pass Alioth's check. You can put practice money in, and they play in the league |
| Risk labels on the widget and movers | Not started | They list today's biggest risers, some of which Alioth's check rates high risk |

## Decided against

| Idea | Why |
|---|---|
| Sniper bots and launch bundling | They work against beginners, and Alioth's own check flags bundled tokens |
| Apple Pay | Alioth is an Android app, and Coinbase's Apple Pay and Google Pay checkout is US-only, while the US is left out at launch |
