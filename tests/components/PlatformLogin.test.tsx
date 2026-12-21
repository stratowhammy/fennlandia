import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlatformLogin } from '../../src/components/PlatformLogin';
import * as client from '../../src/api/client';

describe('PlatformLogin input handling', () => {
  it('never silently deletes typed characters and shows a clear message for non-digits', async () => {
    render(<PlatformLogin onLogin={vi.fn()} />);
    const input = screen.getByLabelText(/Account Number/i) as HTMLInputElement;

    fireEvent.change(input, { target: { value: 'student123' } });
    expect(input.value).toBe('student123');
    expect(screen.getByText(/Account numbers use digits only/i)).toBeTruthy();

    fireEvent.change(input, { target: { value: '#100002' } });
    expect(input.value).toBe('#100002');
    expect(screen.queryByText(/Account numbers use digits only/i)).toBeNull();
  });

  it('strips leading # and spaces on submit and calls apiLogin cleanly', async () => {
    const spy = vi.spyOn(client, 'apiLogin').mockResolvedValueOnce({
      token: 'tok-123',
      user: {
        accountNumber: '100002',
        role: 'student',
        classId: null,
        className: null,
        teacherAccountNumber: null,
        platformPoints: 0,
        wallets: { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 },
        ecHoldings: {
          formativeHeld: 0,
          summativeHeld: 0,
          formativePurchased: 0,
          summativePurchased: 0,
          formativeCap: 100,
          summativeCap: 20,
          trophies: 0,
        },
        enabledApps: [],
        classApps: [],
        appOverrides: {},
        passwordChanged: false,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        loginCount: 1,
      },
      apps: [],
    });
    const onLogin = vi.fn();
    render(<PlatformLogin onLogin={onLogin} />);

    fireEvent.change(screen.getByLabelText(/Account Number/i), { target: { value: '# 100002 ' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Pass1234' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
    expect(spy).toHaveBeenCalledWith('100002', 'Pass1234');
  });
});
