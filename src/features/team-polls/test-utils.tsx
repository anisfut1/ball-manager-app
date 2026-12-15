import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { render } from "@testing-library/react-native";
import type { TeamPollSummary } from "@/api/endpoints/teamPolls";

export const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } } });

export async function renderWithClient(ui: ReactElement) {
  return render(<QueryClientProvider client={newClient()}>{ui}</QueryClientProvider>);
}

export const summary = (id: string, over: Partial<TeamPollSummary> = {}): TeamPollSummary => ({
  id,
  title: null,
  question: `Question ${id}`,
  answerType: "single",
  status: "sent",
  open: true,
  closesAt: "2099-12-20T18:00:00Z",
  closedAt: null,
  sentAt: "2026-12-10T10:00:00Z",
  teams: [{ id: "t1", name: "U15F" }],
  targeted: 10,
  reachable: 9,
  answered: 4,
  noResponse: 5,
  ...over,
});

export const iconMock = () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
};
