import { unstable_setRequestLocale } from 'next-intl/server';
import { PlatformOrgAdminsView } from '@/components/platform/PlatformOrgAdminsView';

export default async function PlatformOrgAdminsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  unstable_setRequestLocale(locale);
  return <PlatformOrgAdminsView />;
}
