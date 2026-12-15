import { useState } from "react";
import { Platform, Text } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { CloseDatePicker } from "./CloseDatePicker";
import { NO_CLOSE, resolveClosesAt, type CloseValue } from "./close-date";

jest.mock("@expo/vector-icons", () => {
  const { Text: T } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <T {...props} /> };
});
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));

const NOW = new Date("2026-12-14T10:00:00Z");
const picker = jest.mocked(DateTimePicker);
const androidOpen = jest.mocked(DateTimePickerAndroid.open);

function Harness({ initial = NO_CLOSE }: { initial?: CloseValue }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <CloseDatePicker value={value} onChange={setValue} now={() => new Date()} />
      <Text testID="closes-at">{resolveClosesAt(value, new Date()) ?? "aucune"}</Text>
    </>
  );
}

beforeEach(() => {
  picker.mockClear();
  androidOpen.mockClear();
  jest.useFakeTimers({ now: NOW, doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "nextTick", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});
afterEach(() => jest.useRealTimers());

const pickerProps = () => picker.mock.lastCall![0] as { value: Date; minimumDate: Date; mode: string; onValueChange: (e: unknown, d: Date) => void };

describe("CloseDatePicker", () => {
  it.each([
    ["24 h", "2026-12-15T10:00:00.000Z"],
    ["3 jours", "2026-12-17T10:00:00.000Z"],
    ["1 semaine", "2026-12-21T10:00:00.000Z"],
    ["2 semaines", "2026-12-28T10:00:00.000Z"],
  ])("raccourci %s : bon closesAt (horloge figée)", async (label, iso) => {
    await render(<Harness />);
    await fireEvent.press(screen.getByRole("tab", { name: label }));
    expect(screen.getByTestId("closes-at").props.children).toBe(iso);
  });

  it("« Autre date… » ouvre le sélecteur iOS (datetime, début à +1 h, minimumDate = maintenant) ; la date validée s'affiche et est renvoyée", async () => {
    await render(<Harness />);
    expect(picker).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Autre date…" }));
    const props = pickerProps();
    expect(props.mode).toBe("datetime");
    expect(props.value.toISOString()).toBe("2026-12-14T11:00:00.000Z");
    expect(props.minimumDate.toISOString()).toBe("2026-12-14T10:00:00.000Z");
    await act(async () => { props.onValueChange({}, new Date("2026-12-22T18:00:00Z")); });
    await fireEvent.press(screen.getByRole("button", { name: "Valider" }));
    expect(screen.getByText("mar. 22 déc. · 19:00")).toBeTruthy();
    expect(screen.getByTestId("closes-at").props.children).toBe("2026-12-22T18:00:00.000Z");
    expect(screen.getByRole("link", { name: "Modifier la date de fin" })).toBeTruthy();
    expect(screen.queryByTestId("date-time-picker")).toBeNull();
  });

  it("date passée : « Choisis une date dans le futur. », rien n'est renvoyé", async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByRole("button", { name: "Autre date…" }));
    await act(async () => { pickerProps().onValueChange({}, new Date("2026-12-13T18:00:00Z")); });
    await fireEvent.press(screen.getByRole("button", { name: "Valider" }));
    expect(screen.getByText("Choisis une date dans le futur.")).toBeTruthy();
    expect(screen.getByTestId("closes-at").props.children).toBe("aucune");
  });

  describe("Android", () => {
    beforeEach(() => jest.replaceProperty(Platform, "OS", "android"));
    afterEach(() => jest.restoreAllMocks());

    it("la date, puis l'heure, en deux étapes", async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByRole("button", { name: "Autre date…" }));
      expect(picker).not.toHaveBeenCalled();
      const date = androidOpen.mock.calls[0]![0];
      expect(date.mode).toBe("date");
      expect(date.minimumDate?.toISOString()).toBe("2026-12-14T10:00:00.000Z");
      await act(async () => { date.onValueChange?.({} as never, new Date(2026, 11, 22, 0, 0)); });
      expect(androidOpen).toHaveBeenCalledTimes(2);
      const time = androidOpen.mock.calls[1]![0];
      expect(time.mode).toBe("time");
      await act(async () => { time.onValueChange?.({} as never, new Date(2026, 0, 1, 19, 30)); });
      expect(screen.getByTestId("closes-at").props.children).toBe(new Date(2026, 11, 22, 19, 30).toISOString());
    });

    it("heure déjà passée le jour même : refusée avec son message", async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByRole("button", { name: "Autre date…" }));
      await act(async () => { androidOpen.mock.calls[0]![0].onValueChange?.({} as never, new Date(NOW.getTime())); });
      await act(async () => { androidOpen.mock.calls[1]![0].onValueChange?.({} as never, new Date(NOW.getTime() - 3 * 3_600_000)); });
      expect(screen.getByText("Choisis une date dans le futur.")).toBeTruthy();
      expect(screen.getByTestId("closes-at").props.children).toBe("aucune");
    });
  });
});
