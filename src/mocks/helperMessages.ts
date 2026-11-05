import type { ChatMessage } from './chat';

export interface HelperConversation {
  id: string;
  customerName: string;
  avatar: string;
  lastMessage: string;
  time: string;
  unread: boolean;
}

export const HELPER_CONVERSATIONS: HelperConversation[] = [
  { id: 'tolu-adeyemi', customerName: 'Tolu Adeyemi', avatar: '/figma/user-tolu.png', lastMessage: "See you Saturday!", time: '9:09 AM', unread: false },
  { id: 'chidi-okeke', customerName: 'Chidi Okeke', avatar: '/figma/user-tolu.png', lastMessage: 'Thank you, the place looks great', time: '2d ago', unread: false },
];

export const HELPER_CHAT_MESSAGES: ChatMessage[] = [
  { id: 'h-1', from: 'helper', text: "Hi Tolu! I'm Adaeze, I'll be cleaning your place on Saturday.", time: '9:02 AM' },
  { id: 'h-2', from: 'me', text: 'Hi Adaeze, looking forward to it. The gate code is 4821.', time: '9:05 AM' },
  { id: 'h-3', from: 'helper', text: "Got it, thank you! I'll bring my own supplies.", time: '9:06 AM' },
  { id: 'h-4', from: 'me', text: 'Please pay extra attention to the kitchen.', time: '9:08 AM' },
  { id: 'h-5', from: 'helper', text: "No problem, I'll take care of it. See you Saturday!", time: '9:09 AM' },
];
