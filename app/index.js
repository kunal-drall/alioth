// index.js
import './polyfill'
// Background work must be defined before the router loads: Android may start the app just to run it.
import './src/features/alioth/alerts/background'
import { registerWidgetTaskHandler } from 'react-native-android-widget'

import { widgetTaskHandler } from './src/features/alioth/widget/widget-task-handler'
import 'expo-router/entry'

registerWidgetTaskHandler(widgetTaskHandler)
