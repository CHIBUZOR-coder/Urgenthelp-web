import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingConfirmed } from '@/screens/request/BookingConfirmed';
import { ReviewAndPay } from '@/screens/request/ReviewAndPay';
import { Bookings } from '@/screens/account/Bookings';
import { HelperEarnings } from '@/screens/helper/HelperEarnings';
import {
  ApiError,
  getBooking,
  getBookingPaymentSummary,
  getCustomerBookings,
  getPayouts,
  initiatePayment,
} from '@/lib/api';

const { setBookingIdMock, authState } = vi.hoisted(() => ({
  setBookingIdMock: vi.fn(),
  authState: { accessToken: 'test-token' as string | null },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ accessToken: authState.accessToken, profile: null }),
}));

vi.mock('@/context/BookingRequestContext', () => ({
  useBookingRequest: () => ({ bookingId: null, setBookingId: setBookingIdMock }),
}));

vi.mock('@/components/shell/AppShell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  HELPER_NAV_ITEMS: [],
}));

vi.mock('@/components/shell/FlowScreenShell', () => ({
  FlowScreenShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    getBooking: vi.fn(),
    getBookingPaymentSummary: vi.fn(),
    getCustomerBookings: vi.fn(),
    getPayouts: vi.fn(),
    initiatePayment: vi.fn(),
  };
});

