// Google Identity Services, loaded at runtime from accounts.google.com/gsi/client.
declare const google: any;
interface Window { google?: any }
// Older Safari exposes the Web Audio constructor only under this prefixed name.
interface Window { webkitAudioContext?: typeof AudioContext }
