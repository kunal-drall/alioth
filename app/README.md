# Alioth app

The Expo (React Native) Android app for Alioth, built on the official Solana Mobile `expo-kit-wallet` template.
See the [root README](../README.md) for features, setup, and how the app uses CoinGecko and Solana Mobile.

```bash
cp .env.example .env    # EXPO_PUBLIC_ALIOTH_API_URL = your Alioth server
npm install
npm run android         # development build; Mobile Wallet Adapter does not work in Expo Go
npm run typecheck && npm run lint
```

Code map:

- `src/app/`: routes (expo-router). There are four tabs (Discover, Stocks, Portfolio, Profile), plus token, trade, receipt, scan, and stock screens.
- `src/features/alioth/`: Alioth screens, the API client (`api.ts`), queries, and the trade hooks (`use-trade.ts`: MWA signing).
- `src/features/wallet`, `cluster`, `shell`, `core`: template pieces Alioth still uses (wallet provider, connect button, `.skr` name, SGT badge, theme).
