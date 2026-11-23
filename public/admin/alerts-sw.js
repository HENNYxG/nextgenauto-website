self.addEventListener('push', event => {
  const alert = event.data.json()
  event.waitUntil(self.registration.showNotification(alert.title, {
    body: alert.body, tag: alert.tag, icon: '/apple-touch-icon.png', data: { booking: alert.booking, sample: alert.sample },
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const { booking, sample } = event.notification.data
  const path = '/admin/bookings?' + (sample ? 'sampleAlert=1' : 'booking=' + encodeURIComponent(booking))
  event.waitUntil(clients.openWindow(path))
})
