import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

let notifInitialized = false;

export async function initNotifications(): Promise<void> {
  if (notifInitialized) return;
  notifInitialized = true;

  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
      await LocalNotifications.createChannel({
        id: 'dmamy_chat',
        name: "Obrolan Anggota D'mamy",
        description: 'Notifikasi pesan masuk antar anggota komunitas',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
      });
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  } catch {
    // Ignore permission errors on unsupported environments
  }
}

export async function notifyNewChatMessage(senderName: string, text: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483647),
            title: `Pesan baru dari ${senderName}`,
            body: text.slice(0, 140),
            channelId: 'dmamy_chat',
            schedule: { at: new Date(Date.now() + 100) },
          },
        ],
      });
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
      new Notification(`Pesan baru dari ${senderName}`, {
        body: text.slice(0, 140),
        icon: '/pwa-192x192.png',
      });
    }
  } catch {
    // Ignore notification scheduling errors
  }
}
