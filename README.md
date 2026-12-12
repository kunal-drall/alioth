# Alioth: The Internet Invest App

Alioth is a beginner-friendly investing app for Solana Seeker and Android. You can find a token, see plain-language facts about it before you buy, and practice with live prices before you trade for real. Every cost is shown on its own line.

Website: [alioth.fun](https://alioth.fun). Download: [latest release](https://github.com/kunal-drall/alioth/releases/latest).

Alioth is a new project, built for the CoinGecko Long Tail: Seeker Mobile Apps track. The repository's first commit is from 10 December 2026.

- **Discover.** Trending tokens on Solana, plus four screeners: Safer movers, New but liquid, Widely held, and Big dips.
- **Browse by chain.** Solana, Base, Arbitrum, Robinhood Chain, Hyperliquid, Ethereum and BNB Chain, each with what's trending there and every coin in CoinGecko's category for it, largest first. Coins with under $50K in that chain's pools, where the check would call liquidity very thin, are left out, and stablecoins are hidden unless you ask. Any token on these chains gets the token page, chart and check. On EVM chains the check says it can't see the contract owner's powers; on Hyperliquid, where spot tokens trade on an order book, it judges a day's trading instead of pool liquidity. Alioth trades on Solana and practices on Base; on the other chains you can check tokens and follow prices. A pasted `0x` address opens on the chain it trades on.
- **Before you buy.** A pre-trade check built from CoinGecko onchain data. It covers liquidity, pool age, mint and freeze authority, honeypot flag, holder concentration, developer holdings, launchpad status, recent buy/sell flow, and GT Score. It gives a verdict of *Looks standard*, *Be careful*, or *High risk*, with every finding explained.
- **Scan to check.** Point the camera at any QR code that contains a token or a wallet, such as an address, a Solana Pay link, or an explorer link. Alioth opens the check for that token, or what that wallet holds.
- **Practice mode on devnet.** Paper trades at the live CoinGecko price, up to 200 a day. You sign each one with your wallet over Mobile Wallet Adapter, and Alioth pays the network fee. The trade is recorded onchain as a signed memo, and your practice portfolio is rebuilt from those memos.
- **Base, in practice.** Paste or open any Base token (a `0x` address) to get the same check, chart and *why it moved* from CoinGecko's Base data, and practice-trade it. Real trades on Base are on the [roadmap](docs/ROADMAP.md). For newer Base tokens, the check also says what CoinGecko can't see: whether the contract's owner can mint, pause or block wallets.
- **Autopilot.** Three rule-based strategies trade their own practice money: a *Trend picker* that buys tokens trending on Solana only if they pass Alioth's check, the same on Base, and a *Steady mix* of staked SOL, USDC lent on Jupiter Lend and the S&P 500 xStock. Every trade is a devnet memo that says why, from CoinGecko data. Put practice money into a strategy, or try to beat it in the weekly league.
- **Real trades on mainnet.** USDC to any token and back, routed by Jupiter. The quote shows the trading cost compared with the CoinGecko price, the Alioth fee, the most the network fee can be, and any refundable account deposit. The receipt prices each line with CoinGecko's 1-minute candle at the time of the trade.
- **Portfolio.** Your practice positions with P&L, and your real wallet holdings with unrealized and realized P&L. It also shows what moved your portfolio today.
- **Tokenized stocks.** Prices are the average across tokenized versions, and each Solana version is compared on price and liquidity.
- **Seeker perks.** Holders of the Seeker Genesis Token get 10x the daily practice trades (2,000 instead of 200). The server checks this on mainnet after the wallet signs. The app also shows your `.skr` name and an SKR price card.
- **Check with Alioth, from any app.** Select an address in Telegram, X, Chrome or any other app, or share a link to Alioth, and tap *Check with Alioth*. Alioth asks its server what the address is. A token opens its check on the chain it trades on, a pool link (DEX Screener, GeckoTerminal) opens the pool's token, and a wallet opens what it holds. Links from Solscan, Basescan, Etherscan, Arbiscan, BscScan, GeckoTerminal, DEX Screener and Birdeye carry their chain. The same works for anything pasted into Discover or scanned.
- **Any wallet.** Share, paste or scan a Solana or EVM wallet to see its holdings, value and unrealized P&L: Solana, or Ethereum, Base, Arbitrum, BNB Chain and Robinhood Chain together, with a filter per chain. On EVM chains, tokens with under $10K in their pools are left out, because wallets collect junk tokens with made-up prices. Tap a holding for its token page.
- **Look it up on the web.** Add any address to the site's link, such as `alioth.fun/<address>` or `alioth.fun/base/<address>`, to get the token's price, 7-day chart and check, or a wallet's holdings, without the app. On Android, *Open in Alioth* opens the same address in the app, and links to these pages open the app directly when it's installed (Android App Links).
- **Weekly practice league.** Ranked by the return on practice money since Monday 00:00 UTC, at CoinGecko's live prices. The board is rebuilt from the signed devnet memos, so anyone can audit it. When a week ends, its final standings are kept, valued at the prices of that moment.
- **Price alerts and a weekly digest.** Alerts fire as notifications, also when the app is closed. The digest is a weekly notification that opens *Your week*: your league place, practice results, the week's risers and fallers, and the themes that moved.
- **Home-screen widget.** *Rising today* shows the top movers on the home screen and opens the token on tap.
- **Earn on SOL and USDC.** Swap SOL into JitoSOL, Jito's staked SOL, or deposit idle USDC into Jupiter Lend as jlUSDC, and back. JitoSOL's yield is measured from CoinGecko price history, as how much more SOL one JitoSOL was worth after 12 months, not quoted from the issuer. Jupiter Lend's rate changes daily, so Alioth shows its current rate, labeled as Jupiter Lend's, next to jlUSDC's CoinGecko price, and checks onchain that Jupiter Lend's program issues jlUSDC. Practice mode can try either first at the live price.
- **Send and receive.** A QR code and address to receive. Send SOL or any token to an address or a `.skr` name, with a review screen that lists the network fee and any account deposit before the wallet signs.
- **Export.** A CSV of real trades, from CoinGecko's wallet trade history, or of practice trades, shared through Android's share sheet.
- **Add money with a card.** Buy USDC or SOL through Coinbase Onramp, on Coinbase's own page in a Chrome Custom Tab. It lands in the connected wallet. Shown only when the server has a Coinbase key.
- **Every fee on one page.** What each action costs: trading cost, Alioth fee, network fee, account deposits and slippage.
- **Trust and privacy.** What Alioth can and can't do with your money and data, and how to check it yourself: the [privacy policy](docs/PRIVACY.md), the release signing certificate and the open code.

> **APK:** [download the latest release](../../releases/latest) · **Demo video:** _link to be added_
>
> **To try it:** install the APK and a wallet that supports Mobile Wallet Adapter (on an emulator, `npx solana-mobile@latest device install fakewallet`). Connect, then make two practice trades: they cost nothing and put you on the weekly league.

| Discover | Before you buy | Practice trade | Receipt |
| --- | --- | --- | --- |
| ![Discover](docs/screenshots/discover.png) | ![Check](docs/screenshots/check.png) | ![Trade](docs/screenshots/trade.png) | ![Receipt](docs/screenshots/receipt.png) |

## Repository layout

```
app/      Expo (React Native) Android app, from the official Solana Mobile expo-kit-wallet template
server/   Small Node/Hono proxy: holds the CoinGecko key, builds quotes, prices receipts, sponsors practice trades
landing/  Static landing page and privacy policy (plain HTML, CSS and JS)
brand/    App icon, splash, dApp Store feature graphic
docs/     Roadmap, privacy policy, build plan, demo script and screenshots
```

## How CoinGecko API is used

All market data in Alioth comes from the CoinGecko API, through the Alioth server. **The app never contains a CoinGecko key.** It only calls the server (`EXPO_PUBLIC_ALIOTH_API_URL`), and the server adds the key to each request. Every screen that shows CoinGecko data carries the attribution *"Data provided by CoinGecko API"*, linked to coingecko.com/en/api.

| Alioth feature | CoinGecko endpoint(s) |
| --- | --- |
| Trending | `GET /onchain/networks/{network}/trending_pools` |
| Browse by chain | `GET /coins/markets?category={category}` with each chain's ecosystem category, such as `arbitrum-ecosystem` (largest first; stablecoins from the `stablecoins`, `bridged-stablecoins` and `yield-bearing-stablecoins` categories are left out), mapped to each chain's contract address with `GET /coins/list?include_platform=true`, then `GET /onchain/networks/{network}/tokens/multi/{addresses}` for liquidity in that chain's pools. Chain logos from `GET /asset_platforms` |
| Tokens on other chains | The token page, check, chart and *why it moved* rows below, with the token's network. A pasted `0x` address is found with `GET /onchain/search/pools?query={address}` |
| Screeners | `GET /onchain/pools/megafilter` (presets that filter on GT Score, the honeypot check, liquidity, volume, pool age and price change) |
| Token page | `GET /onchain/networks/solana/tokens/{address}?include=top_pools`, `…/tokens/{address}/info`, `…/tokens/{address}/pools` (main pools: pools whose reported reserve is over 100× their daily volume are dropped as fake), and the token's 24h change from `/onchain/simple/networks/solana/token_price` |
| Price chart | `GET /onchain/networks/solana/tokens/{address}/ohlcv/{minute\|hour\|day}` |
| Pre-trade check | `…/tokens/{address}/info` (mint/freeze authority, honeypot, GT Score, holder distribution, developer holdings, launchpad), `…/tokens/{address}/top_holders`, `…/tokens/{address}/trades` (buy/sell flow over recent trades), and pool ages from `top_pools` |
| Quote costs | `GET /onchain/networks/solana/tokens/multi/{addresses}`. Jupiter's route is compared with the CoinGecko price, which shows the true trading cost |
| Trade receipt | `…/tokens/{address}/ohlcv/minute?before_timestamp=` gives the market price in the minute of the trade |
| Practice trades and portfolio | `GET /onchain/simple/networks/solana/token_price/{addresses}` |
| Wallet portfolio and P&L | `GET /onchain/wallets/{address}/balances`, `GET /onchain/wallets/{address}/pnl`. A shared EVM wallet is read with `networks=eth,base,arbitrum,bsc,robinhood` and `reserve_in_usd_min=10000` |
| What a shared address is | `GET /onchain/search/pools?query={address}`: a pool's address opens its base token, and a token opens on the chain with the most money in its pools (or the chain its link names). A Solana address in no pool is read with RPC `getAccountInfo`: a mint or token account is a token, a system-owned or empty account is a wallet |
| Token logos | Image URLs from the endpoints above. The app loads them through the server's `/logo` route, because some CoinGecko image hosts refuse Android's HTTP client; the route fetches only from CoinGecko's own image hosts. |
| Tokenized stocks | `GET /rwas/markets?asset_type=stock`, `GET /rwas/{id}?tokens=true&tokenized_market_data=true` |
| Stock check | `GET /derivatives?rwa_ids={id}&contract_type=perpetual`: perpetual prices, compared with the tokenized versions |
| Movers, the widget and the digest | `GET /coins/megafilter` on Solana coins, ordered by 24h or 7d price change, with liquidity and market-cap floors |
| Themes | `GET /coins/categories` and `GET /coins/megafilter?category={id}` |
| Why it moved | `GET /insights?coin_id=`, `GET /news?coin_id=`, and `GET /coins/list?include_platform=true` to match CoinGecko coin IDs to Solana mints |
| Price alerts | `GET /onchain/simple/networks/solana/token_price/{addresses}`, checked every minute in the app and every 15 minutes in the background |
| Weekly league | Live prices from `/onchain/simple/networks/solana/token_price`; last week's final standings at `…/tokens/{address}/ohlcv/minute?before_timestamp=` for the moment the week ended |
| Autopilot | Trend pickers: `GET /onchain/networks/{solana\|base}/trending_pools?duration=24h`, then the pre-trade check on each candidate. Steady mix and every strategy's value: `/onchain/simple/networks/{network}/token_price`. JitoSOL's and jlUSDC's prices include what they earn, so no yield is assumed |
| Earn | `GET /coins/jito-staked-sol/market_chart` and `GET /coins/solana/market_chart` (daily, 365 days): the yield is the growth of JitoSOL's value in SOL, with each end taken as a 7-day median. `GET /coins/jupiter-lend-usdc/market_chart` and `GET /coins/usd-coin/market_chart` for jlUSDC's value in USDC |
| Export | `GET /onchain/networks/solana/wallets/{address}/trades` (cursor pagination) for real trades |
| Send | `…/tokens/multi/{addresses}` for the token's symbol and decimals |

The server caches responses briefly, between 20 seconds and 24 hours depending on the endpoint, and drops duplicate requests that are already in flight. It never sends the key or the upstream URL back to the app. Several endpoints (megafilter, top holders, trades, token OHLCV, and wallet balances and P&L) need a paid CoinGecko plan; Alioth targets the Analyst plan.

## How Solana Mobile is used

- **Official template.** The app is built on `expo-kit-wallet` from `npx solana-mobile@latest create`: Expo, `@solana/kit`, and `@wallet-ui/react-native-kit`.
- **Mobile Wallet Adapter.** Connect and disconnect use MWA. Practice trades use MWA `signTransactions`: the wallet signs a memo transaction that the server built with Alioth as the fee payer. The server checks that the signed message is the one it built and that the wallet's signature is valid. Only then does it add its own signature and submit. Real swaps use MWA `signAndSendTransactions` with `minContextSlot`.
- **Seeker Genesis Token.** `@solana-mobile/skr-genesis-token` shows a "Seeker verified" badge in the app. The server uses the same check to raise the practice limit from 200 to 2,000 trades a day for wallets that hold an SGT. The limit is only counted after the wallet has signed, so the address is proven.
- **.skr names.** `@solana-mobile/skr-domain` shows the wallet's primary `.skr` name in place of its address.
- **SKR.** A live price card for the Seeker ecosystem token (mint `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`).
- **Transfers.** The server builds a v0 transfer with the wallet as fee payer, a TransferChecked instruction for Token or Token-2022, and an idempotent account create. The wallet signs and sends it with MWA `signAndSendTransactions`. It refuses program, token-account and off-curve recipients, and tokens with a transfer hook or paused transfers.
- **Weekly league from the chain.** The board is rebuilt from devnet: a trade counts only if the fee payer is Alioth's sponsor and the wallet's signature is on the transaction, so a memo can't be forged into the league. A green tick marks wallets that hold a Seeker Genesis Token.
- **Autopilot wallets.** Each strategy signs its memos with its own devnet key, derived on the server from the sponsor's key, so no new secret exists and anyone can audit the strategies' trades on devnet. The strategies run once a day on the hosted server only.
- **Native Android only.** There is no web shell. The app uses Android's text-selection menu and share sheet (*Check with Alioth*), App Links for the website's address pages, a home-screen widget, notification channels and background tasks for alerts, the camera to scan QR codes, and haptics to confirm trades.

## Setup

Requirements: Node 22+, and a free Expo account for EAS Build. Testing on a device needs a phone or emulator with an MWA wallet installed. For an emulator, `npx solana-mobile@latest device install fakewallet` installs a test wallet.

### 1. Server

```bash
cd server
cp .env.example .env          # then fill in COINGECKO_API_KEY (never commit .env)
npm install
npm run sponsor:new           # writes a devnet fee-payer key into .env and prints its address
# fund it with devnet SOL: faucet.solana.com, `solana airdrop 1 <address> --url devnet`, or devnet-pow
npm run dev                   # http://localhost:8790/health
npm test
```

**Deploy.** `server/Dockerfile` builds a small production image (`node dist/index.js`) that runs on Railway, Render, Fly or any container host. Set the variables below in the host's environment settings, not in the image. The host must serve HTTPS, because the release APK only talks to an `https` server URL.

The hosted server for this repo runs on Railway at https://alioth-server-production.up.railway.app (`/health` shows its status). Railway builds it from this repository with `server/` as the root directory, using `server/railway.json` for the health check, and redeploys when files under `server/` change.

`server/.env.example`:

```
COINGECKO_API_KEY=
COINGECKO_PLAN=pro
SOLANA_MAINNET_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_DEVNET_RPC_URL=https://api.devnet.solana.com
DEVNET_SPONSOR_SECRET_KEY=
JUPITER_BASE_URL=https://lite-api.jup.ag/swap/v1
JUPITER_API_KEY=
ALIOTH_FEE_BPS=0
CDP_API_KEY_ID=
CDP_API_KEY_SECRET=
CDP_ONRAMP_SANDBOX=false
CDP_ONRAMP_REDIRECT_URL=
PORT=8790
RATE_LIMIT_PER_MINUTE=240
AUTOPILOT=
WEB_ORIGINS=
```

`WEB_ORIGINS` lists the websites allowed to call the API from a browser (the address pages), comma-separated. It defaults to `https://alioth.fun`, `https://www.alioth.fun` and `https://alioth-sigma.vercel.app`; add another domain here if the site moves. Off Railway, any `http://localhost` port is allowed too.

`AUTOPILOT` runs the autopilot strategies once a day. It's on by default on Railway and off elsewhere, so a local server that shares the sponsor key doesn't trade for them as well; set it to `on` or `off` to override.

**Card purchases (optional).** With a Coinbase Developer Platform *Secret* API key in `CDP_API_KEY_ID` and `CDP_API_KEY_SECRET`, the app shows *Add money*. The server creates a single-use Coinbase Onramp session (`POST https://api.cdp.coinbase.com/platform/v2/onramp/sessions`) for the connected wallet's Solana address, bound to the user's IP address. The app opens it in a Chrome Custom Tab. Coinbase takes the payment and runs identity checks, then sends USDC or SOL straight to the user's wallet. Alioth never sees card details or holds the funds. Without the key, the app hides card purchases.

### 2. App

The APK is built in the cloud with Expo's EAS Build, so no local Android SDK is needed. You need a free Expo account.

```bash
cd app
cp .env.example .env          # EXPO_PUBLIC_ALIOTH_API_URL: your server URL (not a secret)
npm install
npx eas-cli@latest login
npx eas-cli@latest init       # links the app to your Expo account (one time)
```

**Test on a phone or emulator: development build.** Mobile Wallet Adapter does not work in Expo Go.

```bash
npm run build:dev             # EAS builds a development APK; install it from the link EAS prints
npx expo start --dev-client   # serves the JavaScript; open the app on the phone
```

The development build loads the server URL from `app/.env` each time Metro starts. On a phone on the same Wi-Fi, use your computer's LAN address, for example `http://192.168.1.20:8790`. On an emulator, use `http://10.0.2.2:8790`. On a USB-connected phone, run `adb reverse tcp:8790 tcp:8790` and use `http://localhost:8790`.

**Release APK, for the GitHub release and the Solana dApp Store.**

```bash
npm run build:apk             # profile "dapp-store": a signed release APK (the dApp Store rejects .aab)
```

The `dapp-store` profile in `app/eas.json` sets `EXPO_PUBLIC_ALIOTH_API_URL` to the hosted server. For your own server, change it there.

Release APKs are signed with the EAS-held key whose certificate SHA-256 fingerprint is `44:01:60:22:B7:92:07:4B:C9:9D:8B:FA:65:95:BF:94:80:D3:21:46:1B:DA:50:70:98:2C:75:DB:C2:A3:B5:D9`. Check every new APK against it before publishing an update (`apksigner verify --print-certs`).

The build stops early if the server URL is missing, is not `https`, or points at localhost (`app/scripts/check-build-env.js`). Release builds cannot reach plain-HTTP servers. EAS creates and stores the signing key. Every update to the dApp Store listing must be signed with that same key, so back it up with `eas credentials` and keep it out of the repository.

With a local Android SDK (JDK 17), `npm run android` also builds and installs the development build directly.

`app/.env.example`:

```
EXPO_PUBLIC_ALIOTH_API_URL=http://10.0.2.2:8790
# EXPO_PUBLIC_SOLANA_MAINNET_RPC_URL=https://api.mainnet.solana.com
```

## Security notes

- The CoinGecko key and the devnet sponsor key live only in `server/.env`, which git ignores. The APK contains only the public server URL.
- The sponsor co-signs only a transaction that matches, byte for byte, the memo transaction it built for that order. Each order is recorded once (sending the same signed transaction again returns the first result, so the app can retry after a dropped connection), expires after 2 minutes, and is limited per wallet per day.
- The Coinbase key is a server secret like the others. Each Onramp link is single-use and tied to the requesting user's IP address, which the server takes from Railway's `X-Real-IP` header, not from a header the client can set.
- The server builds real swaps only from a quote it issued less than 60 seconds earlier. The user's wallet signs and sends them, and Alioth never holds funds.
- The pre-trade check states facts from CoinGecko data. It is not financial advice.
- Browsers may call the API only from Alioth's own site (`WEB_ORIGINS`), and only with `GET`, so other sites can't spend Alioth's CoinGecko quota from their visitors' browsers. The address pages insert API data as text, never as HTML, because token names are written by whoever made the token.

## Data attribution

Market and onchain data: [CoinGecko API](https://www.coingecko.com/en/api). Swap routing: Jupiter. USDC lending rate: Jupiter Lend.
