# Alioth privacy policy

Last updated: 12 December 2026. This covers the Alioth Android app, the Alioth server it talks to, and the website's address pages. The same policy is on the website as `landing/privacy.html`.

Alioth has no accounts, no email sign-up, no ads and no trackers. Your keys stay in your wallet app. We don't sell your data or share it for advertising.

## Your keys and your money

- Your wallet app (for example Seeker's built-in wallet, Phantom or Solflare) holds your keys. Alioth never sees them, never holds your funds and can't move them.
- Every real trade, send and Earn swap is signed in your wallet, after Alioth has shown you every cost.
- Practice trades are memos on Solana devnet. Your wallet signs each memo, and Alioth's server adds its signature only to pay the devnet network fee. No real money is involved.

## What the app sends to the Alioth server

- **Your wallet's public address**, when you open your portfolio, export trades, get a quote, trade, send, make a practice trade or open the league. The server uses it to fetch your holdings and profit and loss, rebuild your practice history, and check whether you hold a Seeker Genesis Token.
- **Token addresses** you open, check, scan or trade, on any chain Alioth covers.
- **Addresses you share to Alioth, paste or scan.** The server asks CoinGecko, and for some Solana addresses a Solana RPC node, whether the address is a token or a wallet. For a wallet, including someone else's, it fetches what that wallet holds. Only the address is sent, never the rest of the text you shared.
- **The trades you ask for:** the token, the amount, and whether you're buying or selling, plus the memo transaction your wallet signed for a practice trade.
- **Your IP address**, with every request. The server uses it, in memory only, to limit how many requests one device can make each minute. It also passes it to Coinbase if you use Add money (see below).

A public address is not a secret: anyone can look it up on Solana. It does link what you do in Alioth to your history on the blockchain, which is why it's listed here.

## Services that receive data

| Service | What it receives | Why |
|---|---|---|
| [CoinGecko](https://www.coingecko.com/en/api) | Token addresses; your wallet address for portfolio, profit and loss, and export; wallet addresses you share, paste or scan | Market and onchain data. Alioth's server makes these calls, so the app holds no CoinGecko key. |
| [Jupiter](https://jup.ag) | Your wallet address and the trade's tokens and amount | Building swap quotes and transactions, for real trades and Earn |
| Solana RPC nodes | Your wallet address | Reading balances, practice memos, the Seeker Genesis Token and `.skr` names, and sending practice trades to devnet. The app reads `.skr` names and the Seeker badge from Solana's public nodes directly. |
| [Coinbase](https://www.coinbase.com) | Your wallet address, the asset and amount, and your IP address, only if you use Add money | Opening a card purchase in Coinbase's own checkout, under Coinbase's privacy policy |
| [Railway](https://railway.com) | Request logs: IP address, request path (which can include a wallet or token address) and time | Hosting the Alioth server |
| Your wallet app | The transactions and messages you approve | Signing |

## What is stored, and where

- **Nothing in a database.** The server keeps only short-lived data in memory: copies of market data for between 20 seconds and 24 hours, quotes for a few minutes, today's practice-trade count for each wallet, and rate-limit counters. It's all gone when the server restarts.
- **Practice trades**, including practice money you put into an autopilot strategy, are memos on Solana devnet signed by your wallet. Like everything on a blockchain, they are public, permanent and linked to your wallet's address.
- **The weekly league** is rebuilt from those memos. If you make two practice trades in a week, the league shows your wallet address, or your `.skr` name if you have one, with your results.
- **On your phone:** your price alerts, your network choice (practice or real), your wallet app's authorization, and a cache of data the app has already fetched. To check price alerts, the app asks the server for those tokens' prices, without your wallet address.

## What Alioth never gets

- Your private keys or recovery phrase.
- Your name, email address or phone number. There are no accounts.
- Pictures from your camera.

## Camera

Alioth uses the camera only to scan QR codes. The image is read on your phone to find a token or wallet address. It isn't saved or sent anywhere; only the address it finds is used.

## No ads, no trackers

The app has no ads, no analytics and no third-party tracking.

The website has none either. It's hosted on Vercel, which keeps request logs that include your IP address, and loads its fonts from Google Fonts. When you open an address page (the site's link followed by a token or wallet address), your browser sends that address to the Alioth server, as the app does, and loads the token's logo from CoinGecko's image servers.

## Children

Alioth is not meant for anyone under 18.

## Changes and contact

If any of this changes, we'll update this page and the date at the top. Questions: open an issue at https://github.com/kunal-drall/alioth/issues.
