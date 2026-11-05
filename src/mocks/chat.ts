export interface ChatMessage {
  id: string;
  from: 'me' | 'helper';
  text: string;
  time: string;
}

export const CHAT_MESSAGES: ChatMessage[] = [
  { id: 'c-1', from: 'helper', text: "Hi! I'm Adaeze, I'll be cleaning your place on Saturday.", time: '9:02 AM' },
  { id: 'c-2', from: 'me', text: "Hi Adaeze, looking forward to it. The gate code is 4821.", time: '9:05 AM' },
  { id: 'c-3', from: 'helper', text: "Got it, thank you! I'll bring my own supplies, just let me know if you'd like anything specific done.", time: '9:06 AM' },
  { id: 'c-4', from: 'me', text: "Please pay extra attention to the kitchen and the kids' bathroom.", time: '9:08 AM' },
  { id: 'c-5', from: 'helper', text: "No problem, I'll take care of it. See you Saturday!", time: '9:09 AM' },
];
