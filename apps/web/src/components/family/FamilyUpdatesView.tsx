'use client';

import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import type {
  FamilyCareUpdateCategory,
  FamilyCareUpdateItem,
} from '@/components/shared/workspace-data';
import { Calendar, Eye, Search, UserCheck, X } from 'lucide-react';
import { FamilyHandoverUpdatesSection } from '@/components/family/FamilyHandoverUpdatesSection';

const UPDATE_CATEGORIES: readonly ('all' | FamilyCareUpdateCategory)[] = [
  'all',
  'Medication Schedule Update',
  'Administration Record Update',
  'Routine Care Update',
  'Care Team Update',
  'General Facility Update',
];

function getCategoryBadgeVariant(
  category: FamilyCareUpdateCategory,
): 'primary' | 'success' | 'neutral' | 'tertiary' {
  if (category === 'Medication Schedule Update') return 'primary';
  if (category === 'Administration Record Update') return 'success';
  if (category === 'Care Team Update') return 'tertiary';
  return 'neutral';
}

function UpdatesFilterBar({ mobile = false }: { mobile?: boolean }) {
  const state = useFamilyWorkspace();
  const hasFilters =
    state.updateSearch !== '' ||
    state.updateCategoryFilter !== 'all' ||
    state.updateDateFilter !== '';

  return (
    <div className="space-y-3">
      <div
        className={
          mobile
            ? 'space-y-2.5'
            : 'flex flex-wrap items-end justify-between gap-3 min-w-0'
        }
      >
        <div className={mobile ? 'relative' : 'relative flex-1 min-w-[200px] max-w-sm'}>
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={state.updateSearch}
            onChange={(e) => state.setUpdateSearch(e.target.value)}
            placeholder="Search update title or description..."
            className="pl-9 w-full"
            aria-label="Search update title or description"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label htmlFor="updates-date-filter" className="text-xs text-on-surface-variant">
              Date
            </label>
            <Input
              id="updates-date-filter"
              type="date"
              value={state.updateDateFilter}
              onChange={(e) => state.setUpdateDateFilter(e.target.value)}
              className="w-auto min-h-[40px] text-xs"
            />
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              size="compact"
              onClick={state.clearUpdateFilters}
              leadingIcon={<X className="w-3.5 h-3.5" />}
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <div
        className={
          mobile
            ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
            : 'flex flex-wrap items-center gap-1.5 min-w-0'
        }
      >
        {UPDATE_CATEGORIES.map((category) => (
          <Button
            key={category}
            variant={state.updateCategoryFilter === category ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => state.setUpdateCategoryFilter(category)}
          >
            {category === 'all' ? 'All Categories' : category}
          </Button>
        ))}
      </div>
    </div>
  );
}

function UpdateCard({
  item,
  onSelect,
}: {
  item: FamilyCareUpdateItem;
  onSelect: (item: FamilyCareUpdateItem) => void;
}) {
  return (
    <Card variant="elevated">
      <CardContent className="py-4 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <Badge variant={getCategoryBadgeVariant(item.category)}>{item.category}</Badge>
            <h3 className="font-semibold text-base text-on-surface">{item.title}</h3>
          </div>
          <span className="text-xs font-mono text-on-surface-variant flex items-center gap-1 shrink-0">
            <Calendar className="w-3.5 h-3.5" aria-hidden />
            {item.dateTimeLabel}
          </span>
        </div>

        <p className="text-sm text-on-surface-variant">{item.shortDescription}</p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-xs text-on-surface-variant flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden />
              {item.author}
            </span>
            {item.relatedReference && (
              <span className="font-mono text-on-surface">Ref: {item.relatedReference}</span>
            )}
          </div>
          <Button
            variant="outline"
            size="compact"
            onClick={() => onSelect(item)}
            leadingIcon={<Eye className="w-3.5 h-3.5" />}
          >
            Read update
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function FamilyUpdatesView() {
  const state = useFamilyWorkspace();
  const [selectedUpdate, setSelectedUpdate] = useState<FamilyCareUpdateItem | null>(null);

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold font-heading text-on-surface">Care Updates</h2>
        <p className="text-sm text-on-surface-variant mt-0.5">
          Updates shared by your authorized care team.
        </p>
      </div>
      <Badge variant="neutral">Chronological Feed</Badge>
    </div>
  );

  const feedList =
    state.filteredCareUpdates.length === 0 ? (
      <Card variant="tonal">
        <CardContent className="py-6 text-center text-sm text-on-surface-variant">
          No care updates match the selected filters.
        </CardContent>
      </Card>
    ) : (
      <div className="space-y-3">
        {state.filteredCareUpdates.map((item) => (
          <UpdateCard key={item.id} item={item} onSelect={setSelectedUpdate} />
        ))}
      </div>
    );

  const detailDialog = (
    <Dialog open={!!selectedUpdate} onOpenChange={(open) => !open && setSelectedUpdate(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{selectedUpdate?.title}</DialogTitle>
          <DialogDescription>
            Informational update shared by your authorized care facility.
          </DialogDescription>
        </DialogHeader>
        {selectedUpdate && (
          <div className="space-y-3 text-sm mt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant={getCategoryBadgeVariant(selectedUpdate.category)}>
                {selectedUpdate.category}
              </Badge>
              <span className="text-xs font-mono text-on-surface-variant">
                {selectedUpdate.dateTimeLabel}
              </span>
            </div>

            <p className="text-sm text-on-surface leading-relaxed">
              {selectedUpdate.fullDescription}
            </p>

            <div className="p-3 rounded-md bg-surface-container text-xs space-y-1">
              <p>
                <strong className="text-on-surface">Published By:</strong>{' '}
                <span className="text-on-surface-variant">{selectedUpdate.author}</span>
              </p>
              {selectedUpdate.relatedReference && (
                <p>
                  <strong className="text-on-surface">Related Record Reference:</strong>{' '}
                  <span className="font-mono text-on-surface-variant">
                    {selectedUpdate.relatedReference}
                  </span>
                </p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Button variant="outline" size="compact" onClick={() => setSelectedUpdate(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <DeviceAdaptiveSwitch
        mobile={() => (
          <div className="space-y-4">
            {pageHeader}
            <FamilyHandoverUpdatesSection />
            <UpdatesFilterBar mobile />
            {feedList}
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}
            <FamilyHandoverUpdatesSection />
            <UpdatesFilterBar />
            {feedList}
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            <FamilyHandoverUpdatesSection />
            <UpdatesFilterBar />
            {feedList}
          </div>
        )}
      />
      {detailDialog}
    </>
  );
}
