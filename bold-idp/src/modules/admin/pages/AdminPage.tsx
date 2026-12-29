import { useState } from 'react';
import { useAppSelector } from '@/store/hooks';
import { mockUser } from '@/services/mockData';
import { hasSchemaManagementAccess, SchemaCatalogPage } from '@/features/schema-management';

const BASE_TABS = ['Users'] as const;
const SCHEMA_TAB = 'Schemas' as const;

const ROLE_LABELS: Record<string, string> = {
  TenantAdmin: 'Tenant Administrator',
  SchemaDesigner: 'Schema Designer',
  DocumentProcessor: 'Document Processor',
  ManualReviewOperator: 'Manual Review Operator',
  ProcessingSupervisor: 'Processing Supervisor',
};

export function AdminPage() {
  const sessionUser = useAppSelector((state) => (state as { auth: { user: { userName: string; email?: string; role?: string } | null } }).auth.user) ?? mockUser;
  const tabs = hasSchemaManagementAccess(sessionUser.role) ? [...BASE_TABS, SCHEMA_TAB] : BASE_TABS;
  const [tab, setTab] = useState<string>(tabs[0]);

  return (
    <>
      <div className="ph">
        <div>
          <h1>Admin</h1>
          <p className="sub">People, access and schemas for this tenant.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Administration sections">
        {tabs.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>

      {tab === 'Users' ? (
        <>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>{sessionUser.userName}</b> <span className="muted">(you)</span></td>
                  <td>{sessionUser.email ?? '—'}</td>
                  <td>{ROLE_LABELS[sessionUser.role ?? ''] ?? sessionUser.role ?? '—'}</td>
                  <td><span className="pill p-ok">Active</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="note" style={{ marginTop: 8 }}>Only the signed-in user is listed for now. Inviting and managing other users is coming soon.</p>
        </>
      ) : null}

      {tab === SCHEMA_TAB ? (
        <SchemaCatalogPage />
      ) : null}

      {tab === 'Roles' ? (
        <>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Permission</th>
                  <th>Tenant Administrator</th>
                  <th>Schema Designer</th>
                  <th>Document Processor</th>
                  <th>Manual Review Operator</th>
                  <th>Processing Supervisor</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Assign roles', 'Yes', 'No', 'No', 'No', 'No'],
                  ['Manage tenant settings', 'Yes', 'No', 'No', 'No', 'No'],
                  ['Manage connections', 'Yes', 'Yes', 'No', 'No', 'No'],
                  ['Create, edit, publish skills', 'Yes', 'Yes', 'No', 'No', 'No'],
                  ['Process documents', 'Yes', 'Yes', 'Limited', 'No', 'No'],
                  ['View skills and transactions in Monitor', 'Yes', 'Yes', 'Limited', 'No', 'Limited'],
                  ['Perform manual reviews', 'Yes', 'No', 'No', 'No', 'Limited'],
                  ['Manage secrets', 'Yes', 'No', 'No', 'No', 'No'],
                ].map((row) => (
                  <tr key={row[0]}>
                    <td>{row[0]}</td>
                    {row.slice(1).map((item) => (
                      <td key={item}><span className={`pill ${item === 'Yes' ? 'p-ok' : item === 'Limited' ? 'p-warn' : 'p-n'}`}>{item}</span></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note" style={{ marginTop: 8 }}>Limited means restricted to chosen skills or stages.</p>
        </>
      ) : null}

      {tab === 'Subscription and usage' ? (
        <>
          <div className="grid c3">
            <div className="card kpi"><div className="l">Plan</div><div className="v" style={{ fontSize: 22 }}>Annual</div><div className="note">Expires 31 Oct 2027</div></div>
            <div className="card"><b>Invoice Processing</b><div className="note">Pages left of 50,000</div><div style={{ fontSize: 24, fontWeight: 700 }}>18,200 <span className="pill p-warn">Low</span></div><div className="cb" style={{ width: '100%', marginTop: 6 }}><i style={{ width: '36.4%', background: 'var(--accent)' }} /></div></div>
            <div className="card"><b>Bank Statements</b><div className="note">Pages left of 10,000</div><div style={{ fontSize: 24, fontWeight: 700 }}>1,100 <span className="pill p-warn">Low</span></div><div className="cb" style={{ width: '100%', marginTop: 6 }}><i style={{ width: '11%', background: 'var(--warn)' }} /></div></div>
          </div>
          <p className="note" style={{ marginTop: 8 }}>When a skill has no pages left, new transactions for it are blocked until renewal.</p>
        </>
      ) : null}

      {tab === 'Security log' ? (
        <div className="tw">
          <table>
            <thead>
              <tr><th>When</th><th>User</th><th>Event</th><th>Details</th></tr>
            </thead>
            <tbody>
              <tr><td>09:50</td><td>Asha Verma</td><td>Users</td><td>Role changed: Marco Ortiz</td></tr>
              <tr><td>09:20</td><td>Lena Fischer</td><td>Schemas</td><td>Schema edited: Invoice</td></tr>
              <tr><td>08:10</td><td>Asha Verma</td><td>Environment variables</td><td>Secret changed: ERP_TOKEN</td></tr>
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'IP restrictions' ? (
        <div className="card" style={{ maxWidth: 620 }}>
          <label className="tog"><input type="checkbox" /> Enable IP restrictions</label>
          <div className="list" style={{ margin: '12px 0' }}>
            <input className="mono" type="text" defaultValue="198.51.100.0/22" aria-label="IP 1" style={{ border: '1px solid var(--line)', background: 'var(--bg)', borderRadius: 8, padding: '8px 10px', marginBottom: 6 }} />
          </div>
          <div className="bar"><button type="button" className="btn">Add IP address</button><button type="button" className="btn">Show my IP</button><button type="button" className="btn pri">Save</button></div>
          <p className="note">IPv4 or CIDR (for example 198.51.100.0/22). Add your own address first or you lose access.</p>
        </div>
      ) : null}

      {tab === 'Data retention' ? (
        <div className="grid c3">
          {[
            ['Transactions', '14 days', 'Includes documents, extracted data and event logs.'],
            ['Technical logs', '3 months', 'Fixed period.'],
            ['Online Learning documents', 'Until replaced', 'Newer documents replace older ones when the set is full.'],
          ].map((row) => (
            <div key={row[0]} className="card">
              <b>{row[0]}</b>
              <div style={{ fontSize: 22, fontWeight: 700, margin: '6px 0' }}>{row[1]}</div>
              <p className="note">{row[2]}</p>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
