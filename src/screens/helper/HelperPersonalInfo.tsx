import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { PersonalInfoView } from '@/screens/account/PersonalInfoView';

export function HelperPersonalInfo() {
  const { displayName, phone } = useHelperJob();
  const { fullName, lastKnownPhone } = useAuth();

  const name = displayName || fullName || '';
  const phoneNumber = phone || lastKnownPhone || '';

  const rows = [
    { label: 'Full name', value: name },
    { label: 'Phone number', value: phoneNumber ? `+234 ${phoneNumber}` : '' },
  ];

  return <PersonalInfoView rows={rows} />;
}
