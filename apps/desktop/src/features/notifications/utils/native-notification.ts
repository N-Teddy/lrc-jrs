import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';

/** Shows an alert of the operating system, when the user allows it. */
export async function showNativeNotification(
  title: string,
  body: string,
): Promise<void> {
  try {
    const isAllowed =
      (await isPermissionGranted()) ||
      (await requestPermission()) === 'granted';
    if (isAllowed) sendNotification({ title, body });
  } catch (error) {
    console.error('Could not show the notification:', error);
  }
}
