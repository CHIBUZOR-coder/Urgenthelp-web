export interface BookingListItem {
  id: string;
  serviceName: string;
  helperName: string;
  helperAvatar: string;
  when: string;
  address: string;
  price: number;
  status: 'upcoming' | 'completed' | 'cancelled';
}

export const BOOKINGS: BookingListItem[] = [
  {
    id: 'UH-482910',
    serviceName: 'Deep clean · 3-bedroom flat',
    helperName: 'Adaeze Okafor',
    helperAvatar: '/figma/helper-adaeze-square.png',
    when: 'Sat 4 Oct · 9:00 AM',
    address: '12 Admiralty Way, Lekki Phase 1',
    price: 22300,
    status: 'upcoming',
  },
  {
    id: 'UH-401772',
    serviceName: 'Laundry · Wash & iron',
    helperName: 'Kemi Balogun',
    helperAvatar: '/figma/helper-kemi.png',
    when: 'Thu 12 Sep · 11:00 AM',
    address: '12 Admiralty Way, Lekki Phase 1',
    price: 6500,
    status: 'completed',
  },
  {
    id: 'UH-398214',
    serviceName: 'Standard clean · 2-bedroom flat',
    helperName: 'Ifeanyi Musa',
    helperAvatar: '/figma/helper-ifeanyi.png',
    when: 'Mon 2 Sep · 10:00 AM',
    address: '12 Admiralty Way, Lekki Phase 1',
    price: 15000,
    status: 'cancelled',
  },
];
