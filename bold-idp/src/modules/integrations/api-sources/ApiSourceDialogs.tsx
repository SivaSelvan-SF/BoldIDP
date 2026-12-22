import { SfSelect } from '@/shared/syncfusion/SfSelect';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useState, type ReactNode } from 'react';
import { DEFAULT_GRACE, GRACE_OPTIONS, type GracePeriod } from './apiSourceRules';
import { ConnectionDetails, type CredentialKind, type Revealed } from './ConnectionDetails';
import type { ApiIntakeSettings, ApiSourceDto } from './apiSourcesApi';

function Shell({ id, title, children, actions, onCancel, wide }: { id: string; title: string; children: ReactNode; actions: ReactNode; onCancel: () => void; wide?: boolean }) {
  return (
    <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}>
      <div className={wide ? 'review-dialog review-dialog--wide' : 'review-dialog'} role="dialog" aria-modal="true" aria-labelledby={id}>
        <header className="review-dialog__header">
          <h2 id={id} className="review-dialog__title">{title}</h2>
          <ButtonComponent type="button" cssClass="review-dialog__close" aria-label="Close" onClick={onCancel}>×</ButtonComponent>
        </header>
        <div className="review-dialog__body">{children}</div>
        <div className="review-dialog__actions">{actions}</div>
      </div>
    </div>
  );
}

/** FR-05: choose how long the old value keeps working. */
export function RegenerateDialog({ kind, busy, onConfirm, onCancel }: { kind: CredentialKind; busy: boolean; onConfirm: (grace: GracePeriod) => void; onCancel: () => void }) {
  const [grace, setGrace] = useState<GracePeriod>(DEFAULT_GRACE);
  const label = kind === 'apiKey' ? 'API key' : 'HMAC secret';
  return (
    <Shell id="as-regen-title" title={`Regenerate ${label}`} onCancel={onCancel} actions={(
      <>
        <ButtonComponent type="button" cssClass="secondary-button" created={function focusSafeChoice(this: { element?: HTMLElement }) { this.element?.focus(); }} onClick={onCancel}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="button primary" disabled={busy} onClick={() => onConfirm(grace)}>Regenerate</ButtonComponent>
      </>
    )}>
      <p>A new {label} is created and shown once. Keep the old one working for a while so the integration can switch without downtime.</p>
      <label htmlFor="as-grace">Old {label} keeps working for</label>
      <SfSelect id="as-grace" className="review-dialog__select" value={grace} onChange={(e) => setGrace(e.target.value as GracePeriod)}>
        {GRACE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </SfSelect>
      <p className="muted">At most two {label}s are valid at once. Regenerating again ends any earlier grace period.</p>
    </Shell>
  );
}

export function ConfirmDialog({ title, body, confirmLabel, busy, onConfirm, onCancel }: {
  title: string; body: string; confirmLabel: string; busy: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Shell id="as-confirm-title" title={title} onCancel={onCancel} actions={(
      <>
        <ButtonComponent type="button" cssClass="secondary-button" created={function focusSafeChoice(this: { element?: HTMLElement }) { this.element?.focus(); }} onClick={onCancel}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="button primary" disabled={busy} onClick={onConfirm}>{confirmLabel}</ButtonComponent>
      </>
    )}>
      <p>{body}</p>
    </Shell>
  );
}

export function DeleteSourceDialog({ name, signing, busy, onConfirm, onCancel }: { name: string; signing: boolean; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Shell id="as-delete-title" title={`Delete ${name}?`} onCancel={onCancel} actions={(
      <>
        <ButtonComponent type="button" cssClass="secondary-button" created={function focusSafeChoice(this: { element?: HTMLElement }) { this.element?.focus(); }} onClick={onCancel}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="button primary" disabled={busy} onClick={onConfirm}>Delete source</ButtonComponent>
      </>
    )}>
      <p>The API key{signing ? ' and HMAC secret are' : ' is'} revoked at once and the endpoint stops working. Documents already received are kept.</p>
    </Shell>
  );
}

/** Shown after a source is created: endpoint, one-time credentials, summary and example. */
export function ConnectionDetailsDialog({ source, settings, revealed, onCopied, onNotice, onDone }: {
  source: ApiSourceDto; settings?: ApiIntakeSettings; revealed: Revealed; onCopied: (kind: CredentialKind) => void; onNotice: (text: string) => void; onDone: () => void;
}) {
  return (
    <Shell id="as-created-title" wide title="Connection details" onCancel={onDone} actions={(
      <ButtonComponent type="button" cssClass="button primary" created={function focusSafeChoice(this: { element?: HTMLElement }) { this.element?.focus(); }} onClick={onDone}>Done</ButtonComponent>
    )}>
      <ConnectionDetails embedded source={source} settings={settings} previewSigning={source.signingEnabled} revealed={revealed}
        canManage={false} onCopied={onCopied} onRegenerate={() => undefined} onRevoke={() => undefined} onDone={onDone} onNotice={onNotice} />
    </Shell>
  );
}
