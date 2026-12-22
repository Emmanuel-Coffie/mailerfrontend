/* GreenHaul Field notifications. It only shows push messages; it never stores pages or data. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // Show the general notice below.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "GreenHaul Field", {
      body: message.body || "Open the app to see what’s new.",
      icon: "/field-icon-192.png",
      tag: message.tag || undefined,
      data: { url: message.url },
    }),
  );
});

/** Only pages of the field app can be opened from a notification. */
function destination(value) {
  try {
    const url = new URL(value || "/field", self.location.origin);
    if (url.origin === self.location.origin && /^\/field(\/|$)/.test(url.pathname)) return url.href;
  } catch {
    // Fall through to the home screen.
  }
  return new URL("/field", self.location.origin).href;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = destination(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).pathname.startsWith("/field"));
      if (open) {
        try {
          await open.focus();
          await open.navigate(url);
          return;
        } catch {
          // The page cannot be steered; open a new one instead.
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
