'use client';

import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import type { OrgInventoryDetailItem } from '@/components/shared/workspace-data';
import { Package, Search } from 'lucide-react';

function getAlertVariant(
  alertState: OrgInventoryDetailItem['alertState'],
): 'success' | 'warning' | 'error' {
  if (alertState === 'Reorder') return 'error';
  if (alertState === 'Low') return 'warning';
  return 'success';
}

function InventoryFilterBar({ mobile = false }: { mobile?: boolean }) {
  const state = useOrgWorkspace();
  return (
    <div
      className={
        mobile
          ? 'space-y-2.5'
          : 'flex flex-wrap items-center justify-between gap-3 min-w-0'
      }
    >
      <div className={mobile ? 'relative' : 'relative flex-1 min-w-[200px] max-w-sm'}>
        <Search
          className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden
        />
        <Input
          value={state.inventorySearch}
          onChange={(e) => state.setInventorySearch(e.target.value)}
          placeholder="Search item, category, or storage..."
          className="pl-9 w-full"
          aria-label="Search item, category, or storage"
        />
      </div>
      <div
        className={
          mobile
            ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
            : 'flex flex-wrap items-center gap-1.5'
        }
      >
        {(['all', 'OK', 'Low', 'Reorder'] as const).map((status) => (
          <Button
            key={status}
            variant={state.inventoryAlertFilter === status ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => state.setInventoryAlertFilter(status)}
          >
            {status === 'all' ? 'All Items' : status}
          </Button>
        ))}
      </div>
    </div>
  );
}

function InventoryCard({
  item,
  onAdjust,
}: {
  item: OrgInventoryDetailItem;
  onAdjust: (item: OrgInventoryDetailItem) => void;
}) {
  return (
    <Card variant={item.alertState === 'Reorder' ? 'featured' : 'elevated'}>
      <CardContent className="py-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-on-surface truncate">{item.itemName}</p>
            <p className="text-xs text-on-surface-variant">
              {item.category} · {item.storageUnit}
            </p>
          </div>
          <Badge variant={getAlertVariant(item.alertState)}>{item.alertState}</Badge>
        </div>
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>
            Stock:{' '}
            <strong className="font-mono text-on-surface">
              {item.currentStock} {item.unit}
            </strong>
          </span>
          <span className="font-mono">Threshold: {item.reorderThreshold}</span>
        </div>
        <div className="pt-1 flex items-center justify-between gap-2">
          <span className="text-[11px] text-on-surface-variant">{item.lastUpdated}</span>
          <Button variant="outline" size="compact" onClick={() => onAdjust(item)}>
            Adjust (Preview)
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function OrgInventoryView() {
  const state = useOrgWorkspace();
  const [editingItem, setEditingItem] = useState<OrgInventoryDetailItem | null>(null);
  const [stockInput, setStockInput] = useState('');

  const openAdjust = (item: OrgInventoryDetailItem) => {
    setEditingItem(item);
    setStockInput(String(item.currentStock));
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const parsed = Number(stockInput);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      state.updatePreviewStock(editingItem.id, parsed);
    }
    setEditingItem(null);
  };

  const summaryCards = [
    { label: 'Total Stock Items', value: state.inventorySummary.total, color: 'text-primary' },
    { label: 'Sufficient (OK)', value: state.inventorySummary.ok, color: 'text-success' },
    { label: 'Low Stock', value: state.inventorySummary.low, color: 'text-warning' },
    { label: 'Reorder Needed', value: state.inventorySummary.reorder, color: 'text-error' },
  ];

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold font-heading text-on-surface">Inventory</h2>
        <p className="text-sm text-on-surface-variant mt-0.5">
          Track facility medication stock levels and reorder alerts.
        </p>
      </div>
      <Badge variant="neutral">Sample Preview Data</Badge>
    </div>
  );

  const adjustDialog = (
    <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Stock Level (Development Preview)</DialogTitle>
          <DialogDescription>
            Updates stock level in the current browser session only — no backend persistence in
            this phase.
          </DialogDescription>
        </DialogHeader>
        {editingItem && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4 mt-2">
            <p className="text-sm font-medium text-on-surface">
              {editingItem.itemName} ({editingItem.unit})
            </p>
            <FormField id="inventory-stock-qty" label={`Quantity (${editingItem.unit})`}>
              <Input
                id="inventory-stock-qty"
                type="number"
                min={0}
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
                required
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditingItem(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Update Preview
              </Button>
            </div>
          </form>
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
            <div className="grid grid-cols-2 gap-2.5">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-2.5 text-center">
                    <p className={`text-lg font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-[11px] text-on-surface-variant">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <InventoryFilterBar mobile />
            <div className="space-y-3">
              {state.filteredInventory.map((item) => (
                <InventoryCard key={item.id} item={item} onAdjust={openAdjust} />
              ))}
            </div>
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}
            <div className="grid grid-cols-4 gap-3">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-3 text-center">
                    <p className={`text-xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <InventoryFilterBar />
            <div className="grid grid-cols-2 gap-4">
              {state.filteredInventory.map((item) => (
                <InventoryCard key={item.id} item={item} onAdjust={openAdjust} />
              ))}
            </div>
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            <div className="grid grid-cols-4 gap-4">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="pt-4 pb-3 flex items-center justify-between">
                    <div>
                      <p className={`text-2xl font-bold font-heading ${c.color}`}>{c.value}</p>
                      <p className="text-xs font-medium text-on-surface mt-0.5">{c.label}</p>
                    </div>
                    <Package className="w-5 h-5 text-on-surface-variant" aria-hidden />
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card variant="elevated">
              <CardHeader className="flex flex-col gap-3 pb-3">
                <CardTitle className="text-base">
                  Facility Inventory ({state.filteredInventory.length})
                </CardTitle>
                <InventoryFilterBar />
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant">
                        {[
                          'Item Name',
                          'Category',
                          'Storage Unit',
                          'Current Stock',
                          'Reorder Threshold',
                          'Status',
                          'Last Updated',
                          'Action',
                        ].map((h) => (
                          <th
                            key={h}
                            className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/50">
                      {state.filteredInventory.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 pr-4 font-medium text-on-surface">{item.itemName}</td>
                          <td className="py-3 pr-4 text-on-surface-variant">{item.category}</td>
                          <td className="py-3 pr-4 text-on-surface-variant">{item.storageUnit}</td>
                          <td className="py-3 pr-4 font-mono text-on-surface">
                            {item.currentStock} {item.unit}
                          </td>
                          <td className="py-3 pr-4 font-mono text-on-surface-variant">
                            {item.reorderThreshold} {item.unit}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant={getAlertVariant(item.alertState)}>
                              {item.alertState}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-xs text-on-surface-variant">
                            {item.lastUpdated}
                          </td>
                          <td className="py-3">
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => openAdjust(item)}
                            >
                              Adjust (Preview)
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      />
      {adjustDialog}
    </>
  );
}
