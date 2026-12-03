import { ConversationThread } from '@/components/messaging/ConversationThread';

// Route param is the booking id (see src/screens/account/Chat.tsx for why).
export function HelperChat() {
  return <ConversationThread />;
}
