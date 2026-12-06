import { Suspense } from 'react';
import { unstable_setRequestLocale } from 'next-intl/server';
import { LoadingState } from '@caredose/ui';
import { NurseHandoverView } from '@/components/nurse/NurseHandoverView';

export default async function NurseHandoverPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  unstable_setRequestLocale(locale);
  return (
    <Suspense fallback={<LoadingState label="Loading shift handover..." />}>
      <NurseHandoverView />
    </Suspense>
  );
}
