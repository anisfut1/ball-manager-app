import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { render } from "@testing-library/react-native";

export const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } } });
export const renderWithClient = (ui: ReactElement) => render(<QueryClientProvider client={newClient()}>{ui}</QueryClientProvider>);

export const reminders = (over: Record<string, unknown> = {}) => ({ used: 1, max: 3, nextAllowedAt: null, history: [], ...over });
export const entry = (id: string, message: string | null = null) => ({ id, at: "2026-12-01T09:00:00Z", automatic: false, by: { kind: "licencie" as const, firstName: "Karim" }, count: 4, message });
