import { useState } from 'react';
import { LineChart } from '@/shared/reference/ReferenceVisuals';

export function MonitorPreview() {
  const [tab, setTab] = useState<'ov' | 'tx' | 'er'>('ov');

  return (
    <>
      <div className="ph">
        <div>
          <h1>Monitor</h1>
          <p className="sub">Live health of every document type and transaction.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Monitor tabs">
        <button type="button" role="tab" aria-selected={tab === 'ov'} onClick={() => setTab('ov')}>Overview</button>
        <button type="button" role="tab" aria-selected={tab === 'tx'} onClick={() => setTab('tx')}>Transactions</button>
        <button type="button" role="tab" aria-selected={tab === 'er'} onClick={() => setTab('er')}>Errors</button>
      </div>

      {tab === 'ov' ? (
        <>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Schema</th>
                  <th>Type</th>
                  <th className="num">Queue / hour</th>
                  <th className="num">STP rate</th>
                  <th className="num">Accuracy</th>
                  <th>Health</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Invoice Processing', 'Process', 42, '118', '71%', 'Healthy'],
                  ['Bank Statements', 'Process', 300, '0', '54%', 'Stuck, investigate'],
                  ['Purchase Orders', 'Process', 3, '64', '82%', 'Healthy'],
                  ['Doc Type Classifier', 'Classification', 0, '140', '97%', 'Healthy'],
                ].map((row) => (
                  <tr key={row[0]}>
                    <td><b>{row[0]}</b></td>
                    <td>{row[1]}</td>
                    <td className="num">{row[2]} / {row[3]}</td>
                    <td className="num">{row[4]}</td>
                    <td className="num">{row[5]}</td>
                    <td><span className={`pill ${row[0] === 'Bank Statements' ? 'p-bad' : 'p-ok'}`}>{row[6]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid c3" style={{ marginTop: 14 }}>
            <div className="card"><h2>Throughput</h2><LineChart values={[90, 104, 98, 120, 111, 130, 118]} labels={['-6h', '-5h', '-4h', '-3h', '-2h', '-1h', 'now']} /></div>
            <div className="card"><h2>Queue</h2><LineChart values={[30, 44, 38, 60, 52, 41, 42]} labels={['-6h', '-5h', '-4h', '-3h', '-2h', '-1h', 'now']} /></div>
            <div className="card"><h2>Average duration (s)</h2><LineChart values={[170, 160, 175, 150, 158, 162, 160]} labels={['-6h', '-5h', '-4h', '-3h', '-2h', '-1h', 'now']} /></div>
          </div>
        </>
      ) : null}

      {tab === 'tx' ? (
        <>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>ID</th>
                  <th>Schema</th>
                  <th>Stage</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr><td><button type="button" className="link">Invoice_0907.tif</button></td><td className="mono">c902-77aa</td><td>Invoice Processing</td><td>Automatic</td><td><span className="pill p-bad">Failed</span></td><td><span className="note">View only</span></td></tr>
                <tr><td><button type="button" className="link">Invoice_0912.pdf</button></td><td className="mono">a41f-9c02</td><td>Invoice Processing</td><td>Manual Review</td><td><span className="pill p-acc">Processing</span></td><td><span className="note">View only</span></td></tr>
                <tr><td><button type="button" className="link">Stmt_Sep.pdf</button></td><td className="mono">b7d3-1e55</td><td>Bank Statements</td><td>Automatic</td><td><span className="pill p-ok">Processed</span></td><td><span className="note">View only</span></td></tr>
                <tr><td><button type="button" className="link">Invoice_0899.pdf</button></td><td className="mono">e5c0-84b1</td><td>Invoice Processing</td><td>Automatic</td><td><span className="pill p-n">Canceled</span></td><td><span className="note">View only</span></td></tr>
              </tbody>
            </table>
          </div>
          <p className="note" style={{ marginTop: 8 }}>Restart is available once for Failed transactions with a Job execution error.</p>
        </>
      ) : null}

      {tab === 'er' ? (
        <>
          <div className="bar">
            <input type="text" placeholder="Search by transaction ID or description" aria-label="Search errors" style={{ minWidth: 260 }} />
            <span className="sp1" />
            <button type="button" className="btn">Export to CSV</button>
          </div>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Transaction</th>
                  <th>Event</th>
                  <th>Schema</th>
                  <th>Step</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>09:31</td><td className="mono">c902-77aa</td><td><span className="pill p-bad">Error</span></td><td>Invoice Processing</td><td>Job execution</td><td>Worker timed out.</td></tr>
                <tr><td>09:12</td><td className="mono">d118-30fe</td><td><span className="pill p-warn">Warning</span></td><td>ID Card Capture</td><td>Preprocessing</td><td>Resolution below 150 DPI.</td></tr>
                <tr><td>08:40</td><td>—</td><td><span className="pill p-bad">Error</span></td><td>Bank Statements</td><td>Input</td><td>Unsupported file format.</td></tr>
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </>
  );
}
