import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.karyanirvahak.app',
  appName: 'Karya Nirvahak',
  webDir: 'android-www',
  server: {
    androidScheme: 'https',
    cleartext: true,
    allowNavigation: ['karya-nirvahak.vercel.app', '*'],
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
