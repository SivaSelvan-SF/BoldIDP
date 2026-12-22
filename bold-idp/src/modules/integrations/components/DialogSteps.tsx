import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { ReactNode } from 'react';
import '@/modules/integrations/email/emailSources.css';

/**
 * Step tabs, step panels and Back / Next for the source dialogs (email, watched folder, SFTP).
 * Steps only group the existing fields: every panel stays mounted (hidden ones use display: none), so typed values are kept
 * and Save works from any step.
 */
export const SOURCE_STEPS = ['Connect', 'What to import', 'After import', 'Review'] as const;

export function StepTabs({ idPrefix, step, onStep }: { idPrefix: string; step: number; onStep: (step: number) => void }) {
  return (
    <div className="email-source-steps e-btn-group" role="tablist" aria-label="Steps">
      {SOURCE_STEPS.map((label, i) => (
        <button key={label} type="button" role="tab" id={`${idPrefix}-step-${i}`} aria-selected={step === i} aria-controls={`${idPrefix}-panel-${i}`}
          className={`e-btn e-flat email-source-steps__tab${step === i ? ' email-source-steps__tab--active' : ''}`} onClick={() => onStep(i)}>
          {i + 1}. {label}
        </button>
      ))}
    </div>
  );
}

export function StepPanel({ idPrefix, index, step, children }: { idPrefix: string; index: number; step: number; children: ReactNode }) {
  return (
    <div id={`${idPrefix}-panel-${index}`} role="tabpanel" aria-labelledby={`${idPrefix}-step-${index}`}
      className={`email-source-step${step === index ? '' : ' email-source-step--hidden'}`}>
      {children}
    </div>
  );
}

export function StepNav({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  return (
    <>
      <span className="email-source-steps__spacer" />
      {step > 0 ? <ButtonComponent type="button" cssClass="e-btn email-source-steps__nav" onClick={() => onStep(step - 1)}>Back</ButtonComponent> : null}
      {step < SOURCE_STEPS.length - 1 ? <ButtonComponent type="button" cssClass="e-btn email-source-steps__nav" onClick={() => onStep(step + 1)}>Next</ButtonComponent> : null}
    </>
  );
}

/** The first step that shows one of the fields with an error, so Save can open it. Unknown fields go to the first step. */
export function stepWithError(found: Record<string, string>, stepFields: string[][]): number | null {
  const keys = Object.keys(found);
  if (keys.length === 0) return null;
  const index = stepFields.findIndex((fields) => keys.some((k) => fields.includes(k)));
  return index === -1 ? 0 : index;
}

/** Read-only summary shown on the Review step. */
export function StepSummary({ rows, note }: { rows: Array<[string, ReactNode]>; note?: ReactNode }) {
  return (
    <>
      <dl className="email-source-review">
        {rows.map(([term, value]) => (
          <div key={term} style={{ display: 'contents' }}><dt>{term}</dt><dd>{value || '—'}</dd></div>
        ))}
      </dl>
      {note ? <p className="muted">{note}</p> : null}
    </>
  );
}