const booking = {
  id: 'booking-123',
  customer_id: 'customer-1',
  helper_id: 'helper-1',
  category_id: 'category-1',
  category_name: 'Cleaning',
  category_slug: 'cleaning',
  // Payment eligibility is now gated to 'in_progress' only (a product
  // decision, not a backend limit — see ReviewAndPay.tsx) — this fixture
  // represents an eligible booking for the tests below, so it must match.
  status: 'in_progress' as const,
  urgency: 'standard' as const,
  duration_hours: 4,
  matching_mode: 'auto' as const,
  address: '12 Main Street',
  latitude: 0,
  longitude: 0,
  notes: null,
  scheduled_at: null,
  min_price: null,
  recommended_price: null,
  max_price: null,
  customer_offer_price: null,
  agreed_price: null,
  cancellation_reason: null,
  cancelled_by: null,
  offers: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const payment = {
  id: 'payment-1',
  booking_id: booking.id,
  customer_id: 'customer-1',
  reference: 'payment-ref-1',
  provider: 'paystack' as const,
  currency: 'NGN',
  status: 'pending' as const,
  amount_kobo: 1_000_000,
  customer_fee_kobo: 50_000,
  total_charged_kobo: 1_050_000,
  platform_commission_kobo: 100_000,
  helper_payout_kobo: 900_000,
  authorization_url: 'https://checkout.example/pay/1',
  gateway_reference: null,
  paid_at: null,
  refunded_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  vi.resetAllMocks();
  authState.accessToken = 'test-token';
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => cleanup());

describe('payment and payout API flows', () => {
  it('lets an eligible booking start server-priced checkout and links to the returned provider URL', async () => {
    vi.mocked(getCustomerBookings).mockResolvedValue({
      items: [booking],
      total: 1,
      page: 1,
      page_size: 3,
    });
    vi.mocked(getBookingPaymentSummary).mockRejectedValue(
      new ApiError(404, 'PAYMENT_NOT_FOUND', 'No payment has been started.')
    );
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getPayouts).mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10 });
    vi.mocked(initiatePayment).mockResolvedValue({
      payment_id: 'payment-1',
      booking_id: booking.id,
      reference: 'payment-ref-1',
      provider: 'paystack',
      currency: 'NGN',
      status: 'pending',
      authorization_url: 'https://checkout.example/pay/1',
      amount_kobo: 1_000_000,
      customer_fee_kobo: 50_000,
      total_charged_kobo: 1_050_000,
      amount_ngn: 10_000,
      customer_fee_ngn: 500,
      total_charged_ngn: 10_500,
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <Routes>
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/request/review/:bookingId" element={<ReviewAndPay />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Pay online' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Get secure payment amount' }));

    expect(await screen.findByText(/₦\s*10,000/)).toBeTruthy();
    expect(screen.getByText(/₦\s*500/)).toBeTruthy();
    expect(screen.getByText(/₦\s*10,500/)).toBeTruthy();
    const checkoutLink = screen.getByRole('link', { name: 'Continue to paystack' });
    expect(checkoutLink.getAttribute('href')).toBe('https://checkout.example/pay/1');
    expect(vi.mocked(initiatePayment)).toHaveBeenCalledWith(booking.id, 'test-token');
  });

  it('keeps checkout on screen and permits retry after an initiation error', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary).mockRejectedValue(
      new ApiError(404, 'PAYMENT_NOT_FOUND', 'No payment has been started.')
    );
    vi.mocked(initiatePayment)
      .mockRejectedValueOnce(new ApiError(502, 'PROVIDER_UNAVAILABLE', 'Provider unavailable.'))
      .mockResolvedValueOnce({
        payment_id: 'payment-1',
        booking_id: booking.id,
        reference: 'payment-ref-1',
        provider: 'paystack',
        currency: 'NGN',
        status: 'pending',
        authorization_url: 'https://checkout.example/pay/1',
        amount_kobo: 1_000_000,
        customer_fee_kobo: 50_000,
        total_charged_kobo: 1_050_000,
        amount_ngn: 10_000,
        customer_fee_ngn: 500,
        total_charged_ngn: 10_500,
      });

    render(
      <MemoryRouter initialEntries={[`/request/review/${booking.id}`]}>
        <Routes>
          <Route path="/request/review/:bookingId" element={<ReviewAndPay />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Get secure payment amount' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Provider unavailable.');
    fireEvent.click(screen.getByRole('button', { name: 'Get secure payment amount' }));

    const checkoutLink = await screen.findByRole('link', { name: 'Continue to paystack' });
    expect(checkoutLink.getAttribute('href')).toBe('https://checkout.example/pay/1');
    expect(initiatePayment).toHaveBeenCalledTimes(2);
  });

  it('resumes a pending payment instead of creating a duplicate checkout', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary).mockResolvedValue({ payment, payout: null });

    render(
      <MemoryRouter initialEntries={[`/request/review/${booking.id}`]}>
        <Routes>
          <Route path="/request/review/:bookingId" element={<ReviewAndPay />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Get secure payment amount' }));

    const checkoutLink = await screen.findByRole('link', { name: 'Continue to paystack' });
    expect(checkoutLink.getAttribute('href')).toBe(payment.authorization_url);
    expect(screen.getByText(/₦\s*10,500/)).toBeTruthy();
    expect(initiatePayment).not.toHaveBeenCalled();
  });

  it('does not start a duplicate payment when a pending record has no provider URL', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary).mockResolvedValue({
      payment: { ...payment, authorization_url: null },
      payout: null,
    });

    render(
      <MemoryRouter initialEntries={[`/request/review/${booking.id}`]}>
        <Routes>
          <Route path="/request/review/:bookingId" element={<ReviewAndPay />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Get secure payment amount' }));

    expect((await screen.findByRole('alert')).textContent).toContain('no provider checkout URL is available');
    expect(screen.getByRole('button', { name: 'Refresh payment status' })).toBeTruthy();
    expect(initiatePayment).not.toHaveBeenCalled();
  });

  it('allows a new checkout after a failed payment record', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary).mockResolvedValue({
      payment: { ...payment, status: 'failed', authorization_url: null },
      payout: null,
    });
    vi.mocked(initiatePayment).mockResolvedValue({
      payment_id: 'payment-2',
      booking_id: booking.id,
      reference: 'payment-ref-2',
      provider: 'paystack',
      currency: 'NGN',
      status: 'pending',
      authorization_url: 'https://checkout.example/pay/2',
      amount_kobo: 1_000_000,
      customer_fee_kobo: 50_000,
      total_charged_kobo: 1_050_000,
      amount_ngn: 10_000,
      customer_fee_ngn: 500,
      total_charged_ngn: 10_500,
    });

    render(
      <MemoryRouter initialEntries={[`/request/review/${booking.id}`]}>
        <Routes>
          <Route path="/request/review/:bookingId" element={<ReviewAndPay />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Get secure payment amount' }));

    expect(await screen.findByRole('link', { name: 'Continue to paystack' })).toBeTruthy();
    expect(initiatePayment).toHaveBeenCalledWith(booking.id, 'test-token');
  });

  it('does not expose a provider URL when initiation reports a non-pending failure', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary).mockRejectedValue(
      new ApiError(404, 'PAYMENT_NOT_FOUND', 'No payment has been started.')
    );
    vi.mocked(initiatePayment).mockResolvedValue({
      payment_id: 'payment-2',
      booking_id: booking.id,
      reference: 'payment-ref-2',
      provider: 'paystack',
      currency: 'NGN',
      status: 'failed',
      authorization_url: 'https://checkout.example/pay/2',
      amount_kobo: 1_000_000,
      customer_fee_kobo: 50_000,
      total_charged_kobo: 1_050_000,
      amount_ngn: 10_000,
      customer_fee_ngn: 500,
      total_charged_ngn: 10_500,
    });

    render(
      <MemoryRouter initialEntries={[`/request/review/${booking.id}`]}>
        <Routes>
          <Route path="/request/review/:bookingId" element={<ReviewAndPay />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Get secure payment amount' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Payment status is failed');
    expect(screen.queryByRole('link', { name: 'Continue to paystack' })).toBeNull();
  });

  it('confirms payment only after a refreshed backend status reports paid', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary)
      .mockResolvedValueOnce({ payment, payout: null })
      .mockResolvedValueOnce({
        payment: { ...payment, status: 'paid', paid_at: '2026-01-02T00:00:00Z' },
        payout: null,
      });

    render(
      <MemoryRouter initialEntries={[`/request/payment-return/${booking.id}`]}>
        <Routes>
          <Route path="/request/payment-return/:bookingId" element={<BookingConfirmed />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Payment is still pending/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Payment confirmed' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));

    expect(await screen.findByRole('heading', { name: 'Payment confirmed' })).toBeTruthy();
    expect(screen.getByText(/₦\s*10,500 paid/)).toBeTruthy();
  });

  it('explains unavailable payment status and lets the customer retry', async () => {
    vi.mocked(getBooking).mockResolvedValue(booking);
    vi.mocked(getBookingPaymentSummary)
      .mockRejectedValueOnce(new ApiError(503, 'STATUS_UNAVAILABLE', 'Payment status service unavailable.'))
      .mockResolvedValueOnce({ payment: { ...payment, status: 'paid' }, payout: null });

    render(
      <MemoryRouter initialEntries={[`/request/payment-return/${booking.id}`]}>
        <Routes>
          <Route path="/request/payment-return/:bookingId" element={<BookingConfirmed />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Payment status service unavailable.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));
    expect(await screen.findByRole('heading', { name: 'Payment confirmed' })).toBeTruthy();
  });

  it('renders payout history from the requested page with server status and settlement details', async () => {
    vi.mocked(getPayouts)
      .mockResolvedValueOnce({
        items: [{
          id: 'payout-1',
          payment_id: 'payment-1',
          booking_id: booking.id,
          helper_id: 'helper-1',
          amount_kobo: 900_000,
          amount_ngn: 9_000,
          transfer_reference: 'transfer-page-1',
          transfer_code: 'code-1',
          status: 'success',
          failure_reason: null,
          settled_at: '2026-01-03T00:00:00Z',
          created_at: '2026-01-02T00:00:00Z',
          updated_at: '2026-01-03T00:00:00Z',
        }],
        total: 11,
        page: 1,
        page_size: 10,
      })
      .mockResolvedValueOnce({
        items: [{
          id: 'payout-2',
          payment_id: 'payment-2',
          booking_id: 'booking-456',
          helper_id: 'helper-1',
          amount_kobo: 700_000,
          amount_ngn: 7_000,
          transfer_reference: 'transfer-page-2',
          transfer_code: 'code-2',
          status: 'failed',
          failure_reason: 'Insufficient balance',
          settled_at: null,
          created_at: '2026-01-04T00:00:00Z',
          updated_at: '2026-01-04T00:00:00Z',
        }],
        total: 11,
        page: 2,
        page_size: 10,
      });

    render(<HelperEarnings />);

    expect(await screen.findByText(/Ref transfer-page-1/)).toBeTruthy();
    expect(screen.getByText('success')).toBeTruthy();
    expect(screen.getByText(/₦\s*9,000/)).toBeTruthy();
    expect(screen.getByText(/Created/)).toBeTruthy();
    expect(screen.getByText(/Settled/)).toBeTruthy();
    expect(screen.getByText('Page 1 of 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText(/Ref transfer-page-2/)).toBeTruthy();
    expect(screen.getByText('failed')).toBeTruthy();
    expect(screen.getByText(/₦\s*7,000/)).toBeTruthy();
    expect(screen.getByText(/Insufficient balance/)).toBeTruthy();
    expect(screen.getByText('Page 2 of 2')).toBeTruthy();
    await waitFor(() => {
      expect(getPayouts).toHaveBeenNthCalledWith(2, 2, 10, 'test-token');
    });
  });

  it('shows payout errors with retry and an empty state when the retry returns no records', async () => {
    vi.mocked(getPayouts)
      .mockRejectedValueOnce(new Error('Payout service unavailable.'))
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 10 });

    render(<HelperEarnings />);

    expect(await screen.findByText(/Payout service unavailable\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No payouts yet.')).toBeTruthy();
  });

  it('asks helpers to sign in instead of showing an endless payout loading state', () => {
    authState.accessToken = null;

    render(<HelperEarnings />);

    expect(screen.getByText('Sign in required')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Sign in as a helper');
    expect(getPayouts).not.toHaveBeenCalled();
  });
});
