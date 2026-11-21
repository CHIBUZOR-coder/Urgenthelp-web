import { useAuthSetup } from '@/context/AuthSetupContext';
import { useAuth } from '@/context/AuthContext';
import { PersonalInfoView, type PersonalInfoRow } from './PersonalInfoView';

export function PersonalInfo() {
  const { firstName, lastName, email, phone } = useAuthSetup();
  const { fullName, email: authEmail, phone: profilePhone, lastKnownPhone, profile, updateProfile } = useAuth();

  const name = profile?.full_name || [firstName, lastName].filter(Boolean).join(' ') || fullName || '';
  const phoneNumber = profilePhone || phone || lastKnownPhone || '';
  const emailAddress = profile?.email || email || authEmail || '';

  const rows: PersonalInfoRow[] = [
    { label: 'Full name', value: name, key: 'full_name', editable: true },
    { label: 'Phone number', value: phoneNumber ? `+234 ${phoneNumber}` : '' },
    { label: 'Email', value: emailAddress },
    { label: 'Address', value: profile?.address || '', key: 'address', editable: true },
  ];

  async function save(values: Record<string, string>) {
    await updateProfile({
      full_name: values.full_name?.trim() || undefined,
      address: values.address?.trim() || undefined,
    });
  }

  return <PersonalInfoView rows={rows} onSave={save} />;
}
