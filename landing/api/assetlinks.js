// Serves https://alioth.fun/.well-known/assetlinks.json (vercel.json rewrites that path here).
//
// This is a function, not a static file, because Solana's Digital Asset Links verifier, which Mobile
// Wallet Adapter wallets use to check that an app really is alioth.fun, accepts only a Content-Type of
// exactly "application/json". Vercel serves static .json files as "application/json; charset=utf-8",
// so wallets showed "Verification failed" at connect. Android's App Links check reads the same file.
//
// The fingerprint is the SHA-256 of the certificate EAS signs the Android app with.
const statements = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'com.aliothinvest.app',
      sha256_cert_fingerprints: [
        '44:01:60:22:B7:92:07:4B:C9:9D:8B:FA:65:95:BF:94:80:D3:21:46:1B:DA:50:70:98:2C:75:DB:C2:A3:B5:D9',
      ],
    },
  },
]

const body = JSON.stringify(statements, null, 2) + '\n'

module.exports = (req, res) => {
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600')
  res.end(body)
}
