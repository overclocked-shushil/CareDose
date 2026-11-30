import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MEDICATION_STATUS_LIST } from '@caredose/shared';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  InformationalNotice,
  Input,
  LoadingState,
  PageHeader,
  StatusBadge,
} from './index';

describe('@caredose/ui', () => {
  it('renders all 8 medication StatusBadges with role="status", svg icon, and text label', () => {
    for (const descriptor of MEDICATION_STATUS_LIST) {
      const html = renderToStaticMarkup(<StatusBadge status={descriptor.key} />);
      expect(html).toContain('role="status"');
      expect(html).toContain('<svg');
      expect(html).toContain(descriptor.label);
    }
  });

  it('renders Button with accessible minimum 48px height class', () => {
    const html = renderToStaticMarkup(<Button>Mark given</Button>);
    expect(html).toContain('min-h-[48px]');
    expect(html).toContain('Mark given');
  });

  it('renders FormField, Input, Card, PageHeader, and state components cleanly', () => {
    const html = renderToStaticMarkup(
      <div>
        <PageHeader title="Design System" eyebrow="CareDose" />
        <InformationalNotice title="Informational summary only" description="Not medical advice." />
        <Card variant="action">
          <FormField id="test-input" label="Resident ID" hint="Fictional sample">
            <Input id="test-input" monospace defaultValue="RES-101" />
          </FormField>
        </Card>
        <EmptyState title="No items" description="Nothing scheduled." />
        <LoadingState label="Loading..." />
        <ErrorState title="Error" description="Unable to load." />
      </div>,
    );
    expect(html).toContain('Design System');
    expect(html).toContain('Informational summary only');
    expect(html).toContain('RES-101');
    expect(html).toContain('No items');
  });
});
