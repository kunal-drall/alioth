// index.js
import './polyfill'
// Background work must be defined before the router loads: Android may start the app just to run it.
import './src/features/alioth/alerts/background'
import 'expo-router/entry'
