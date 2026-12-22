import { describe, expect, it } from 'vitest';
import { healthTotals, toHealthRows, totalsByChannel } from './integrationHealth';
import type { EmailSourceDto } from '@/modules/integrations/email/emailSourcesApi';
import type { FolderSourceDto } from '@/modules/integrations/folders/watchedFoldersApi';
import type { SftpSourceDto } from '@/modules/integrations/sftp/sftpSourcesApi';
import type { ApiSourceDto } from '@/modules/integrations/api-sources/apiSourcesApi';

const email = (over: Partial<EmailSourceDto>) => ({ id: 'e1', name: 'Supplier mailbox', status: 'Active', connectionError: null, lastCheckedOn: '2026-11-29T09:00:00Z', ...over }) as EmailSourceDto;
const folder = (over: Partial<FolderSourceDto>) => ({ id: 'f1', name: 'Scanner inbox', status: 'Active', connectionError: null, lastCheckedOn: null, ...over }) as FolderSourceDto;
const sftp = (over: Partial<SftpSourceDto>) => ({ id: 's1', name: 'Vendor invoices', status: 'Running', lastError: null, lastCheckedOn: null, ...over }) as SftpSourceDto;
const api = (over: Partial<ApiSourceDto>) => ({ id: 'a1', name: 'ERP push', enabled: true, rejected24h: 0, lastReceivedOn: null, ...over }) as ApiSourceDto;

describe('integration health', () => {
  it('maps each channel status to one health value, keeping the original status text', () => {
    const rows = toHealthRows({
      email: [email({ status: 'NeedsAttention', connectionError: 'Sign-in expired.' })],
      folders: [folder({ status: 'Paused' })],
      sftp: [sftp({ id: 's1', status: 'Draft' }), sftp({ id: 's2', name: 'Claims feed', status: 'Error', lastError: 'Host key changed.' }), sftp({ id: 's3', name: 'Archive', status: 'Warning' })],
      api: [api({ rejected24h: 2 }), api({ id: 'a2', name: 'Portal', enabled: false })],
    });
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by['email:e1']).toMatchObject({ health: 'attention', statusLabel: 'Needs attention', detail: 'Sign-in expired.', to: '/integrations/email-sources' });
    expect(by['folders:f1']).toMatchObject({ health: 'paused', statusLabel: 'Paused', to: '/integrations/watched-folders' });
    expect(by['sftp:s1']).toMatchObject({ health: 'draft', statusLabel: 'Draft' });
    expect(by['sftp:s2']).toMatchObject({ health: 'attention', statusLabel: 'Error', detail: 'Host key changed.', to: '/integrations/sftp-sources' });
    expect(by['sftp:s3']).toMatchObject({ health: 'attention', statusLabel: 'Warning' });
    expect(by['api:a1']).toMatchObject({ health: 'attention', statusLabel: 'Enabled', detail: '2 requests rejected in the last 24 hours', to: '/integrations/api-sources/a1' });
    expect(by['api:a2']).toMatchObject({ health: 'paused', statusLabel: 'Disabled', detail: null });
  });

  it('lists sources that need attention first, then by name', () => {
    const rows = toHealthRows({ email: [email({ id: 'e1', name: 'Zeta' }), email({ id: 'e2', name: 'Alpha' })], sftp: [sftp({ name: 'Middle', status: 'Error' })] });
    expect(rows.map((r) => r.name)).toEqual(['Middle', 'Alpha', 'Zeta']);
  });

  it('counts totals overall and per channel', () => {
    const rows = toHealthRows({ email: [email({}), email({ id: 'e2', status: 'NeedsAttention' })], folders: [folder({ status: 'Paused' })] });
    expect(healthTotals(rows)).toEqual({ total: 3, ok: 1, attention: 1, paused: 1, draft: 0 });
    const byChannel = totalsByChannel(rows);
    expect(byChannel.email).toMatchObject({ total: 2, attention: 1 });
    expect(byChannel.folders).toMatchObject({ total: 1, paused: 1 });
    expect(byChannel.sftp.total).toBe(0);
  });

  it('treats lists that have not loaded as empty', () => {
    expect(toHealthRows({})).toEqual([]);
  });
});
