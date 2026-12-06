import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";

/** Ouvre l'itinéraire ; en cas d'échec, même URL dans le navigateur. Un second échec remonte à l'appelant. */
export async function openDirections(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    await WebBrowser.openBrowserAsync(url);
  }
}
