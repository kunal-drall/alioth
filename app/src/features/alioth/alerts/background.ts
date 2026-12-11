// Registered from index.js before the router loads: Android may start the JS runtime just to run this task.
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'

import { checkAlerts } from './check-alerts'

export const ALERTS_TASK = 'alioth-price-alerts'

TaskManager.defineTask(ALERTS_TASK, async () => {
  try {
    await checkAlerts()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

/** Every 15 minutes at most often: Android's floor for background work. The OS may run it less often to save battery. */
export async function ensureAlertsTask() {
  if (await TaskManager.isTaskRegisteredAsync(ALERTS_TASK)) return
  await BackgroundTask.registerTaskAsync(ALERTS_TASK, { minimumInterval: 15 })
}
