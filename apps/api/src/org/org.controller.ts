import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from '../auth/auth-context';
import { OrgService, type BulkInventoryItemInput } from './org.service';

@Controller('org')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('org_admin')
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

  @Get('dashboard')
  getDashboard(@CurrentAuth() auth: AuthContext) {
    return this.orgService.getDashboard(auth);
  }

  @Get('inventory')
  getInventory(@CurrentAuth() auth: AuthContext) {
    return this.orgService.getInventory(auth);
  }

  @Post('inventory')
  createInventoryItem(
    @CurrentAuth() auth: AuthContext,
    @Body()
    body: {
      itemName: string;
      category: string;
      unit: string;
      storageUnit: string;
      currentStock: number;
      reorderThreshold: number;
    },
  ) {
    return this.orgService.createInventoryItem(auth, body);
  }

  @Post('inventory/bulk')
  bulkCreateInventoryItems(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { items: BulkInventoryItemInput[] },
  ) {
    return this.orgService.bulkCreateInventoryItems(auth, body?.items ?? []);
  }

  @Post('inventory/:itemId/adjust')
  adjustInventoryStock(
    @CurrentAuth() auth: AuthContext,
    @Param('itemId') itemId: string,
    @Body()
    body: {
      newStock?: number;
      delta?: number;
      movementType?: 'restock' | 'dispensed' | 'adjustment' | 'expired';
      note?: string;
    },
  ) {
    return this.orgService.adjustInventoryStock(auth, itemId, body);
  }

  @Get('alerts')
  getAlerts(
    @CurrentAuth() auth: AuthContext,
    @Query('category') category?: string,
    @Query('status') status?: string,
  ) {
    return this.orgService.getAlerts(auth, { category, status });
  }

  @Post('alerts/:alertId/acknowledge')
  acknowledgeAlert(@CurrentAuth() auth: AuthContext, @Param('alertId') alertId: string) {
    return this.orgService.acknowledgeAlert(auth, alertId);
  }

  @Post('alerts/:alertId/resolve')
  resolveAlert(@CurrentAuth() auth: AuthContext, @Param('alertId') alertId: string) {
    return this.orgService.resolveAlert(auth, alertId);
  }

  @Get('shifts')
  getShifts(@CurrentAuth() auth: AuthContext) {
    return this.orgService.getShifts(auth);
  }

  @Post('shifts')
  createShift(
    @CurrentAuth() auth: AuthContext,
    @Body()
    body: {
      shiftName: string;
      shiftWindow: 'morning_afternoon' | 'afternoon_night' | 'night_morning';
      shiftDate: string;
      timeRange: string;
      assignedUnit: string;
      staffUserId?: string | null;
    },
  ) {
    return this.orgService.createShift(auth, body);
  }
}
