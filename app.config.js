export default {
  expo: {
    name: "Alrahma Academy",
    slug: "mkz",
    version: "3.1.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#F8F3E7"
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.abdifatah.mkz",
      buildNumber: "9",
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        UIBackgroundModes: ["remote-notification"],
        NSCalendarsUsageDescription: "This app requires calendar access to select dates for attendance."
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      edgeToEdgeEnabled: true
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    plugins: ["expo-font", "@react-native-community/datetimepicker", "expo-notifications"],
    extra: {
      eas: {
        projectId: "d9f1aad1-1d7e-4c7d-a4c5-a7e89e2aa602"
      },
      // API Keys - Set via EAS secrets for production builds
      // Run: eas secret:create --name GEMINI_API_KEY --value your_key_here
      geminiApiKey: process.env.GEMINI_API_KEY || ""
    },
    owner: "hygalac",
    runtimeVersion: "3.1.0",
    updates: {
      url: "https://u.expo.dev/16b53029-08fb-4d52-9373-d9cd3059c432"
    }
  }
};

