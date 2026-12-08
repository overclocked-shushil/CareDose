import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AuthContext } from './auth-context';
import { encryptOrganizationContact } from './identity-vault.crypto';
import { getSupabaseAdminClient } from './supabase-admin';

export type OrganizationType = 'old_age_home' | 'ngo' | 'other';
export type SubscriptionPlan = 'Standard' | 'NGO';
export type OrganizationStatusInput = 'active' | 'pending' | 'inactive' | 'deactivated' | 'suspended';
export type DbOrganizationStatus = 'active' | 'pending' | 'deactivated' | 'suspended';

export interface CreateOrganizationInput {
  name: string;
  organizationType: OrganizationType;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  state: string;
  city: string;
  address: string;
  plan?: SubscriptionPlan;
  status?: OrganizationStatusInput;
}

export interface OrganizationSummary {
  id: string;
  slug: string;
  name: string;
  region: string;
  plan: string;
  status: string;
  organizationType: string;
  city: string | null;
  state: string | null;
  address: string | null;
  createdAt: string;
}

const VALID_ORG_TYPES = new Set<OrganizationType>(['old_age_home', 'ngo', 'other']);
const VALID_PLANS = new Set<SubscriptionPlan>(['Standard', 'NGO']);

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidMobile(mobile: string): boolean {
  const digits = mobile.replace(/[^0-9]/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function mapStatusToDb(status?: OrganizationStatusInput): DbOrganizationStatus {
  if (!status || status === 'pending') return 'pending';
  if (status === 'active') return 'active';
  if (status === 'inactive' || status === 'deactivated') return 'deactivated';
  if (status === 'suspended') return 'suspended';
  throw new BadRequestException('Invalid organization status.');
}

function slugifyPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

@Injectable()
export class OrganizationsService {
  async listOrganizations(actor: AuthContext): Promise<OrganizationSummary[]> {
    if (actor.role !== 'super_admin' && actor.role !== 'org_admin') {
      throw new ForbiddenException('Insufficient permissions to list organizations.');
    }

    const admin = getSupabaseAdminClient();
    let query = admin
      .from('organizations')
      .select('id, slug, name, region, plan, status, organization_type, city, state, address, created_at')
      .order('created_at', { ascending: false });

    if (actor.role === 'org_admin') {
      query = query.eq('id', actor.organizationId);
    }

    const { data, error } = await query;
    if (error) {
      throw new InternalServerErrorException(`Failed to list organizations: ${error.message}`);
    }

    return (data ?? []).map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      region: (row.region as string) ?? 'India',
      plan: (row.plan as string) ?? 'Standard',
      status: row.status as string,
      organizationType: (row.organization_type as string | undefined) ?? 'old_age_home',
      city: (row.city as string | null) ?? null,
      state: (row.state as string | null) ?? null,
      address: (row.address as string | null) ?? null,
      createdAt: row.created_at as string,
    }));
  }

  async createOrganization(
    actor: AuthContext,
    input: CreateOrganizationInput,
  ): Promise<OrganizationSummary> {
    if (actor.role !== 'super_admin') {
      throw new ForbiddenException('Only Super Admin can create organizations.');
    }

    const name = input.name?.trim() ?? '';
    const organizationType = input.organizationType;
    const contactPerson = input.contactPerson?.trim() ?? '';
    const contactEmail = input.contactEmail?.trim().toLowerCase() ?? '';
    const contactPhone = input.contactPhone?.trim() ?? '';
    const state = input.state?.trim() ?? '';
    const city = input.city?.trim() ?? '';
    const address = input.address?.trim() ?? '';
    const plan: SubscriptionPlan = input.plan ?? 'Standard';
    const dbStatus = mapStatusToDb(input.status);

    if (name.length < 2 || name.length > 150) {
      throw new BadRequestException('Organization name must be between 2 and 150 characters.');
    }
    if (!VALID_ORG_TYPES.has(organizationType)) {
      throw new BadRequestException('Organization type must be old_age_home, ngo, or other.');
    }
    if (contactPerson.length < 2 || contactPerson.length > 120) {
      throw new BadRequestException('Contact person name must be between 2 and 120 characters.');
    }
    if (!isValidEmail(contactEmail)) {
      throw new BadRequestException('Please provide a valid contact email address.');
    }
    if (!isValidMobile(contactPhone)) {
      throw new BadRequestException('Please provide a valid contact mobile number (10–15 digits).');
    }
    if (state.length < 2 || state.length > 80) {
      throw new BadRequestException('State must be between 2 and 80 characters.');
    }
    if (city.length < 2 || city.length > 80) {
      throw new BadRequestException('City must be between 2 and 80 characters.');
    }
    if (address.length < 5 || address.length > 300) {
      throw new BadRequestException('Address must be between 5 and 300 characters.');
    }
    if (!VALID_PLANS.has(plan)) {
      throw new BadRequestException('Subscription plan must be Standard or NGO.');
    }

    let encryptedContact;
    try {
      encryptedContact = encryptOrganizationContact({
        contactPerson,
        contactEmail,
        contactPhone,
      });
    } catch (err) {
      throw new InternalServerErrorException(
        err instanceof Error ? err.message : 'Failed to encrypt organization contact PII.',
      );
    }

    const admin = getSupabaseAdminClient();

    // Prevent duplicate organization in the same city and state
    const { data: existingDup, error: dupError } = await admin
      .from('organizations')
      .select('id')
      .ilike('name', name)
      .ilike('city', city)
      .ilike('state', state)
      .maybeSingle();

    if (dupError) {
      throw new InternalServerErrorException(`Failed to check existing organizations: ${dupError.message}`);
    }
    if (existingDup) {
      throw new ConflictException(
        'An organization with this name already exists in the selected city and state.',
      );
    }

    const orgId = randomUUID();
    const slug = await this.allocateUniqueSlug(admin, name, city);
    const region = `${city}, ${state}`;

    let orgInserted = false;
    let settingsInserted = false;
    let subscriptionInserted = false;
    let vaultInserted = false;

    try {
      const { data: orgRow, error: orgError } = await admin
        .from('organizations')
        .insert({
          id: orgId,
          slug,
          name,
          region,
          plan,
          status: dbStatus,
          organization_type: organizationType,
          address,
          city,
          state,
          contact_person: null,
          contact_email: null,
          contact_phone: null,
        })
        .select('id, slug, name, region, plan, status, organization_type, city, state, address, created_at')
        .single();

      if (orgError || !orgRow) {
        throw new Error(`organizations insert failed: ${orgError?.message ?? 'unknown error'}`);
      }
      orgInserted = true;

      const { error: settingsError } = await admin.from('organization_settings').insert({
        organization_id: orgId,
        slm_enabled: true,
        family_visible_updates: false,
        shift_start_hours_ist: [7, 14, 21],
        default_locale: 'en',
        date_format: 'DD/MM/YYYY',
        time_format: '24h',
      });

      if (settingsError) {
        throw new Error(`organization_settings insert failed: ${settingsError.message}`);
      }
      settingsInserted = true;

      const { error: subError } = await admin.from('organization_subscriptions').insert({
        organization_id: orgId,
        plan,
        status: dbStatus === 'active' ? 'active' : 'trial',
        max_residents: plan === 'NGO' ? 150 : 100,
      });

      if (subError) {
        throw new Error(`organization_subscriptions insert failed: ${subError.message}`);
      }
      subscriptionInserted = true;

      const { error: vaultError } = await admin
        .schema('identity_vault')
        .from('organization_contacts')
        .insert({
          organization_id: orgId,
          contact_person_enc: encryptedContact.contactPersonEncHex,
          contact_email_enc: encryptedContact.contactEmailEncHex,
          contact_phone_enc: encryptedContact.contactPhoneEncHex,
          dek_wrapped: encryptedContact.dekWrappedHex,
          encryption_key_id: encryptedContact.encryptionKeyId,
          encryption_key_version: encryptedContact.encryptionKeyVersion,
          encryption_alg: encryptedContact.encryptionAlg,
        });

      if (vaultError) {
        throw new Error(`identity_vault.organization_contacts insert failed: ${vaultError.message}`);
      }
      vaultInserted = true;

      await admin
        .schema('audit')
        .from('audit_events')
        .insert({
          event_type: 'organization.created',
          category: 'Organization Events',
          actor_id: actor.userId,
          actor_role: actor.role,
          organization_id: orgId,
          resource_type: 'Organization',
          resource_id: orgId,
          outcome: 'Success',
          metadata: {
            slug,
            organizationType,
            plan,
            status: dbStatus,
            city,
            state,
          },
        });

      return {
        id: orgRow.id as string,
        slug: orgRow.slug as string,
        name: orgRow.name as string,
        region: orgRow.region as string,
        plan: orgRow.plan as string,
        status: orgRow.status as string,
        organizationType: orgRow.organization_type as string,
        city: (orgRow.city as string | null) ?? null,
        state: (orgRow.state as string | null) ?? null,
        address: (orgRow.address as string | null) ?? null,
        createdAt: orgRow.created_at as string,
      };
    } catch (err) {
      // Compensating rollback in reverse order
      if (vaultInserted) {
        await admin
          .schema('identity_vault')
          .from('organization_contacts')
          .delete()
          .eq('organization_id', orgId)
          .then(() => undefined, () => undefined);
      }
      if (subscriptionInserted) {
        await admin
          .from('organization_subscriptions')
          .delete()
          .eq('organization_id', orgId)
          .then(() => undefined, () => undefined);
      }
      if (settingsInserted) {
        await admin
          .from('organization_settings')
          .delete()
          .eq('organization_id', orgId)
          .then(() => undefined, () => undefined);
      }
      if (orgInserted) {
        await admin
          .from('organizations')
          .delete()
          .eq('id', orgId)
          .then(() => undefined, () => undefined);
      }

      throw new InternalServerErrorException(
        err instanceof Error ? err.message : 'Failed to create organization.',
      );
    }
  }

  private async allocateUniqueSlug(
    admin: ReturnType<typeof getSupabaseAdminClient>,
    name: string,
    city: string,
  ): Promise<string> {
    const baseName = slugifyPart(name) || 'organization';
    const baseCity = slugifyPart(city) || 'in';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const suffix = randomBytes(2).toString('hex');
      const candidate = `org-${baseName}-${baseCity}-${suffix}`;
      const { data } = await admin
        .from('organizations')
        .select('id')
        .eq('slug', candidate)
        .maybeSingle();
      if (!data) {
        return candidate;
      }
    }
    throw new ConflictException('Unable to allocate a unique organization identifier. Please retry.');
  }
}
