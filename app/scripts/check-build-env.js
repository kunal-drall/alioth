// EAS runs this on the build server before installing dependencies (package.json "eas-build-pre-install").
// It stops a release APK from shipping with a localhost or plain-http server URL, which a release build cannot reach.
const profile = process.env.EAS_BUILD_PROFILE
const url = process.env.EXPO_PUBLIC_ALIOTH_API_URL

if (profile && profile !== 'development') {
  if (!url || !/^https:\/\/[^/]+/.test(url) || /localhost|127\.0\.0\.1|10\.0\.2\.2/.test(url)) {
    console.error(
      `EXPO_PUBLIC_ALIOTH_API_URL must be the public https URL of the Alioth server for the "${profile}" profile (got "${url ?? ''}").\n` +
        'Set it in eas.json under build.' +
        profile +
        '.env, or with: eas env:create --environment production --name EXPO_PUBLIC_ALIOTH_API_URL --value https://... --visibility plaintext',
    )
    process.exit(1)
  }
}
console.log(`Alioth build check passed (profile: ${profile ?? 'local'}, server: ${url ?? 'from .env'})`)
