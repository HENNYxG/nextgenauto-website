self.addEventListener('push', event => {
  const alert = event.data.json()
  event.waitUntil(self.registration.showNotification(alert.title, {
    body: alert.body, tag: alert.tag, icon: '/apple-touch-icon.png', data: { booking: alert.booking, sample: alert.sample, path: alert.path },
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const { booking, sample, path: alertPath } = event.notification.data
  const path = alertPath || '/admin/bookings?' + (sample ? 'sampleAlert=1' : 'booking=' + encodeURIComponent(booking))
  event.waitUntil(clients.openWindow(path))
})
