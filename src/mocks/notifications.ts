export interface AppNotification {
  id: string;
  iconKey: 'check' | 'offer' | 'receipt' | 'gift' | 'alert';
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

export const NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-1',
    iconKey: 'check',
    title: 'Booking confirmed',
    body: "Adaeze Okafor will arrive Sat 4 Oct at 9:00 AM.",
    time: '2h ago',
    unread: true,
  },
  {
    id: 'n-2',
    iconKey: 'offer',
    title: '3 new offers for your deep clean',
    body: 'Offers are held for 10 minutes — take a look.',
    time: '1d ago',
    unread: true,
  },
  {
    id: 'n-3',
    iconKey: 'receipt',
    title: 'Payment receipt',
    body: '₦22,300 was held for your upcoming booking.',
    time: '1d ago',
    unread: false,
  },
  {
    id: 'n-4',
    iconKey: 'gift',
    title: 'Refer a friend, get ₦2,000',
    body: 'Share your code — you both get credit on their first booking.',
    time: '4d ago',
    unread: false,
  },
  {
    id: 'n-5',
    iconKey: 'alert',
    title: "Rate your last helper",
    body: 'How was Kemi Balogun? Your review helps other neighbours.',
    time: '1w ago',
    unread: false,
  },
];
