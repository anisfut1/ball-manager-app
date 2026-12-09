import { Platform } from "react-native";

/** « cet iPhone » sur iOS, « ce téléphone » ailleurs. À appeler au rendu, jamais dans une constante de module. */
export const thisPhone = (): string => (Platform.OS === "ios" ? "cet iPhone" : "ce téléphone");
