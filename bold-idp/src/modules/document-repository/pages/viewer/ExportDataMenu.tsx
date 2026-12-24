import { useEffect, useRef, useState } from 'react';
import { DropDownButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';
import { RepositoryApi, type DocumentExportFormat } from '@/services/document.service';

const OPTIONS: { format: DocumentExportFormat; label: string; hint: string }[] = [
  { format: 'json', label: 'JSON', hint: 'Nested, tables as arrays' },
  { format: 'xml', label: 'XML', hint: 'Nested, table rows as Row elements' },
  { format: 'csv', label: 'CSV', hint: 'One row, table values as LineItems[1].Amount' },
  { format: 'xlsx', label: 'Excel', hint: 'Document sheet plus one sheet per table' },
];

type Props = { documentId: string | undefined; fileName: string; disabled?: boolean };

/**
 * "Export Data": downloads the document's data shaped like its schema, in the chosen format. Destination field mappings
 * (REST API, SFTP, Database) are not applied. Approved values once approved; before that the current review or extracted values.
 */
export function ExportDataMenu({ documentId, fileName, disabled }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  // Escape closes the Syncfusion menu; hand focus back to the Export Data button once the viewer has settled.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !document.querySelector('.e-dropdown-popup.e-popup-open')) return;
      window.setTimeout(() => wrapRef.current?.querySelector<HTMLElement>('button')?.focus(), 150);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  const [busy, setBusy] = useState<DocumentExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (format: DocumentExportFormat) => {
    if (!documentId) return;
    setBusy(format);
    setError(null);
    try {
      await RepositoryApi.exportDocumentData(documentId, format, fileName.replace(/\.[^.]+$/, '') || 'document');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
    } finally {
      setBusy(null);
    }
  };

  // Syncfusion menu: keyboard, focus, Escape and click-outside come with the component.
  const items = OPTIONS.map((o) => ({ id: `export-${o.format}`, text: `${o.label} – ${o.hint}` }));
  const onSelect = (args: MenuEventArgs) => {
    const option = OPTIONS.find((o) => `export-${o.format}` === args.item?.id);
    if (option) void run(option.format);
  };

  return (
    <div ref={wrapRef} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <DropDownButtonComponent
        cssClass="secondary-button"
        items={items}
        select={onSelect}
        disabled={disabled || !documentId || busy !== null}
        aria-busy={busy !== null}
      >
        {busy ? `Exporting ${OPTIONS.find((o) => o.format === busy)?.label}…` : 'Export Data'}
      </DropDownButtonComponent>
      {error ? <span role="alert" className="muted">{error}</span> : null}
    </div>
  );
}
