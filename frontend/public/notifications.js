self.addEventListener('push', event=>{
  const message=event.data?.json();
  event.waitUntil(self.registration.showNotification(message?.title||'JINJA Laundry',{body:message?.body||'Ada pembaruan pesanan.'}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
