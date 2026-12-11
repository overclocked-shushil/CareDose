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
import { Layers, Package, Plus, Search, Trash2 } from 'lucide-react';

interface BulkRowDraft {
  key: string;
  itemName: string;
  category: string;
  strengthFormulation: string;
  storageUnit: string;
  currentStock: string;
  unit: string;
  reorderThreshold: string;
  batchNumber: string;
  expiryDate: string;
}

function createEmptyBulkRow(index: number): BulkRowDraft {
  return {
    key: `bulk-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    itemName: '',
    category: 'Medication',
    strengthFormulation: '',
    storageUnit: '',
    currentStock: '',
    unit: 'Tablets',
    reorderThreshold: '10',
    batchNumber: '',
    expiryDate: '',
  };
}

function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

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

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState<BulkRowDraft[]>(() => [createEmptyBulkRow(0)]);
  const [bulkRowErrors, setBulkRowErrors] = useState<Record<number, Record<string, string>>>({});
  const [bulkBannerError, setBulkBannerError] = useState<string | null>(null);
  const [bulkValidated, setBulkValidated] = useState(false);
  const [savingBulk, setSavingBulk] = useState(false);
  const [bulkSuccessMessage, setBulkSuccessMessage] = useState<string | null>(null);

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

  const validateAllBulkRows = (rows: BulkRowDraft[]): boolean => {
    const errorsByRow: Record<number, Record<string, string>> = {};
    const seenKeys = new Map<string, number>();

    rows.forEach((row, idx) => {
      const errs: Record<string, string> = {};
      const itemName = row.itemName.trim();
      const category = row.category.trim();
      const strength = row.strengthFormulation.trim();
      const storage = row.storageUnit.trim();
      const unit = row.unit.trim();
      const batch = row.batchNumber.trim();
      const expiry = row.expiryDate.trim();
      const stockNum = Number(row.currentStock);
      const threshNum = Number(row.reorderThreshold);

      if (!itemName) errs.itemName = 'Required';
      if (!category) errs.category = 'Required';
      if (!storage) errs.storageUnit = 'Required';
      if (!unit) errs.unit = 'Required';
      if (row.currentStock.trim() === '' || !Number.isInteger(stockNum) || stockNum < 0) {
        errs.currentStock = 'Must be >= 0';
      }
      if (row.reorderThreshold.trim() === '' || !Number.isInteger(threshNum) || threshNum < 0) {
        errs.reorderThreshold = 'Must be >= 0';
      }
      if (expiry && !isValidIsoDate(expiry)) {
        errs.expiryDate = 'Invalid YYYY-MM-DD';
      }

      if (itemName) {
        const dedup = [itemName.toLowerCase(), strength.toLowerCase(), batch.toLowerCase()].join('::');
        if (seenKeys.has(dedup)) {
          errs.itemName = `Duplicate of row ${(seenKeys.get(dedup) ?? 0) + 1}`;
        } else {
          seenKeys.set(dedup, idx);
        }
      }

      if (Object.keys(errs).length > 0) {
        errorsByRow[idx] = errs;
      }
    });

    setBulkRowErrors(errorsByRow);
    const hasErrors = Object.keys(errorsByRow).length > 0;
    setBulkValidated(!hasErrors);
    setBulkBannerError(
      hasErrors ? `Please fix validation errors in ${Object.keys(errorsByRow).length} row(s) before saving.` : null,
    );
    return !hasErrors;
  };

  const handleBulkSave = async () => {
    if (savingBulk) return;
    if (!validateAllBulkRows(bulkRows)) return;
    setSavingBulk(true);
    setBulkBannerError(null);
    try {
      const payload = bulkRows.map((row) => ({
        itemName: row.itemName.trim(),
        category: row.category.trim(),
        strengthFormulation: row.strengthFormulation.trim() || undefined,
        storageUnit: row.storageUnit.trim(),
        currentStock: Number(row.currentStock),
        unit: row.unit.trim(),
        reorderThreshold: Number(row.reorderThreshold),
        batchNumber: row.batchNumber.trim() || undefined,
        expiryDate: row.expiryDate.trim() || undefined,
      }));
      const result = await state.bulkCreateInventoryItems(payload);
      setBulkOpen(false);
      setBulkRows([createEmptyBulkRow(0)]);
      setBulkRowErrors({});
      setBulkValidated(false);
      setBulkSuccessMessage(`${result.createdCount} medicine stock record(s) added to inventory.`);
    } catch (err) {
      setBulkBannerError(err instanceof Error ? err.message : 'Bulk save failed.');
    } finally {
      setSavingBulk(false);
    }
  };

  const pageHeader = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold font-heading text-on-surface">Inventory</h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Track facility medication stock levels and reorder alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setBulkBannerError(null);
              setBulkRowErrors({});
              setBulkValidated(false);
              setBulkOpen(true);
            }}
            leadingIcon={<Layers className="w-4 h-4" />}
          >
            Bulk Add Medicines
          </Button>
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
      </div>
      {bulkSuccessMessage && (
        <div className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-xs text-on-surface flex items-center justify-between gap-2">
          <span>{bulkSuccessMessage}</span>
          <Button variant="ghost" size="compact" onClick={() => setBulkSuccessMessage(null)}>
            Dismiss
          </Button>
        </div>
      )}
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
      <Dialog
        open={bulkOpen}
        onOpenChange={(open) => {
          if (!open && !savingBulk) {
            setBulkOpen(false);
          }
        }}
      >
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bulk Add Medicines to Inventory</DialogTitle>
            <DialogDescription>
              Add up to 50 medicine stock items in one atomic batch. All rows are validated before
              saving, and inventory entry does not create medication schedules or prescriptions.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 mt-2">
            <div className="overflow-x-auto border border-outline-variant rounded-md">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container">
                    {[
                      '#',
                      'Medicine Name *',
                      'Category *',
                      'Strength / Formulation',
                      'Storage Location *',
                      'Current Stock *',
                      'Unit *',
                      'Reorder Threshold *',
                      'Batch Number',
                      'Expiry Date',
                      'Remove',
                    ].map((h) => (
                      <th
                        key={h}
                        className="text-left font-medium text-on-surface-variant px-2 py-2 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {bulkRows.map((row, idx) => {
                    const errs = bulkRowErrors[idx] ?? {};
                    const updateField = (field: keyof BulkRowDraft, value: string) => {
                      setBulkValidated(false);
                      setBulkRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
                      );
                    };
                    return (
                      <tr key={row.key} className="align-top">
                        <td className="px-2 py-2 font-mono text-on-surface-variant">{idx + 1}</td>
                        <td className="px-1.5 py-1.5 min-w-[150px]">
                          <Input
                            value={row.itemName}
                            onChange={(e) => updateField('itemName', e.target.value)}
                            placeholder="Paracetamol"
                            aria-label={`Row ${idx + 1} Medicine Name`}
                          />
                          {errs.itemName && <p className="text-[11px] text-error mt-0.5">{errs.itemName}</p>}
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[120px]">
                          <Input
                            value={row.category}
                            onChange={(e) => updateField('category', e.target.value)}
                            placeholder="Medication"
                            aria-label={`Row ${idx + 1} Category`}
                          />
                          {errs.category && <p className="text-[11px] text-error mt-0.5">{errs.category}</p>}
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[130px]">
                          <Input
                            value={row.strengthFormulation}
                            onChange={(e) => updateField('strengthFormulation', e.target.value)}
                            placeholder="500mg Tablet"
                            aria-label={`Row ${idx + 1} Strength or Formulation`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[140px]">
                          <Input
                            value={row.storageUnit}
                            onChange={(e) => updateField('storageUnit', e.target.value)}
                            placeholder="Cabinet A"
                            aria-label={`Row ${idx + 1} Storage Location`}
                          />
                          {errs.storageUnit && <p className="text-[11px] text-error mt-0.5">{errs.storageUnit}</p>}
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[95px]">
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            value={row.currentStock}
                            onChange={(e) => updateField('currentStock', e.target.value)}
                            aria-label={`Row ${idx + 1} Current Stock`}
                          />
                          {errs.currentStock && <p className="text-[11px] text-error mt-0.5">{errs.currentStock}</p>}
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[95px]">
                          <Input
                            value={row.unit}
                            onChange={(e) => updateField('unit', e.target.value)}
                            placeholder="Tablets"
                            aria-label={`Row ${idx + 1} Unit`}
                          />
                          {errs.unit && <p className="text-[11px] text-error mt-0.5">{errs.unit}</p>}
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[95px]">
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            value={row.reorderThreshold}
                            onChange={(e) => updateField('reorderThreshold', e.target.value)}
                            aria-label={`Row ${idx + 1} Reorder Threshold`}
                          />
                          {errs.reorderThreshold && (
                            <p className="text-[11px] text-error mt-0.5">{errs.reorderThreshold}</p>
                          )}
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[115px]">
                          <Input
                            value={row.batchNumber}
                            onChange={(e) => updateField('batchNumber', e.target.value)}
                            placeholder="Optional"
                            aria-label={`Row ${idx + 1} Batch Number`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5 min-w-[135px]">
                          <Input
                            type="date"
                            value={row.expiryDate}
                            onChange={(e) => updateField('expiryDate', e.target.value)}
                            aria-label={`Row ${idx + 1} Expiry Date`}
                          />
                          {errs.expiryDate && <p className="text-[11px] text-error mt-0.5">{errs.expiryDate}</p>}
                        </td>
                        <td className="px-1.5 py-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            disabled={bulkRows.length <= 1 || savingBulk}
                            onClick={() => {
                              setBulkValidated(false);
                              setBulkRows((prev) => prev.filter((_, i) => i !== idx));
                              setBulkRowErrors({});
                            }}
                            aria-label={`Remove row ${idx + 1}`}
                          >
                            <Trash2 className="w-4 h-4 text-error" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="compact"
                disabled={bulkRows.length >= 50 || savingBulk}
                onClick={() => {
                  setBulkValidated(false);
                  setBulkRows((prev) => [...prev, createEmptyBulkRow(prev.length)]);
                }}
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Another Medicine ({bulkRows.length}/50)
              </Button>
              {bulkValidated && !bulkBannerError && (
                <span className="text-xs text-success font-medium">
                  All {bulkRows.length} row(s) validated and ready to save.
                </span>
              )}
            </div>

            {bulkBannerError && <p className="text-xs text-error">{bulkBannerError}</p>}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-outline-variant">
              <Button
                type="button"
                variant="ghost"
                disabled={savingBulk}
                onClick={() => setBulkOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={savingBulk}
                onClick={() => validateAllBulkRows(bulkRows)}
              >
                Validate All
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={savingBulk}
                onClick={() => void handleBulkSave()}
              >
                {savingBulk ? 'Saving Medicines...' : `Save All Medicines (${bulkRows.length})`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
