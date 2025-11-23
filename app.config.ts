import { ExpoConfig, ConfigContext } from "expo/config";
import "dotenv/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  return {
    ...config,
    ios: {
      ...(config.ios ?? {}),
      bundleIdentifier: "com.nathankoerschner.know-your-time",
      supportsTablet: true,
    },
    android: {
      ...(config.android ?? {}),
      package: "com.nathankoerschner.know-your-time",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
    },
    extra: {
      ...config.extra,
      firebaseApiKey: process.env.FIREBASE_API_KEY,
      firebaseAuthDomain: process.env.FIREBASE_AUTH_DOMAIN,
      firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
      firebaseAppId: process.env.FIREBASE_APP_ID,
      openaiApiKey: process.env.OPENAI_API_KEY,
    },
  };
};
