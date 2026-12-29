import { useState } from 'react';
import { BarsChart, DonutChart, LineChart, ReferenceIcon } from '@/shared/reference/ReferenceVisuals';

export function AnalyticsPreview() {
  const [range, setRange] = useState<7 | 30>(7);
  const days = Array.from({ length: range }, (_, index) => index + 1);
  const stp = days.map((day) => Math.round(60 + day * (range === 7 ? 1.6 : 0.4) + ((day * 7) % 5)));

  return (
    <>
      <div className="ph">
        <div>
          <h1>Analytics</h1>
          <p className="sub">How well automation is working, and where people still fix things.</p>
        </div>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={range === 7} onClick={() => setRange(7)}>Last 7 days</button>
          <button type="button" className="chip" aria-pressed={range === 30} onClick={() => setRange(30)}>Last 30 days</button>
        </div>
      </div>

      <div className="grid k4" style={{ marginBottom: 14 }}>
        <div className="card kpi"><div className="l">STP rate</div><div className="v">{stp.at(-1)}%</div></div>
        <div className="card kpi"><div className="l">Classifier accuracy</div><div className="v">97%</div></div>
        <div className="card kpi"><div className="l">Field extraction accuracy</div><div className="v">93%</div></div>
        <div className="card kpi"><div className="l">Documents without corrections</div><div className="v">64%</div></div>
      </div>

      <div className="grid c2">
        <div className="card">
          <h2>STP rate over time (%)</h2>
          <LineChart values={stp} labels={days.map((day) => `D${day}`)} />
        </div>
        <div className="card">
          <h2>Most corrected fields</h2>
          <BarsChart items={[["Invoice No.", 31, 'var(--bad)'], ["Tax", 18, 'var(--warn)'], ["Due date", 12, 'var(--warn)'], ["PO number", 9], ["Vendor", 4]]} />
        </div>
        <div className="card">
          <h2>Documents by source</h2>
          <DonutChart items={[["Email", 46], ["API", 28], ["Folder", 16], ["Mobile", 10]]} />
        </div>
        <div className="card ai-card">
          <h2><ReferenceIcon name="studio" /> What AI recommends</h2>
          <div className="list">
            <div className="li">
              <div className="t">Add a rule: Net + Tax = Total. It would catch 18% of corrections before review.</div>
              <button type="button" className="btn sm ai">Add rule</button>
            </div>
            <div className="li">
              <div className="t">Lower the review threshold from 80 to 75 for Contoso invoices.</div>
              <button type="button" className="btn sm ai">Open Studio</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
