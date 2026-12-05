import { renderHook } from "@testing-library/react-native";
import { useWindowDimensions } from "react-native";
import { scaleWithText, useScaleWithText } from "./scale";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: jest.fn() }));

describe("scaleWithText", () => {
  it.each([
    [0.8, 38],
    [1, 38],
    [1.3, 49.4],
    [1.6, 60.8],
    [3, 60.8],
  ])("base 38 à l'échelle %p : %p", (fontScale, expected) => {
    expect(scaleWithText(38, fontScale)).toBeCloseTo(expected);
  });
});

describe("useScaleWithText", () => {
  it.each([
    [1, 38],
    [1.6, 60.8],
  ])("suit l'échelle de texte de l'appareil (%p)", async (fontScale, expected) => {
    jest.mocked(useWindowDimensions).mockReturnValue({ width: 375, height: 667, scale: 2, fontScale });
    const { result } = await renderHook(() => useScaleWithText());
    expect(result.current(38)).toBeCloseTo(expected);
  });
});
