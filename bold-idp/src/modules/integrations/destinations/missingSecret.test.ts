import { describe, expect, it } from 'vitest';
import { isSecretMissing } from './destinationConfig';

describe('isSecretMissing', () => {
  it.each([
    ['REST API', { authType: 'Bearer Token', secret: '' }, true],
    ['REST API', { authType: 'Bearer Token', secret: 'env:T' }, false],
    ['REST API', { authType: 'None', secret: '' }, false],
    ['REST API', { authType: 'Basic Auth', basicUser: 'ann', secret: 'ann:' }, true],
    ['REST API', { authType: 'Basic Auth', basicUser: 'ann', secret: 'ann:pw' }, false],
    ['SFTP', { authType: 'SSH Key', secret: '' }, true],
    ['Database', { dbType: 'SQL Server', authMode: 'sql', secret: '' }, true],
    ['Database', { dbType: 'SQL Server', authMode: 'windows', secret: '' }, false],
    ['Database', { dbType: 'PostgreSQL', authMode: 'windows', secret: '' }, true],
  ] as const)('%s %j -> %s', (kind, cfg, missing) => {
    expect(isSecretMissing(kind, cfg as unknown as Record<string, string>)).toBe(missing);
  });
});
