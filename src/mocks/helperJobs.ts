export interface JobOpportunity {
  id: string;
  customerName: string;
  customerAvatar: string;
  serviceName: string;
  address: string;
  distanceKm: number;
  when: string;
  priceRangeLabel: string;
  priceOffered: number;
  startCode: string;
}

export const CURRENT_JOB: JobOpportunity = {
  id: 'job-7741',
  customerName: 'Tolu Adeyemi',
  customerAvatar: '/figma/user-tolu.png',
  serviceName: 'Deep clean · 3-bedroom flat',
  address: '12 Admiralty Way, Lekki Phase 1',
  distanceKm: 1.2,
  when: 'Sat 4 Oct · 9:00 AM',
  priceRangeLabel: '₦18,000 – ₦24,000',
  priceOffered: 21500,
  startCode: '8214',
};

export interface JobHistoryItem {
  id: string;
  customerName: string;
  serviceName: string;
  when: string;
  price: number;
  status: 'upcoming' | 'completed' | 'declined';
}

export const JOB_HISTORY: JobHistoryItem[] = [
  { id: 'job-7741', customerName: 'Tolu Adeyemi', serviceName: 'Deep clean · 3-bedroom flat', when: 'Sat 4 Oct · 9:00 AM', price: 21500, status: 'upcoming' },
  { id: 'job-7690', customerName: 'Chidi Okeke', serviceName: 'Standard clean · 2-bedroom flat', when: 'Tue 23 Sep · 10:00 AM', price: 15000, status: 'completed' },
  { id: 'job-7654', customerName: 'Ngozi Eze', serviceName: 'Move-out clean · Studio', when: 'Fri 12 Sep · 2:00 PM', price: 18000, status: 'completed' },
  { id: 'job-7601', customerName: 'Bayo Williams', serviceName: 'Standard clean · 1-bedroom flat', when: 'Mon 1 Sep · 9:00 AM', price: 12000, status: 'declined' },
];
