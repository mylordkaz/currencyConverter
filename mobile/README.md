# Tsuuka

An iOS currency converter built with Expo and React Native. It supports fiat and cryptocurrency conversions, a saved currency list, and drag-to-reorder rows.

## Development

Use Node.js 22.13+ or 24+, then install dependencies:

```sh
npm ci
cp .env.example .env
```

Set `EXPO_PUBLIC_API_URL` in `.env` to the deployed rates worker or a local worker. On a physical iPhone, use your computer's LAN IP instead of `localhost`.

```sh
npm run ios
```

The worker must provide `GET /api/fiat?base=USD` and `GET /api/crypto`. Fiat rates are units per USD; crypto rates are USD per coin. The worker source is in `../worker`.

Rates refresh when the app returns to the foreground. Use Refresh or pull down the currency list to update manually; failed requests expose Retry. Existing rates stay visible if a refresh fails, and requests time out after 15 seconds.

The amount field uses the device's number format, accepts decimal-comma input, and groups thousands as you type. A single ambiguous separator follows the device locale: `1,234` means 1234 in English and 1.234 in German. Malformed or overflowing amounts show a validation message instead of a zero conversion.

## Checks

```sh
npm run lint
npx tsc --noEmit
npm test -- --runInBand --watch=false --watchman=false
npx expo export --platform ios
```

Tests cover conversion math, localized amounts, invalid results, request recovery, foreground refresh, saved preferences, and currency UI behavior.

## Production

```sh
npx eas-cli build --platform ios --profile production
```

The production API URL is configured in `eas.json`. Rate data comes from a daily feed; the date shown in the header is its source date.
