import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'

export const ALERT_CHANNEL = 'price-alerts'
export const DIGEST_CHANNEL = 'weekly-digest'

// Show alerts as banners even while Alioth is open.
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
})

/** Android needs the channels before it will show the permission prompt. Returns whether notifications are allowed. */
export async function ensureNotificationPermission(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(ALERT_CHANNEL, {
    name: 'Price alerts',
    description: 'When a token you watch crosses the price you chose',
    importance: AndroidImportance.HIGH,
  })
  await Notifications.setNotificationChannelAsync(DIGEST_CHANNEL, {
    name: 'Weekly digest',
    description: 'Your week on Alioth, every Sunday evening',
    importance: AndroidImportance.DEFAULT,
  })
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!current.canAskAgain) return false
  return (await Notifications.requestPermissionsAsync()).granted
}

export function notify(input: { title: string; body: string; url: string; channelId: string }) {
  return Notifications.scheduleNotificationAsync({
    content: { title: input.title, body: input.body, data: { url: input.url } },
    trigger: { channelId: input.channelId },
  })
}

const DIGEST_ID = 'weekly-digest'

/** Sunday 18:00 local time, every week. Replaces any earlier schedule. */
export async function scheduleWeeklyDigest() {
  await Notifications.cancelScheduledNotificationAsync(DIGEST_ID).catch(() => undefined)
  await Notifications.scheduleNotificationAsync({
    identifier: DIGEST_ID,
    content: { title: 'Your week on Alioth', body: 'Your league place, what moved, and the themes that led. Tap to read.', data: { url: '/digest' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 18, minute: 0, channelId: DIGEST_CHANNEL },
  })
}

export async function cancelWeeklyDigest() {
  await Notifications.cancelScheduledNotificationAsync(DIGEST_ID).catch(() => undefined)
}

export async function isWeeklyDigestScheduled() {
  const all = await Notifications.getAllScheduledNotificationsAsync()
  return all.some((n) => n.identifier === DIGEST_ID)
}
