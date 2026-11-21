import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { PersonalInfoView, type PersonalInfoRow } from '@/screens/account/PersonalInfoView';

export function HelperPersonalInfo() {
  const { displayName, phone } = useHelperJob();
  const { fullName, phone: profilePhone, lastKnownPhone, profile, updateProfile } = useAuth();

  const name = profile?.full_name || displayName || fullName || '';
  const phoneNumber = profilePhone || phone || lastKnownPhone || '';

  const rows: PersonalInfoRow[] = [
    { label: 'Full name', value: name, key: 'full_name', editable: true },
    { label: 'Phone number', value: phoneNumber ? `+234 ${phoneNumber}` : '' },
    { label: 'Email', value: profile?.email || '' },
  ];

  async function save(values: Record<string, string>) {
    await updateProfile({ full_name: values.full_name?.trim() || undefined });
  }

  return <PersonalInfoView rows={rows} onSave={save} />;
}
