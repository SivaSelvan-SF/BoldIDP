import { Provider } from 'react-redux';
import type { PropsWithChildren } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from '@/store';
import { LocalizationProvider } from './LocalizationProvider';
import { SessionExpiryBridge } from './SessionExpiryBridge';
import { LiveDocumentUpdates } from './LiveDocumentUpdates';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30_000,
    },
  },
});

// React Router asks every v6 app to choose. Splat paths: no relative links live under one, so the v7 rule changes nothing.
// Transitions stay off: the Documents search box is driven by the URL and must update at once while typing.
const ROUTER_FUTURE = { v7_startTransition: false, v7_relativeSplatPath: true };

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <LocalizationProvider>
          <BrowserRouter future={ROUTER_FUTURE}>
            <SessionExpiryBridge />
            <LiveDocumentUpdates />
            {children}
          </BrowserRouter>
        </LocalizationProvider>
      </QueryClientProvider>
    </Provider>
  );
}
