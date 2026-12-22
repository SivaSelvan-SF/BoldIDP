import type { ChangeEvent } from 'react';

/**
 * Test stand-in for Syncfusion's DropDownListComponent. The real one cannot open its popup in jsdom, so tests swap it for a
 * native <select> with the same accessible name, value and `change({ value })` callback, and pick values with
 * fireEvent.change or userEvent.selectOptions. Use it with:
 *
 *   vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);
 */
type Props = {
  id?: string;
  dataSource?: unknown[];
  fields?: { text?: string; value?: string; disabled?: string };
  value?: unknown;
  enabled?: boolean;
  placeholder?: string;
  htmlAttributes?: Record<string, string>;
  change?: (args: { value?: unknown }) => void;
};

export function DropDownListStandIn({ id, dataSource = [], fields, value, enabled = true, placeholder, htmlAttributes, change }: Props) {
  const textKey = fields?.text ?? 'text';
  const valueKey = fields?.value ?? 'value';
  const disabledKey = fields?.disabled;
  const options = dataSource.map((item) => (typeof item === 'object' && item !== null
    ? { text: String((item as Record<string, unknown>)[textKey] ?? ''), value: (item as Record<string, unknown>)[valueKey], disabled: disabledKey ? Boolean((item as Record<string, unknown>)[disabledKey]) : false }
    : { text: String(item), value: item, disabled: false }));
  const onChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const picked = options.find((o) => String(o.value) === event.target.value);
    change?.({ value: picked ? picked.value : event.target.value });
  };
  return (
    <select id={id} aria-label={htmlAttributes?.['aria-label'] ?? placeholder} disabled={!enabled} value={value == null ? '' : String(value)} onChange={onChange}>
      {placeholder ? <option value="">{placeholder}</option> : null}
      {options.map((o) => <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>{o.text}</option>)}
    </select>
  );
}

export const dropDownsModule = { DropDownListComponent: DropDownListStandIn };
