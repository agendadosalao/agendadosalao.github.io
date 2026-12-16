/* Recebe as notificações do app (Firebase Cloud Messaging) mesmo com o app fechado. */
importScripts('https://cdn.jsdelivr.net/npm/firebase@10.12.2/firebase-app-compat.js');
importScripts('https://cdn.jsdelivr.net/npm/firebase@10.12.2/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: "AIzaSyBpCcUJvGNbCwnL16Hl0ovfgbSbbZmNFls",
  authDomain: "mural-salao.firebaseapp.com",
  projectId: "mural-salao",
  storageBucket: "mural-salao.firebasestorage.app",
  messagingSenderId: "860418941061",
  appId: "1:860418941061:web:0c3708fcc88205793689ec"
});
firebase.messaging();
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
