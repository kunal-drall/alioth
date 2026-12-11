import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'

import { reloadAlerts } from './alerts-store'
import { checkAlerts } from './check-alerts'

/**
 * While Alioth is open, check alerts every minute and when it comes to the foreground (the background task
 * can't run more often than every 15 minutes). Also opens the screen a tapped notification points to.
 */
export function useAlertWatcher() {
  const router = useRouter()

  useEffect(() => {
    const run = () =>
      void checkAlerts()
        .catch(() => 0)
        .finally(reloadAlerts)
    run()
    const timer = setInterval(run, 60_000)
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') run()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [])

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as never)
    }
    open(Notifications.getLastNotificationResponse())
    const sub = Notifications.addNotificationResponseReceivedListener(open)
    return () => sub.remove()
  }, [router])
}
