import * as Notifications from 'expo-notifications';

/**
 * Schedules a gentle daily reading reminder. Android 13+ requires the runtime
 * notification permission, so this is only called after the user opts in.
 * Returns false if permission was not granted.
 */
export async function scheduleDailyReminder(hour: number, friday: boolean): Promise<boolean> {
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;

  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.setNotificationChannelAsync('reading', {
    name: 'Reading reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
  });

  await Notifications.scheduleNotificationAsync({
    content: { title: 'QUL', body: "A few minutes with the Qur'an today?" },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'reading' },
  });

  if (friday) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Jumuʿah', body: 'Friday reminder to read when you have a moment.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 6, hour: 9, minute: 0, channelId: 'reading' },
    });
  }
  return true;
}

export async function cancelReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
