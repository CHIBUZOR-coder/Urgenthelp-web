import { ConversationThread } from '@/components/messaging/ConversationThread';

// Route param is the booking id — a conversation is scoped to a booking on
// the real backend, not to a helper (a customer could message the same
// helper across several different bookings, each with its own thread).
export function Chat() {
  return <ConversationThread />;
}
