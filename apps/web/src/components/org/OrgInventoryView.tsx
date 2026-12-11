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
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import type { OrgInventoryDetailItem } from '@/components/shared/workspace-data';
import { Package, Plus, Search } from 'lucide-react';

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
            Adjust Stock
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
  const [movementType, setMovementType] = useState<'restock' | 'dispensed' | 'adjustment' | 'expired'>(
    'restock',
  );
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [savingAdjust, setSavingAdjust] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newCategory, setNewCategory] = useState('Medication');
  const [newUnit, setNewUnit] = useState('Tablets');
  const [newStorageUnit, setNewStorageUnit] = useState('');
  const [newStock, setNewStock] = useState('0');
  const [newThreshold, setNewThreshold] = useState('10');
  const [addError, setAddError] = useState<string | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);

  if (state.loading) {
    return <LoadingState label="Loading facility inventory..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load facility inventory"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  const openAdjust = (item: OrgInventoryDetailItem) => {
    setEditingItem(item);
    setStockInput(String(item.currentStock));
    setMovementType('restock');
    setAdjustNote('');
    setAdjustError(null);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const parsed = Number(stockInput);
    if (!Number.isInteger(parsed) || parsed < 0) {
      setAdjustError('Stock quantity must be a non-negative whole number.');
      return;
    }
    if (parsed === editingItem.currentStock) {
      setAdjustError('New stock quantity must differ from current stock.');
      return;
    }
    setSavingAdjust(true);
    setAdjustError(null);
    try {
      await state.adjustInventoryStock(editingItem.id, {
        newStock: parsed,
        movementType,
        note: adjustNote.trim() || undefined,
      });
      setEditingItem(null);
    } catch (err) {
      setAdjustError(err instanceof Error ? err.message : 'Failed to update stock');
    } finally {
      setSavingAdjust(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedStock = Number(newStock);
    const parsedThreshold = Number(newThreshold);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setAddError('Current stock must be a non-negative whole number.');
      return;
    }
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setAddError('Reorder threshold must be a non-negative whole number.');
      return;
    }
    setSavingAdd(true);
    setAddError(null);
    try {
      await state.createInventoryItem({
        itemName: newItemName.trim(),
        category: newCategory.trim(),
        unit: newUnit.trim(),
        storageUnit: newStorageUnit.trim(),
        currentStock: parsedStock,
        reorderThreshold: parsedThreshold,
      });
      setNewItemName('');
      setNewStorageUnit('');
      setNewStock('0');
      setNewThreshold('10');
      setAddOpen(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add inventory item');
    } finally {
      setSavingAdd(false);
    }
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
      <Button
        variant="primary"
        onClick={() => {
          setAddError(null);
          setAddOpen(true);
        }}
        leadingIcon={<Plus className="w-4 h-4" />}
      >
        Add Stock Item
      </Button>
    </div>
  );

  const adjustDialog = (
    <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Stock Level</DialogTitle>
          <DialogDescription>
            Record a stock adjustment. Every change is logged to the organization&apos;s immutable
            inventory movement history.
          </DialogDescription>
        </DialogHeader>
        {editingItem && (
          <form onSubmit={(e) => void handleAdjustSubmit(e)} className="space-y-4 mt-2">
            <p className="text-sm font-medium text-on-surface">
              {editingItem.itemName} ({editingItem.unit}) — Current: {editingItem.currentStock}
            </p>
            <FormField id="inventory-movement-type" label="Adjustment Type">
              <select
                id="inventory-movement-type"
                value={movementType}
                onChange={(e) =>
                  setMovementType(
                    e.target.value as 'restock' | 'dispensed' | 'adjustment' | 'expired',
                  )
                }
                className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
              >
                <option value="restock">Restock</option>
                <option value="dispensed">Dispensed</option>
                <option value="adjustment">Audit Adjustment</option>
                <option value="expired">Expired / Removed</option>
              </select>
            </FormField>
            <FormField id="inventory-stock-qty" label={`New Quantity (${editingItem.unit})`}>
              <Input
                id="inventory-stock-qty"
                type="number"
                min={0}
                step={1}
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
                required
              />
            </FormField>
            <FormField id="inventory-adjust-note" label="Note (optional)">
              <Input
                id="inventory-adjust-note"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Batch, supplier, or reason"
              />
            </FormField>
            {adjustError && <p className="text-xs text-error">{adjustError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditingItem(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={savingAdjust}>
                {savingAdjust ? 'Saving...' : 'Save Adjustment'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );

  const addDialog = (
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Inventory Item</DialogTitle>
          <DialogDescription>
            Register a stock item for this facility to track levels and reorder thresholds.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void handleAddSubmit(e)} className="space-y-3 mt-2">
          <FormField id="inv-add-name" label="Item Name">
            <Input
              id="inv-add-name"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="inv-add-category" label="Category">
              <Input
                id="inv-add-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                required
              />
            </FormField>
            <FormField id="inv-add-unit" label="Unit">
              <Input
                id="inv-add-unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                required
              />
            </FormField>
          </div>
          <FormField id="inv-add-storage" label="Storage Unit">
            <Input
              id="inv-add-storage"
              value={newStorageUnit}
              onChange={(e) => setNewStorageUnit(e.target.value)}
              placeholder="e.g. Pharmacy Cabinet A"
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="inv-add-stock" label="Current Stock">
              <Input
                id="inv-add-stock"
                type="number"
                min={0}
                step={1}
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                required
              />
            </FormField>
            <FormField id="inv-add-threshold" label="Reorder Threshold">
              <Input
                id="inv-add-threshold"
                type="number"
                min={0}
                step={1}
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
                required
              />
            </FormField>
          </div>
          {addError && <p className="text-xs text-error">{addError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingAdd}>
              {savingAdd ? 'Adding...' : 'Add Item'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );

  const emptyBlock = (
    <EmptyState
      title="No inventory items found"
      description="No stock items match the current search or filter, or no inventory items have been added yet."
    />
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
            {state.filteredInventory.length === 0 ? (
              emptyBlock
            ) : (
              <div className="space-y-3">
                {state.filteredInventory.map((item) => (
                  <InventoryCard key={item.id} item={item} onAdjust={openAdjust} />
                ))}
              </div>
            )}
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
            {state.filteredInventory.length === 0 ? (
              emptyBlock
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {state.filteredInventory.map((item) => (
                  <InventoryCard key={item.id} item={item} onAdjust={openAdjust} />
                ))}
              </div>
            )}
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
                {state.filteredInventory.length === 0 ? (
                  emptyBlock
                ) : (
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
                                Adjust Stock
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      />
      {adjustDialog}
      {addDialog}
    </>
  );
}
