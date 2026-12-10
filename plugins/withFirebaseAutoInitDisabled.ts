import { AndroidConfig, withAndroidManifest, type ConfigPlugin } from "expo/config-plugins";

/**
 * Aucun identifiant ne part vers Google avant que l'app demande le jeton push,
 * donc après l'autorisation (docs/PUSH.md). `getDevicePushTokenAsync` fonctionne
 * toujours : il demande le jeton explicitement.
 */
const FLAGS = {
  firebase_messaging_auto_init_enabled: "false",
  firebase_analytics_collection_deactivated: "true",
};

export function disableFirebaseAutoInit(manifest: AndroidConfig.Manifest.AndroidManifest): AndroidConfig.Manifest.AndroidManifest {
  AndroidConfig.Manifest.ensureToolsAvailable(manifest);
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  for (const [name, value] of Object.entries(FLAGS)) {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, name, value);
    const item = application["meta-data"]?.find((entry) => entry.$["android:name"] === name);
    // Une librairie qui déclarerait la même clé ne fait pas échouer la fusion : celle de l'app gagne.
    if (item) Object.assign(item.$, { "tools:replace": "android:value" });
  }
  return manifest;
}

const withFirebaseAutoInitDisabled: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    mod.modResults = disableFirebaseAutoInit(mod.modResults);
    return mod;
  });

export default withFirebaseAutoInitDisabled;
