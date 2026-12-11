import { useCallback, useEffect, useRef, useState } from 'react';
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { RawWalletAlert } from './types';

interface WalletListenerPlugin {
  isPermissionGranted(): Promise<{ granted: boolean }>;
  openNotificationSettings(): Promise<{ opened: boolean }>;
  consumeQueuedAlerts(): Promise<{ alerts: RawWalletAlert[] }>;
  addListener(
    eventName: 'walletAlert',
    listenerFunc: (alert: RawWalletAlert) => void
  ): Promise<PluginListenerHandle>;
}

const WalletListener = registerPlugin<WalletListenerPlugin>('WalletListener');

export async function checkWalletNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await WalletListener.isPermissionGranted();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function openWalletNotificationSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await WalletListener.openNotificationSettings();
  } catch {
    // ignore on unsupported platforms
  }
}

export function useWalletListener(onAlert: (alert: RawWalletAlert) => void) {
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [isNative] = useState<boolean>(() => Capacitor.isNativePlatform());
  const onAlertRef = useRef(onAlert);
  onAlertRef.current = onAlert;

  const checkPermission = useCallback(async (): Promise<boolean> => {
    if (!Capacitor.isNativePlatform()) {
      setPermissionGranted(false);
      return false;
    }
    try {
      const res = await WalletListener.isPermissionGranted();
      const granted = Boolean(res?.granted);
      setPermissionGranted(granted);
      return granted;
    } catch {
      return false;
    }
  }, []);

  const openSettings = useCallback(async (): Promise<void> => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await WalletListener.openNotificationSettings();
    } catch {
      // ignore on unsupported platforms
    }
  }, []);

  const flushQueuedAlerts = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const res = await WalletListener.consumeQueuedAlerts();
      const alerts = Array.isArray(res?.alerts) ? res.alerts : [];
      for (const alert of alerts) {
        onAlertRef.current(alert);
      }
    } catch {
      // ignore when plugin is unavailable
    }
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let disposed = false;
    let walletHandle: PluginListenerHandle | undefined;
    let appStateHandle: PluginListenerHandle | undefined;

    void checkPermission();
    void flushQueuedAlerts();

    void WalletListener.addListener('walletAlert', (alert) => {
      if (!disposed && alert) {
        onAlertRef.current(alert);
      }
    }).then((h) => {
      if (disposed) void h.remove();
      else walletHandle = h;
    });

    void App.addListener('appStateChange', ({ isActive }) => {
      if (!disposed && isActive) {
        void checkPermission();
        void flushQueuedAlerts();
      }
    }).then((h) => {
      if (disposed) void h.remove();
      else appStateHandle = h;
    });

    return () => {
      disposed = true;
      void walletHandle?.remove();
      void appStateHandle?.remove();
    };
  }, [checkPermission, flushQueuedAlerts]);

  return {
    isNative,
    permissionGranted,
    checkPermission,
    openSettings,
    flushQueuedAlerts,
  };
}
