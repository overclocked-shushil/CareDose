-- =============================================================================
-- CareDose Migration 202612120001: Inventory Formulation, Batch & Atomic Bulk RPC
-- =============================================================================

ALTER TABLE clinical.inventory_items
  ADD COLUMN IF NOT EXISTS strength_formulation text,
  ADD COLUMN IF NOT EXISTS batch_number text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_items_org_unique_batch
  ON clinical.inventory_items (
    organization_id,
    lower(trim(item_name)),
    COALESCE(lower(trim(strength_formulation)), ''),
    COALESCE(lower(trim(batch_number)), '')
  );

CREATE OR REPLACE FUNCTION clinical.bulk_add_inventory_items(
  p_organization_id uuid,
  p_actor_id uuid,
  p_actor_role public.user_role,
  p_items jsonb
)
RETURNS SETOF clinical.inventory_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = clinical, public, audit, pg_temp
AS $$
DECLARE
  v_item jsonb;
  v_inserted clinical.inventory_items;
  v_now timestamptz := now();
  v_count integer := 0;
  v_item_name text;
  v_category text;
  v_strength text;
  v_storage text;
  v_unit text;
  v_stock integer;
  v_thresh integer;
  v_batch text;
  v_expiry date;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one medicine item is required for bulk creation.';
  END IF;

  IF jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Maximum 50 medicine items can be added in a single batch.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_name := trim(COALESCE(v_item->>'itemName', ''));
    v_category := trim(COALESCE(v_item->>'category', ''));
    v_strength := NULLIF(trim(COALESCE(v_item->>'strengthFormulation', '')), '');
    v_storage := trim(COALESCE(v_item->>'storageUnit', ''));
    v_unit := trim(COALESCE(v_item->>'unit', ''));
    v_stock := (v_item->>'currentStock')::integer;
    v_thresh := (v_item->>'reorderThreshold')::integer;
    v_batch := NULLIF(trim(COALESCE(v_item->>'batchNumber', '')), '');
    v_expiry := NULLIF(trim(COALESCE(v_item->>'expiryDate', '')), '')::date;

    IF v_item_name = '' OR v_category = '' OR v_storage = '' OR v_unit = '' THEN
      RAISE EXCEPTION 'Medicine name, category, storage location, and unit are required.';
    END IF;
    IF v_stock IS NULL OR v_stock < 0 THEN
      RAISE EXCEPTION 'Current stock must be a non-negative integer.';
    END IF;
    IF v_thresh IS NULL OR v_thresh < 0 THEN
      RAISE EXCEPTION 'Reorder threshold must be a non-negative integer.';
    END IF;

    INSERT INTO clinical.inventory_items (
      organization_id,
      item_name,
      category,
      strength_formulation,
      storage_unit,
      unit,
      current_stock,
      reorder_threshold,
      batch_number,
      expiry_date,
      last_updated_by,
      updated_at
    )
    VALUES (
      p_organization_id,
      v_item_name,
      v_category,
      v_strength,
      v_storage,
      v_unit,
      v_stock,
      v_thresh,
      v_batch,
      v_expiry,
      p_actor_id,
      v_now
    )
    RETURNING * INTO v_inserted;

    IF v_stock > 0 THEN
      INSERT INTO clinical.inventory_movements (
        organization_id,
        item_id,
        delta,
        movement_type,
        note,
        recorded_by,
        recorded_at
      )
      VALUES (
        p_organization_id,
        v_inserted.id,
        v_stock,
        'restock',
        CASE
          WHEN v_batch IS NOT NULL THEN 'Initial bulk stock entry (Batch ' || v_batch || ')'
          ELSE 'Initial bulk stock entry'
        END,
        p_actor_id,
        v_now
      );
    END IF;

    v_count := v_count + 1;
    RETURN NEXT v_inserted;
  END LOOP;

  INSERT INTO audit.audit_events (
    event_type,
    category,
    actor_id,
    actor_role,
    organization_id,
    resource_type,
    resource_id,
    outcome,
    metadata
  )
  VALUES (
    'inventory.bulk_created',
    'Administrative Events',
    p_actor_id,
    p_actor_role,
    p_organization_id,
    'InventoryItem',
    p_organization_id::text,
    'Success',
    jsonb_build_object('createdCount', v_count)
  );

  RETURN;
END;
$$;

REVOKE ALL ON FUNCTION clinical.bulk_add_inventory_items(uuid, uuid, public.user_role, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION clinical.bulk_add_inventory_items(uuid, uuid, public.user_role, jsonb) TO service_role;
