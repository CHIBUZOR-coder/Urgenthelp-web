import { useAuthSetup } from '@/context/AuthSetupContext';
import { useAuth } from '@/context/AuthContext';
import { PersonalInfoView } from './PersonalInfoView';

export function PersonalInfo() {
  const { firstName, lastName, email, phone } = useAuthSetup();
  const { fullName, email: authEmail, lastKnownPhone } = useAuth();

  const name = [firstName, lastName].filter(Boolean).join(' ') || fullName || '';
  const phoneNumber = phone || lastKnownPhone || '';
  const emailAddress = email || authEmail || '';

  const rows = [
    { label: 'Full name', value: name },
    { label: 'Phone number', value: phoneNumber ? `+234 ${phoneNumber}` : '' },
    { label: 'Email', value: emailAddress },
  ];

  return <PersonalInfoView rows={rows} />;
}
