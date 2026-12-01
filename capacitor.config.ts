import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: "io.ionic.demo.pg.cap.ng",
  appName: "Farmacia App",
  npmClient: "npm",
  webDir: "www",
  server: { androidScheme: "http", cleartext: true },
};

export default config;
