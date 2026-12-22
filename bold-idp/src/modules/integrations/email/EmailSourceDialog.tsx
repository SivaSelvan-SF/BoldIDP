import { SfInput, SfCheckBox, SfRadio } from '@/shared/syncfusion/SfInput';
import { SfSelect } from '@/shared/syncfusion/SfSelect';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ApiError } from '@/services/apiClient';
import { FormErrorSummary } from '../components/FormErrorSummary';
import {
  RETRY_OPTIONS, SOURCE_CHOICES, SOURCE_TYPES, actionLabel, allowedActions, changeType, choiceOf,
  isImap, newDraft, pollOptions, normalize, pollLabel, requiresImportedFolder, validateDraft, type EmailSourceDraft, type EmailSourceType,
} from './emailSourceRules';
import { draftFromSource, testEmailSource, type ConnectionTestResult, type EmailSourceDto } from './emailSourcesApi';
import { useEmailIntakeSettings, useFolders, useSaveEmailSource } from './useEmailSources';
import { SignInError, signInWithPopup } from './emailSignIn';
import { useEnvironmentVariables } from '../environment/useEnvironmentVariables';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function Proposed() {
  return <span className="pill p-warn email-source__proposed">Proposed</span>;
}

/** The four steps of the dialog. Fields are grouped; their rules and messages are unchanged. */
const STEPS = ['Connect', 'What to import', 'After import', 'Review'] as const;
/** Fields whose errors appear on each step, so Save can open the first step that needs fixing. */
const STEP_FIELDS: string[][] = [
  ['type', 'name', 'account', 'connectionId', 'mailboxAddress', 'imapHost', 'imapPort', 'host', 'port', 'username', 'password', 'folder'],
  ['allowedSenders', 'subjectContains', 'pollIntervalMinutes'],
  ['afterImport', 'importedFolder', 'failedFolder', 'maxRetries'],
];
function stepWithError(found: Record<string, string>): number | null {
  const keys = Object.keys(found);
  if (keys.length === 0) return null;
  const index = STEP_FIELDS.findIndex((fields) => keys.some((k) => fields.includes(k)));
  return index === -1 ? 0 : index;
}
const stepClass = (active: boolean) => `email-source-step${active ? '' : ' email-source-step--hidden'}`;

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="review-dialog__error" role="alert">{message}</p> : null;
}

