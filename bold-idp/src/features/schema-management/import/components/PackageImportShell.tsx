import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useEffect, useMemo, useState } from 'react';
import { SchemaApiError } from '../../api/schemaHttpClient';
import { importSchemaPackage, validateSchemaPackageImport, type PackageImportPreview } from '../importPackageApi';
import type { PackageImportResponse } from '../../catalog/models';
import { ModalShell } from '../../catalog/components/ModalShell';

const MAX_PACKAGE_BYTES = 2 * 1024 * 1024;

function validateSelectedFile(file: File | null) {
  if (!file) return ['Choose a .zip package file to continue.'];
  if (!file.name.toLowerCase().endsWith('.zip')) return ['The package must be a .zip file exported from Bold IDP.'];
  if (file.size > MAX_PACKAGE_BYTES) return ['The package is larger than 2 MB.'];
  return [];
}

type Step = 'select' | 'validating' | 'validated' | 'importing' | 'imported';

const STEPS: Array<{ key: string; label: string }> = [
  { key: 'select', label: '1. Choose package' },
  { key: 'validate', label: '2. Validate package' },
  { key: 'import', label: '3. Create schema' },
];

export function PackageImportShell({ onOpenPackage, onImported, open: controlledOpen, onClose }: {
  onOpenPackage?: (workspaceRoute: string) => void;
  /** Called after a successful import when the user chooses to stay on the catalog. */
  onImported?: (result: PackageImportResponse) => void;
  open?: boolean;
  onClose?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean | ((current: boolean) => boolean)) => {
    const next = typeof value === 'function' ? value(open) : value;
    if (controlled) { if (!next) onClose?.(); } else setInternalOpen(next);
  };
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [step, setStep] = useState<Step>('select');
  const [response, setResponse] = useState<PackageImportResponse | null>(null);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<PackageImportPreview | null>(null);

  // Close/reopen always starts clean: no file, no validation results, no errors.
  useEffect(() => {
    if (open) return;
    setSelectedFile(null); setStep('select'); setResponse(null); setServerErrors([]); setPreview(null);
  }, [open]);

  const clientErrors = useMemo(() => validateSelectedFile(selectedFile), [selectedFile]);
  const busy = step === 'validating' || step === 'importing';
  const packageErrors = preview?.errors ?? [];
  const canImport = step === 'validated' && clientErrors.length === 0 && Boolean(preview?.isValid) && packageErrors.length === 0 && serverErrors.length === 0;
  const activeStep = step === 'select' || step === 'validating' ? (preview ? 'validate' : 'select') : step === 'validated' ? 'validate' : 'import';

  const summaryRows: Array<[string, string | number]> = [
    ...(preview?.schemaName ? [['Schema Name', response?.packageName || preview.schemaName] as [string, string]] : []),
    ...(preview?.documentType ? [['Document Type', preview.documentType] as [string, string]] : []),
    ['Package Source', preview || response ? 'Imported' : '—'],
    ['Field Count', response?.validation.fieldCount ?? preview?.fieldCount ?? '—'],
    ['Rule Count', preview?.ruleCount ?? '—'],
    ...(response ? [['Mapping Count', response.validation.mappingCount] as [string, number]] : []),
    ['Warnings', preview || response ? (response?.validation.warnings.length ?? preview?.warnings.length ?? 0) : '—'],
    ['Errors', preview ? packageErrors.length : '—'],
    ['Name Conflicts', preview ? (preview.conflicts?.length ?? 0) : '—'],
  ];

  async function chooseFile(file: File | null) {
    setSelectedFile(file); setResponse(null); setServerErrors([]); setPreview(null); setStep('select');
    if (!file || validateSelectedFile(file).length > 0) return;
    setStep('validating');
    try {
      setPreview(await validateSchemaPackageImport(file));
      setStep('validated');
    } catch (error) {
      setServerErrors([error instanceof Error ? error.message : 'The package could not be validated.']);
      setStep('select');
    }
  }

  async function handleImport() {
    if (!selectedFile || !canImport) return;
    setStep('importing');
    setServerErrors([]);
    try {
      const result = await importSchemaPackage(selectedFile);
      setResponse(result);
      setStep('imported');
      onImported?.(result);
    } catch (error) {
      setServerErrors([error instanceof SchemaApiError || error instanceof Error ? error.message : 'Import failed.']);
      setStep('validated');
    }
  }

  return (
    <section aria-label="Import Package Shell">
      {!controlled && <ButtonComponent type="button" onClick={() => setOpen((value) => !value)}>Import Package</ButtonComponent>}
      {open && (
        <ModalShell label="Import Dialog" width="720px" onClose={() => { if (!busy) setOpen(false); }}>
          <h2>Import Package</h2>
          <p className="note">Import a schema package exported from Bold IDP (for example from another environment or a backup). All fields, classifier settings, validation rules and export mappings are created in one step.</p>

          <ol aria-label="Import steps" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, listStyle: 'none', padding: 0, margin: '16px 0' }}>
            {STEPS.map((item) => {
              const current = activeStep === item.key;
              return (
                <li key={item.key} aria-current={current ? 'step' : undefined} style={{ textAlign: 'center', padding: '8px 4px', borderBottom: `3px solid ${current ? 'var(--bds-border-brand)' : 'var(--bds-border-secondary)'}`, color: current ? 'var(--bds-text-brand-strong)' : 'var(--bds-text-tertiary)', fontWeight: current ? 700 : 500 }}>{item.label}</li>
              );
            })}
          </ol>

          {step !== 'imported' && (
            <section aria-label="Package File Selection" style={{ marginBottom: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'center', gap: 8 }}>
                <label htmlFor="package-file" style={{ fontWeight: 500 }}>Package File</label>
                <input
                  id="package-file"
                  className="package-file-input"
                  aria-label="Package File"
                  type="file"
                  accept=".zip"
                  disabled={busy}
                  onChange={(event) => { void chooseFile(event.target.files?.[0] ?? null); }}
                />
              </div>
              <p aria-label="Selected File" style={{ margin: '8px 0 0', fontSize: 13, color: selectedFile ? 'var(--bds-text-primary)' : 'var(--bds-text-tertiary)' }}>{selectedFile?.name || 'No file selected'}</p>
              {selectedFile && clientErrors.length > 0 && <div role="alert" style={{ margin: '8px 0 0', color: 'var(--bds-text-error)', fontSize: 13 }}>{clientErrors.map((message, index) => <p key={`${index}-${message}`} style={{ margin: 0 }}>{message}</p>)}</div>}
              {!selectedFile && <p className="note" style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--bds-text-tertiary)' }}>{clientErrors[0]}</p>}
            </section>
          )}

          <section aria-label="Import Validation Summary" style={{ padding: 12, border: '1px solid var(--bds-border-secondary)', borderRadius: 4, background: 'var(--bds-bg-secondary)' }}>
            <h3 style={{ margin: '0 0 8px' }}>Validation Summary</h3>
            <dl style={{ display: 'grid', gridTemplateColumns: '160px 1fr', rowGap: 6, columnGap: 12, margin: 0 }}>
              {summaryRows.map(([label, value]) => (
                <div key={label} style={{ display: 'contents' }}>
                  <dt style={{ color: 'var(--bds-text-tertiary)' }}>{label}</dt>
                  <dd style={{ margin: 0, fontWeight: 500 }} aria-label={`${label}: ${value}`}>{value}</dd>
                </div>
              ))}
            </dl>
            {packageErrors.length > 0 && <div role="alert" style={{ marginTop: 8, color: 'var(--bds-text-error)' }}>{packageErrors.map((item, index) => <p key={`${index}-${item.message}`} style={{ margin: '2px 0' }}>{item.message}</p>)}</div>}
            {(preview?.conflicts?.length ?? 0) > 0 && <ul aria-label="Name conflicts" style={{ margin: '8px 0 0', paddingLeft: 18, color: 'var(--bds-text-warning)' }}>{preview!.conflicts!.map((item, index) => <li key={`${index}-${item.message}`}>{item.message}</li>)}</ul>}
            {(preview?.warnings.length ?? 0) > 0 && <ul aria-label="Import warnings" style={{ margin: '8px 0 0', paddingLeft: 18, color: 'var(--bds-text-warning)' }}>{preview!.warnings.map((item, index) => <li key={`${index}-${item.message}`}>{item.message}</li>)}</ul>}
            {serverErrors.length > 0 && <div role="alert" style={{ marginTop: 8, color: 'var(--bds-text-error)' }}>{serverErrors.map((message, index) => <p key={`${index}-${message}`} style={{ margin: '2px 0' }}>{message}</p>)}</div>}
          </section>

          {response && (
            <p role="status" style={{ marginTop: 12 }}>
              {response.packageName} was imported{response.status === 'Enabled' ? ' and is active.' : '. It is inactive; activate it from the catalog when you are ready to use it.'}
            </p>
          )}

          <p aria-live="polite" style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--bds-text-secondary)', minHeight: 18 }}>{step === 'validating' ? 'Validating the package on the server.' : step === 'importing' ? 'Creating the schema from the package.' : step === 'validated' && canImport ? 'The package is valid and ready to import.' : ''}</p>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--bds-border-secondary)' }}>
            {step === 'imported' && response ? (
              <>
                <ButtonComponent key="done-close" type="button" cssClass="e-btn e-outline" onClick={() => setOpen(false)}>Close</ButtonComponent>
                <ButtonComponent key="done-open" type="button" cssClass="e-btn e-primary" onClick={() => onOpenPackage?.(response.workspaceRoute)}>Open Schema</ButtonComponent>
              </>
            ) : (
              <>
                <ButtonComponent key="import-cancel" type="button" cssClass="e-btn e-outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</ButtonComponent>
                <ButtonComponent key="import-run" type="button" cssClass="e-btn e-primary" onClick={() => void handleImport()} disabled={!canImport || busy}>{step === 'importing' ? 'Importing…' : 'Import'}</ButtonComponent>
              </>
            )}
          </div>
        </ModalShell>
      )}
    </section>
  );
}
