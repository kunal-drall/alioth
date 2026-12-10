# Alioth: The Internet Invest App

Alioth is a beginner-friendly investing app for Solana Seeker and Android. You can find a token, see plain-language facts about it before you buy, and practice with live prices before you trade for real. Every cost is shown on its own line.

- **Discover.** Trending tokens on Solana, plus four screeners: Safer movers, New but liquid, Widely held, and Big dips.
- **Before you buy.** A pre-trade check built from CoinGecko onchain data. It covers liquidity, pool age, mint and freeze authority, honeypot flag, holder concentration, developer holdings, launchpad status, recent buy/sell flow, and GT Score. It gives a verdict of *Looks standard*, *Be careful*, or *High risk*, with every finding explained.
- **Scan to check.** Point the camera at any QR code that contains a token, such as an address, a Solana Pay link, or an explorer link. Alioth opens the check for that token.
- **Practice mode on devnet.** Paper trades at the live CoinGecko price. You sign each one with your wallet over Mobile Wallet Adapter, and Alioth pays the network fee. The trade is recorded onchain as a signed memo, and your practice portfolio is rebuilt from those memos.
- **Real trades on mainnet.** USDC to any token and back, routed by Jupiter. The quote shows the trading cost compared with the CoinGecko price, the Alioth fee, the most the network fee can be, and any refundable account deposit. The receipt prices each line with CoinGecko's 1-minute candle at the time of the trade.
- **Portfolio.** Your practice positions with P&L, and your real wallet holdings with unrealized and realized P&L. It also shows what moved your portfolio today.
- **Tokenized stocks.** Prices are the average across tokenized versions, and each Solana version is compared on price and liquidity.
- **Seeker perks.** Holders of the Seeker Genesis Token get 10x the daily practice trades. The server checks this on mainnet after the wallet signs. The app also shows your `.skr` name and an SKR price card.

> **APK:** [download the latest release](../../releases/latest) · **Demo video:** _link to be added_

| Discover | Before you buy | Practice trade | Receipt |
| --- | --- | --- | --- |
| ![Discover](docs/screenshots/discover.png) | ![Check](docs/screenshots/check.png) | ![Trade](docs/screenshots/trade.png) | ![Receipt](docs/screenshots/receipt.png) |

## Repository layout

```
app/      Expo (React Native) Android app, from the official Solana Mobile expo-kit-wallet template
server/   Small Node/Hono proxy: holds the CoinGecko key, builds quotes, prices receipts, sponsors practice trades
docs/     Build plan and screenshots
```

## How CoinGecko API is used

All market data in Alioth comes from the CoinGecko API, through the Alioth server. **The app never contains a CoinGecko key.** It only calls the server (`EXPO_PUBLIC_ALIOTH_API_URL`), and the server adds the key to each request. Every screen that shows CoinGecko data carries the attribution *"Data provided by CoinGecko API"*, linked to coingecko.com/en/api.

| Alioth feature | CoinGecko endpoint(s) |
| --- | --- |
| Trending | `GET /onchain/networks/solana/trending_pools` |
| Screeners | `GET /onchain/pools/megafilter` (presets that filter on GT Score, the honeypot check, liquidity, volume, pool age and price change) |
| Token page | `GET /onchain/networks/solana/tokens/{address}?include=top_pools`, `GET /onchain/networks/solana/tokens/{address}/info` |
| Price chart | `GET /onchain/networks/solana/tokens/{address}/ohlcv/{minute\|hour\|day}` |
| Pre-trade check | `…/tokens/{address}/info` (mint/freeze authority, honeypot, GT Score, holder distribution, developer holdings, launchpad), `…/tokens/{address}/top_holders`, `…/tokens/{address}/trades` (buy/sell flow over recent trades), and pool ages from `top_pools` |
| Quote costs | `GET /onchain/networks/solana/tokens/multi/{addresses}`. Jupiter's route is compared with the CoinGecko price, which shows the true trading cost |
| Trade receipt | `…/tokens/{address}/ohlcv/minute?before_timestamp=` gives the market price in the minute of the trade |
| Practice trades and portfolio | `GET /onchain/simple/networks/solana/token_price/{addresses}` |
| Wallet portfolio and P&L | `GET /onchain/wallets/{address}/balances`, `GET /onchain/wallets/{address}/pnl` |
| Tokenized stocks | `GET /rwas/markets?asset_type=stock`, `GET /rwas/{id}?tokens=true&tokenized_market_data=true` |

