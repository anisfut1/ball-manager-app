import { render } from "@testing-library/react-native";
import { router } from "expo-router";
import { PushBridge } from "./PushBridge";

/** Android : `path` arrive dans `content.data`, sans `trigger.payload`. */
const response = (path: string) => ({ notification: { request: { content: { data: { path } }, trigger: { type: "push", remoteMessage: {} } } } });
let mockColdStart: unknown = null;
let mockTap: (value: unknown) => void = () => undefined;

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  addPushTokenListener: () => ({ remove: () => undefined }),
  addNotificationReceivedListener: () => ({ remove: () => undefined }),
  addNotificationResponseReceivedListener: (listener: (value: unknown) => void) => {
    mockTap = listener;
    return { remove: () => undefined };
  },
  getLastNotificationResponseAsync: async () => mockColdStart,
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock("@/auth/SessionProvider", () => ({ useSession: () => ({ signedIn: false, state: { clubs: {} } }) }));
jest.mock("./registration", () => ({ registerToken: jest.fn(), syncPushOnSignIn: jest.fn() }));

beforeEach(() => {
  mockColdStart = null;
  jest.mocked(router.push).mockClear();
});

describe("toucher une notification Android", () => {
  it("app ouverte : ouvre l'écran désigné par content.data.path", async () => {
    await render(<PushBridge />);
    mockTap(response("/public/club-a/matchs/m1"));
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(jest.mocked(router.push).mock.calls[0])).toContain("m1");
  });

  it("démarrage à froid : la dernière réponse ouvre le même écran", async () => {
    mockColdStart = response("/public/club-a/matchs/m2");
    await render(<PushBridge />);
    await Promise.resolve();
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(jest.mocked(router.push).mock.calls[0])).toContain("m2");
  });
});
