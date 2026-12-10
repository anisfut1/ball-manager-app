/**
 * `expo-notifications` simulé : comme les modules natifs iOS et Android, lire le jeton
 * prévient aussi les écouteurs. Jetons fictifs.
 */
export const push = {
  token: "jeton-fictif-1",
  granted: true,
  canAskAgain: false,
  listeners: new Set<(token: { data: string }) => void>(),
  requests: 0,
  /** Rotation du jeton par APNs ou FCM. */
  rotate(token: string) {
    push.token = token;
    for (const listener of push.listeners) listener({ data: token });
  },
  reset() {
    Object.assign(push, { token: "jeton-fictif-1", granted: true, canAskAgain: false, requests: 0 });
    push.listeners.clear();
  },
};

export const notificationsMock = {
  setNotificationHandler: () => undefined,
  addPushTokenListener: (listener: (token: { data: string }) => void) => {
    push.listeners.add(listener);
    return { remove: () => push.listeners.delete(listener) };
  },
  addNotificationReceivedListener: () => ({ remove: () => undefined }),
  addNotificationResponseReceivedListener: () => ({ remove: () => undefined }),
  getLastNotificationResponseAsync: async () => null,
  getPermissionsAsync: async () => ({ granted: push.granted, canAskAgain: push.canAskAgain }),
  requestPermissionsAsync: async () => {
    push.requests += 1;
    return { granted: push.granted };
  },
  getDevicePushTokenAsync: async () => {
    const data = push.token;
    for (const listener of push.listeners) listener({ data });
    return { data };
  },
  setNotificationChannelAsync: async () => null,
  AndroidImportance: { HIGH: 4 },
};
