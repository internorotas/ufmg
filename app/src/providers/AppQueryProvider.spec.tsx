import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '@/features/auth/store/authStore';
import { AppQueryProvider } from './AppQueryProvider';

describe('AppQueryProvider', () => {
  afterEach(() => useAuthStore.getState().resetSession());

  it('descarta dados em cache ao trocar de usuário e ao sair', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AppQueryProvider>{children}</AppQueryProvider>
    );
    const { result } = renderHook(() => useQueryClient(), { wrapper });
    const signIn = (id: number) =>
      useAuthStore.getState().setAuthenticatedSession({
        accessToken: 'test',
        user: { id, displayName: 'Teste', avatarUrl: null, nickname: null },
      });
    act(() => signIn(1));
    result.current.setQueryData(['profile'], { id: 1 });
    act(() => signIn(2));
    expect(result.current.getQueryData(['profile'])).toBeUndefined();
    result.current.setQueryData(['profile'], { id: 2 });
    act(() => useAuthStore.getState().resetSession());
    expect(result.current.getQueryData(['profile'])).toBeUndefined();
  });
});