/** Add or edit an email source (S-009C client §2). `source` null means add. */
export function EmailSourceDialog({ open, source, onClose }: { open: boolean; source: EmailSourceDto | null; onClose: () => void }) {
  const [draft, setDraft] = useState<EmailSourceDraft>(() => (source ? draftFromSource(source) : newDraft()));
  const [signInAccount, setSignInAccount] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitTried, setSubmitTried] = useState(false);
  // Steps only group the existing fields; every step stays mounted, so nothing typed is lost and Save works from any step.
  const [step, setStep] = useState(0);
  const [test, setTest] = useState<ConnectionTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [signingIn, setSigningIn] = useState<AbortController | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const save = useSaveEmailSource();
  const settings = useEmailIntakeSettings();
  const live = settings.data?.connectorMode === 'Live';
  const providerReady = Boolean(settings.data?.providers?.[draft.type]);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordMode, setPasswordMode] = useState<'manual' | 'env'>('manual');
  const { data: envVars = [] } = useEnvironmentVariables();
  const readOnlyTypes = settings.data?.readOnlyProviders ?? [];
  const isReadOnly = (type: EmailSourceType) => readOnlyTypes.includes(type);
  const readOnly = isReadOnly(draft.type);
  const folderMailbox = draft.type === 'Microsoft365' && EMAIL_PATTERN.test(draft.mailboxAddress.trim()) ? draft.mailboxAddress.trim() : '';
  const folders = useFolders(draft.type, draft.account, draft.connectionId, folderMailbox, isImap(draft.type));

  useEffect(() => {
    if (!open) return;
    const start = source ? draftFromSource(source) : newDraft();
    setDraft(start);
    setPasswordMode(start.password.startsWith('env:') ? 'env' : 'manual');
    setSignInAccount('');
    setErrors({});
    setServerError(null);
    setTest(null);
    save.reset();
  }, [open, source]); // eslint-disable-line react-hooks/exhaustive-deps

  // Read-only Microsoft 365 (server setting) allows only "Leave in mailbox"; apply it once the settings are known.
  useEffect(() => {
    if (open) setDraft((d) => normalize(d, readOnlyTypes.includes(d.type)));
  }, [open, source, readOnlyTypes.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  // Closing the dialog stops waiting for a sign-in that is still open.
  useEffect(() => () => { signingIn?.abort(); }, [signingIn]);
  useEffect(() => { if (!open) signingIn?.abort(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => { previous?.focus?.(); };
  }, [open]);

  if (!open) return null;

  const editing = Boolean(source);
  const gmail = draft.type === 'Gmail';
  const imap = isImap(draft.type);
  const google = gmail;
  const signInLabel = google ? 'Sign in with Google' : 'Sign in with Microsoft';
  const actions = allowedActions(draft.type, draft.onlyUnread, readOnly);
  const leave = draft.afterImport === 'LeaveInMailbox';
  const folderOptions = folders.data && folders.data.length ? folders.data : [draft.folder];
  const update = (patch: Partial<EmailSourceDraft>) => { setDraft((d) => { const next = { ...d, ...patch }; return normalize(next, isReadOnly(next.type)); }); setTest(null); };
  const switchType = (type: EmailSourceType) => { setDraft((d) => normalize(changeType(d, type), isReadOnly(type))); setSignInAccount(''); setTest(null); };

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') { event.stopPropagation(); closeRef.current(); return; }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function signIn() {
    const account = signInAccount.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(account)) { setErrors((e) => ({ ...e, account: 'Enter the account to sign in with.' })); return; }
    setErrors(({ account: _removed, ...rest }) => rest);
    update({ account, mailboxAddress: draft.type === 'Microsoft365' && !draft.mailboxAddress ? account : draft.mailboxAddress });
  }

  async function popupSignIn() {
    const controller = new AbortController();
    setSigningIn(controller);
    setErrors(({ account: _removed, ...rest }) => rest);
    try {
      const result = await signInWithPopup(draft.type, { signal: controller.signal });
      update({
        account: result.account,
        connectionId: result.connectionId,
        mailboxAddress: draft.type === 'Microsoft365' && !draft.mailboxAddress ? result.account : draft.mailboxAddress,
      });
    } catch (error) {
      if (!(error instanceof SignInError && error.cancelled)) {
        setErrors((e) => ({ ...e, account: error instanceof Error ? error.message : 'Sign-in failed.' }));
      }
    } finally {
      setSigningIn(null);
    }
  }

  async function runTest() {
    if (isImap(draft.type)) {
      const found = validateDraft(draft, readOnly);
      setErrors(found);
      if (found.account || found.imapHost || found.imapPort || found.password) return;
      if (!draft.password) { setTest({ succeeded: false, checks: [{ name: 'Authentication', passed: false, detail: 'Enter the password to test the connection.' }] }); return; }
    } else if (!draft.account) { setTest({ succeeded: false, checks: [{ name: 'Authentication', passed: false, detail: 'Sign in first.' }] }); return; }
    setTesting(true);
    try {
      setTest(await testEmailSource(draft));
    } catch (error) {
      setTest({ succeeded: false, checks: [{ name: 'Connection', passed: false, detail: error instanceof Error ? error.message : 'Test failed.' }] });
    } finally {
      setTesting(false);
    }
  }

  async function submit() {
    setSubmitTried(true);
    const found = validateDraft(draft, readOnly);
    setErrors(found);
    const firstStep = stepWithError(found);
    if (firstStep !== null) setStep(firstStep);
    setServerError(null);
    if (Object.keys(found).length > 0) return;
    try {
      await save.mutateAsync({ id: source?.id, draft });
      closeRef.current();
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length) {
        setErrors(Object.fromEntries(error.fieldErrors.map((e) => [e.field, e.message])));
      }
      setServerError(error instanceof Error ? error.message : 'The source could not be saved.');
    }
  }

  const describedBy = (field: string) => (errors[field] ? `es-${field}-error` : undefined);

  return createPortal(
    <div className="review-dialog__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} className="review-dialog review-dialog--wide email-source-dialog" role="dialog" aria-modal="true" aria-labelledby="es-title" tabIndex={-1}>
        <header className="review-dialog__header">
          <h2 id="es-title" className="review-dialog__title">{editing ? 'Edit email source' : 'Add email source'}</h2>
          <ButtonComponent type="button" cssClass="review-dialog__close" aria-label="Close" onClick={onClose}>×</ButtonComponent>
        </header>

        <div className="email-source-steps e-btn-group" role="tablist" aria-label="Steps">
          {STEPS.map((label, i) => (
            <button key={label} type="button" role="tab" id={`es-step-${i}`} aria-selected={step === i} aria-controls={`es-panel-${i}`}
              className={`e-btn e-flat email-source-steps__tab${step === i ? ' email-source-steps__tab--active' : ''}`} onClick={() => setStep(i)}>
              {i + 1}. {label}
            </button>
          ))}
        </div>

        <div className="review-dialog__body email-source-form">
          <div id="es-panel-0" role="tabpanel" aria-labelledby="es-step-0" className={stepClass(step === 0)}>
          {editing ? (
            <p className="muted">{SOURCE_TYPES.find((t) => t.value === draft.type)?.label}. {SOURCE_TYPES.find((t) => t.value === draft.type)?.description}</p>
          ) : (
            <fieldset className="email-source-form__types">
              <legend>Source type</legend>
              {SOURCE_CHOICES.map((t) => {
                const active = choiceOf(draft.type) === t.value;
                return (
                  <label key={t.value} className={`email-source-form__type${active ? ' email-source-form__type--active' : ''}`}>
                    <input type="radio" name="es-type" value={t.value} checked={active}
                      onChange={() => { if (!active) switchType(t.value); }} />
                    <span><b>{t.label}</b><small>{t.description}</small></span>
                  </label>
                );
              })}
            </fieldset>
          )}

          <label htmlFor="es-name">Name *</label>
          <SfInput id="es-name" className="email-source-form__input" maxLength={100} value={draft.name} placeholder="For example, Accounts Payable Mailbox"
            aria-invalid={Boolean(errors.name)} aria-describedby={describedBy('name')} onChange={(e) => update({ name: e.target.value })} />
          <FieldError id="es-name-error" message={errors.name} />

          <section className="email-source-form__section" aria-labelledby="es-connection">
            <h3 id="es-connection">Connection</h3>
            {imap ? (
              <div className="email-source-form__imap">
                <label htmlFor="es-host">Server *</label>
                <SfInput id="es-host" className="email-source-form__input" value={draft.imapHost} placeholder="imap.example.com" autoComplete="off"
                  aria-invalid={Boolean(errors.imapHost)} aria-describedby={describedBy('imapHost')} onChange={(e) => update({ imapHost: e.target.value })} />
                <FieldError id="es-imapHost-error" message={errors.imapHost} />
                <label htmlFor="es-port">Port *</label>
                <SfInput id="es-port" className="email-source-form__input" inputMode="numeric" value={draft.imapPort}
                  aria-invalid={Boolean(errors.imapPort)} aria-describedby={describedBy('imapPort')} onChange={(e) => update({ imapPort: e.target.value })} />
                <FieldError id="es-imapPort-error" message={errors.imapPort} />
                <label htmlFor="es-username">Username *</label>
                <SfInput id="es-username" className="email-source-form__input" value={draft.account} autoComplete="off" placeholder="ap@example.com"
                  aria-invalid={Boolean(errors.account)} aria-describedby={describedBy('account')} onChange={(e) => update({ account: e.target.value })} />
                <FieldError id="es-account-error" message={errors.account} />
                <label htmlFor="es-password">Password *</label>
                <div style={{ display: 'flex', gap: 12, marginBottom: 6 }}>
                  <SfRadio className="tog" label="Type or paste password" name="es-password-mode" checked={passwordMode === 'manual'} onChange={() => { setPasswordMode('manual'); if (draft.password.startsWith('env:')) update({ password: '' }); }} />
                  <SfRadio className="tog" label="Saved secret" name="es-password-mode" checked={passwordMode === 'env'} onChange={() => { setPasswordMode('env'); if (!draft.password.startsWith('env:')) update({ password: '' }); }} />
                </div>
                {passwordMode === 'env' ? (
                  <SfSelect id="es-password" className="review-dialog__select" value={draft.password.startsWith('env:') ? draft.password : ''}
                    aria-invalid={Boolean(errors.password)} aria-describedby={describedBy('password')} onChange={(e) => update({ password: e.target.value })}>
                    <option value="">Select an environment variable...</option>
                    {envVars.map((v) => <option key={v.id} value={`env:${v.name}`}>env:{v.name}{v.description ? ` (${v.description})` : ''}</option>)}
                  </SfSelect>
                ) : (
                  <div className="email-source-form__row">
                    <SfInput id="es-password" className="email-source-form__input" type={showPassword ? 'text' : 'password'} value={draft.password} autoComplete="new-password"
                      placeholder={draft.passwordSaved ? 'Leave blank to keep the saved password' : ''}
                      aria-invalid={Boolean(errors.password)} aria-describedby={describedBy('password')} onChange={(e) => update({ password: e.target.value })} />
                    <ButtonComponent type="button" cssClass="secondary-button" aria-pressed={showPassword} onClick={() => setShowPassword((v) => !v)}>{showPassword ? 'Hide' : 'Show'}</ButtonComponent>
                  </div>
                )}
                <FieldError id="es-password-error" message={errors.password} />
                <p className="muted">Security: SSL/TLS. The password is stored securely and is never shown again.</p>
              </div>
            ) : draft.account ? (
              <div className="email-source-form__account">
                <span className="pill p-ok">Connected</span> <b>{draft.account}</b>
                <ButtonComponent type="button" cssClass="secondary-button" onClick={() => { update({ account: '', connectionId: '' }); setSignInAccount(''); }}>Switch account</ButtonComponent>
              </div>
            ) : !settings.data ? (
              <div className="email-source-form__signin" role="status">
                {settings.isError ? (
                  <p className="schema-editor__banner schema-editor__banner--error">
                    Could not load the sign-in options from the server. Check that the server is running, then{' '}
                    <ButtonComponent type="button" cssClass="secondary-button" onClick={() => { void settings.refetch(); }}>Try again</ButtonComponent>
                  </p>
                ) : (
                  <p className="muted">Checking sign-in options…</p>
                )}
              </div>
            ) : live ? (
              <div className="email-source-form__signin">
                <p className="email-source-form__label">{google ? 'Google account' : 'Microsoft account'} *</p>
                <div className="email-source-form__row">
                  <ButtonComponent type="button" cssClass="button primary" disabled={!providerReady || Boolean(signingIn)} aria-describedby={describedBy('account')}
                    onClick={() => { void popupSignIn(); }}>
                    {signingIn ? 'Waiting for sign-in…' : signInLabel}
                  </ButtonComponent>
                  {signingIn ? <ButtonComponent type="button" cssClass="secondary-button" onClick={() => signingIn.abort()}>Cancel sign-in</ButtonComponent> : null}
                </div>
                {signingIn ? <p className="muted" role="status">Finish signing in in the window that opened.</p> : null}
                {!providerReady ? <p className="muted">{google ? 'Google' : 'Microsoft'} sign-in is not configured on the server yet.</p> : null}
                <FieldError id="es-account-error" message={errors.account} />
              </div>
            ) : (
              <div className="email-source-form__signin">
                <p className="schema-editor__banner schema-editor__banner--warning">Simulated sign-in: type any account. No real mailbox is contacted.</p>
                <label htmlFor="es-signin">{google ? 'Google account' : 'Microsoft account'} *</label>
                <div className="email-source-form__row">
                  <SfInput id="es-signin" type="email" className="email-source-form__input" value={signInAccount} placeholder={google ? 'ap@example.com' : 'ap@contoso.com'}
                    aria-invalid={Boolean(errors.account)} aria-describedby={describedBy('account')} onChange={(e) => setSignInAccount(e.target.value)} />
                  <ButtonComponent type="button" cssClass="button primary" onClick={signIn}>{signInLabel}</ButtonComponent>
                </div>
                <FieldError id="es-account-error" message={errors.account} />
              </div>
            )}
            {imap ? null : (
            <p className="muted">
              {gmail
                ? 'Grants permission to read and modify Gmail messages. Importing stops if access is revoked.'
                : 'Delegated access. Importing stops if this user leaves, changes their password or consent is revoked. Shared mailboxes need Full Access.'}
            </p>
            )}
            {readOnly ? (
              <p className="schema-editor__banner schema-editor__banner--warning" role="note">
                Read-only access (testing): Bold IDP only reads mail. Emails stay unchanged in the mailbox, only your own mailbox can be watched,
                and only emails received after saving are imported.
              </p>
            ) : null}

            {draft.type !== 'Microsoft365' ? null : (
              <>
                <label htmlFor="es-mailbox">Mailbox address *</label>
                <SfInput id="es-mailbox" type="email" className="email-source-form__input" value={draft.mailboxAddress} placeholder="invoices@contoso.com"
                  readOnly={readOnly} aria-invalid={Boolean(errors.mailboxAddress)} aria-describedby={describedBy('mailboxAddress')} onChange={(e) => update({ mailboxAddress: e.target.value })} />
                <FieldError id="es-mailboxAddress-error" message={errors.mailboxAddress} />
              </>
            )}

            <label htmlFor="es-folder">{gmail ? 'Label to watch' : 'Folder to watch'}</label>
            {imap ? (
              <SfInput id="es-folder" className="email-source-form__input" value={draft.folder} aria-invalid={Boolean(errors.folder)}
                aria-describedby={describedBy('folder')} onChange={(e) => update({ folder: e.target.value })} />
            ) : (
              <SfSelect id="es-folder" className="review-dialog__select" value={draft.folder} disabled={!draft.account} onChange={(e) => update({ folder: e.target.value })}>
                {folderOptions.map((f) => <option key={f} value={f}>{f}</option>)}
              </SfSelect>
            )}
            <FieldError id="es-folder-error" message={errors.folder} />
            <p className="muted">{imap ? 'Default: INBOX.' : draft.account ? (folders.isError ? 'Folders could not be loaded.' : `Loaded from the ${gmail ? 'Gmail account' : 'mailbox'}.`) : 'Sign in to choose.'}</p>
          </section>

          </div>

          <div id="es-panel-1" role="tabpanel" aria-labelledby="es-step-1" className={stepClass(step === 1)}>
          <section className="email-source-form__section" aria-labelledby="es-import">
            <h3 id="es-import">What to import</h3>
            <p className="muted">Attachments: PDF, JPG and PNG. Other types are skipped and shown under Email activity.</p>
            <label htmlFor="es-from">Only accept mail from</label>
            <SfInput id="es-from" className="email-source-form__input" value={draft.allowedSenders} placeholder="*@northwind.com, ap@partner.com" onChange={(e) => update({ allowedSenders: e.target.value })} />
            <p className="muted">Separate with commas. Not case-sensitive. Empty accepts every sender.</p>
            <label htmlFor="es-subject">Subject contains</label>
            <SfInput id="es-subject" className="email-source-form__input" value={draft.subjectContains} placeholder="Invoice" onChange={(e) => update({ subjectContains: e.target.value })} />
            <SfCheckBox className="email-source-form__check" label="Only unread messages" checked={draft.onlyUnread} onChange={(e) => update({ onlyUnread: e.target.checked })} />
            <label className="email-source-form__check"><input type="checkbox" checked={draft.ignoreInlineImages} onChange={(e) => update({ ignoreInlineImages: e.target.checked })} /> Ignore signature logos and inline images <Proposed /></label>
          </section>

          <section className="email-source-form__section" aria-labelledby="es-schedule">
            <h3 id="es-schedule">Schedule</h3>
            <label htmlFor="es-poll">Check for new items every</label>
            <SfSelect id="es-poll" className="review-dialog__select" value={draft.pollIntervalMinutes} onChange={(e) => update({ pollIntervalMinutes: Number(e.target.value) })}>
              {pollOptions(draft.type).map((n) => <option key={n} value={n}>{pollLabel(n)}</option>)}
            </SfSelect>
            {editing ? null : (
              <SfCheckBox className="email-source-form__check" label="Start importing after saving" checked={draft.enabled} onChange={(e) => update({ enabled: e.target.checked })} />
            )}
          </section>
          </div>

          <div id="es-panel-2" role="tabpanel" aria-labelledby="es-step-2" className={stepClass(step === 2)}>
          <section className="email-source-form__section" aria-labelledby="es-after">
            <h3 id="es-after">After import</h3>
            <label htmlFor="es-action">Then</label>
            <SfSelect id="es-action" className="review-dialog__select" value={draft.afterImport} onChange={(e) => update({ afterImport: e.target.value as EmailSourceDraft['afterImport'] })}>
              {actions.map((a) => <option key={a} value={a}>{actionLabel(a, draft.type)}</option>)}
            </SfSelect>
            <p className="muted">
              {leave ? 'Each email is imported once and left as it is.'
                : 'Applied after all attachments of an email are imported.'}
            </p>
            {requiresImportedFolder(draft.afterImport) ? (
              <>
                <label htmlFor="es-imported">Folder for imported emails *</label>
                <SfInput id="es-imported" className="email-source-form__input" value={draft.importedFolder} aria-invalid={Boolean(errors.importedFolder)}
                  aria-describedby={describedBy('importedFolder')} onChange={(e) => update({ importedFolder: e.target.value })} />
                <FieldError id="es-importedFolder-error" message={errors.importedFolder} />
              </>
            ) : null}
            {leave ? null : (
              <>
                <label htmlFor="es-failed">{gmail ? 'Label' : 'Folder'} for emails that fail * <Proposed /></label>
                <SfInput id="es-failed" className="email-source-form__input" value={draft.failedFolder} aria-invalid={Boolean(errors.failedFolder)}
                  aria-describedby={describedBy('failedFolder')} onChange={(e) => update({ failedFolder: e.target.value })} />
                <FieldError id="es-failedFolder-error" message={errors.failedFolder} />
                <p className="muted">Always required, so failed emails are not retried forever.</p>
              </>
            )}
            <label htmlFor="es-retry">Retry a failed email <Proposed /></label>
            <SfSelect id="es-retry" className="review-dialog__select" value={draft.maxRetries} onChange={(e) => update({ maxRetries: Number(e.target.value) })}>
              {RETRY_OPTIONS.map((n) => <option key={n} value={n}>{n} time{n > 1 ? 's' : ''}</option>)}
            </SfSelect>
          </section>

          </div>

          <div id="es-panel-3" role="tabpanel" aria-labelledby="es-step-3" className={stepClass(step === 3)}>
            {step === 3 ? (
              <dl className="email-source-review">
                <dt>Source</dt><dd>{draft.name || '—'} · {SOURCE_TYPES.find((t) => t.value === draft.type)?.label}</dd>
                <dt>Mailbox</dt><dd>{(draft.mailboxAddress || draft.account) || '—'}{draft.folder ? ` · ${draft.folder}` : ''}</dd>
                <dt>Imports</dt><dd>{[draft.allowedSenders && `from ${draft.allowedSenders}`, draft.subjectContains && `subject contains "${draft.subjectContains}"`, draft.onlyUnread && 'unread only'].filter(Boolean).join(', ') || 'Every email with a PDF, JPG or PNG attachment'}</dd>
                <dt>Checks</dt><dd>Every {pollLabel(draft.pollIntervalMinutes)}</dd>
                <dt>Then</dt><dd>{actionLabel(draft.afterImport, draft.type)}{leave ? '' : ` · failures to ${draft.failedFolder || '—'}`}</dd>
              </dl>
            ) : null}
            <p className="muted">Test the connection before you save. {editing ? '' : 'The source starts importing after saving if Start importing after saving is ticked.'}</p>
          </div>
        </div>

        <div aria-live="polite" style={{ padding: '0 20px' }}>
          {test ? (
            <div className={`schema-editor__banner ${test.succeeded ? 'schema-editor__banner--success' : 'schema-editor__banner--error'}`} role="status">
              <b>{test.succeeded ? (test.mode === 'Fake' ? 'Simulated connection works. No real mailbox was contacted.' : 'Connection works.') : 'Connection test found problems.'}</b>
              <ul className="email-source-form__checks">
                {test.checks.map((c) => <li key={c.name}>{c.passed ? '✓' : '✗'} {c.name}{c.detail ? `: ${c.detail}` : ''}</li>)}
              </ul>
            </div>
          ) : null}
          <FormErrorSummary count={Object.keys(errors).length} visible={submitTried} />
          {serverError ? <p className="schema-editor__banner schema-editor__banner--error" role="alert">{serverError}</p> : null}
        </div>

        <div className="review-dialog__actions">
          <ButtonComponent type="button" cssClass="secondary-button" onClick={onClose}>Cancel</ButtonComponent>
          <ButtonComponent type="button" cssClass="secondary-button" onClick={() => { void runTest(); }} disabled={testing}>{testing ? 'Testing…' : 'Test connection'}</ButtonComponent>
          <span className="email-source-steps__spacer" />
          {step > 0 ? <ButtonComponent type="button" cssClass="e-btn email-source-steps__nav" onClick={() => setStep((n) => n - 1)}>Back</ButtonComponent> : null}
          {step < STEPS.length - 1 ? <ButtonComponent type="button" cssClass="e-btn email-source-steps__nav" onClick={() => setStep((n) => n + 1)}>Next</ButtonComponent> : null}
          <ButtonComponent type="button" cssClass="button primary" onClick={() => { void submit(); }} disabled={save.isPending}>{editing ? 'Save changes' : 'Save and start'}</ButtonComponent>
        </div>
      </div>
    </div>,
    document.body,
  );
}
