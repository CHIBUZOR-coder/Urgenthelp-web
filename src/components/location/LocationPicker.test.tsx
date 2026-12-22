import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocationPicker, type LocationValue } from './LocationPicker';

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    reverseGeocode: vi.fn(),
    searchAddress: vi.fn().mockResolvedValue([]),
    getHelpersNearby: vi.fn().mockResolvedValue([]),
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LocationPicker manual address fallback', () => {
  it('lets a user with GPS coords and null address save a manual street/landmark while preserving exact coordinates', () => {
    const onChange = vi.fn();
    const initialValue: LocationValue = {
      address: null,
      latitude: 12.019508894852821,
      longitude: 8.527446113078563,
      nearestLandmark: null,
    };

    render(
      <LocationPicker
        value={initialValue}
        onChange={onChange}
        variant="inline"
      />
    );

    const input = screen.getByLabelText('Enter street or landmark description');
    const saveBtn = screen.getByRole('button', { name: 'Save' });

    expect(saveBtn).toHaveProperty('disabled', true);

    fireEvent.change(input, { target: { value: 'Kano' } });
    expect(saveBtn).toHaveProperty('disabled', true);
    expect(screen.getByText('Enter at least 5 characters.')).toBeTruthy();

    fireEvent.change(input, { target: { value: '  Behind Tarauni Market, Kano  ' } });
    expect(saveBtn).toHaveProperty('disabled', false);

    fireEvent.click(saveBtn);

    expect(onChange).toHaveBeenCalledWith({
      address: 'Behind Tarauni Market, Kano',
      latitude: 12.019508894852821,
      longitude: 8.527446113078563,
      nearestLandmark: null,
    });
  });
});