The server caches responses briefly, between 20 seconds and 24 hours depending on the endpoint, and drops duplicate requests that are already in flight. It never sends the key or the upstream URL back to the app. Several endpoints (megafilter, top holders, trades, token OHLCV, and wallet balances and P&L) need a paid CoinGecko plan; Alioth targets the Analyst plan.

## How Solana Mobile is used

- **Official template.** The app is built on `expo-kit-wallet` from `npx solana-mobile@latest create`: Expo, `@solana/kit`, and `@wallet-ui/react-native-kit`.
- **Mobile Wallet Adapter.** Connect and disconnect use MWA. Practice trades use MWA `signTransactions`: the wallet signs a memo transaction that the server built with Alioth as the fee payer. The server checks that the signed message is the one it built and that the wallet's signature is valid. Only then does it add its own signature and submit. Real swaps use MWA `signAndSendTransactions` with `minContextSlot`.
- **Seeker Genesis Token.** `@solana-mobile/skr-genesis-token` shows a "Seeker verified" badge in the app. The server uses the same check to raise the practice limit from 50 to 500 trades a day for wallets that hold an SGT. The limit is only counted after the wallet has signed, so the address is proven.
- **.skr names.** `@solana-mobile/skr-domain` shows the wallet's primary `.skr` name in place of its address.
- **SKR.** A live price card for the Seeker ecosystem token (mint `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`).
- **Native Android only.** There is no web shell. The app uses the camera to scan QR codes and haptics to confirm trades.

## Setup

Requirements: Node 22+. Building the APK also needs JDK 17 and the Android SDK, or an EAS account. Testing on a device needs a phone or emulator with an MWA wallet installed. For an emulator, `npx solana-mobile@latest device install fakewallet` installs a test wallet.

### 1. Server

```bash
cd server
cp .env.example .env          # then fill in COINGECKO_API_KEY (never commit .env)
npm install
npm run sponsor:new           # writes a devnet fee-payer key into .env and prints its address
# fund that address with devnet SOL at https://faucet.solana.com
npm run dev                   # http://localhost:8790/health
npm test
```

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
PORT=8790
RATE_LIMIT_PER_MINUTE=240
```

### 2. App

```bash
cd app
cp .env.example .env          # EXPO_PUBLIC_ALIOTH_API_URL: your server URL (not a secret)
npm install
npm run android               # builds and installs the development build (MWA does not work in Expo Go)
```

On an emulator, `http://10.0.2.2:8790` reaches a server running on your computer. On a USB-connected phone, run `adb reverse tcp:8790 tcp:8790` and use `http://localhost:8790`.

`app/.env.example`:

```
EXPO_PUBLIC_ALIOTH_API_URL=http://10.0.2.2:8790
# EXPO_PUBLIC_SOLANA_MAINNET_RPC_URL=https://api.mainnet.solana.com
```

## Security notes

- The CoinGecko key and the devnet sponsor key live only in `server/.env`, which git ignores. The APK contains only the public server URL.
- The sponsor co-signs only a transaction that matches, byte for byte, the memo transaction it built for that order. Each order can be submitted once, expires after 2 minutes, and is limited per wallet per day.
- The server builds real swaps only from a quote it issued less than 60 seconds earlier. The user's wallet signs and sends them, and Alioth never holds funds.
- The pre-trade check states facts from CoinGecko data. It is not financial advice.

## Data attribution

Market and onchain data: [CoinGecko API](https://www.coingecko.com/en/api). Swap routing: Jupiter.
