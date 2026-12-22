import { Children, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';

type OptionItem = { value: string; text: string; disabled: boolean };

/** Flattens option children such as `env:{v.name}{v.description ? ...}` into the text a person sees. */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function collect(children: ReactNode, into: OptionItem[]) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>;
    if (element.type === 'option') {
      const text = textOf(element.props.children);
      into.push({ value: element.props.value === undefined ? text : String(element.props.value), text, disabled: Boolean(element.props.disabled) });
    } else {
      collect(element.props.children, into); // fragments and conditional groups
    }
  });
}

type Props = {
  id?: string;
  value?: string | number;
  className?: string;
  disabled?: boolean;
  style?: CSSProperties;
  onChange?: (event: { target: { value: string } }) => void;
  children?: ReactNode;
  'aria-label'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
  'aria-describedby'?: string;
};

/**
 * A Syncfusion DropDownList that is written like a native <select>: same <option> children (value, text, disabled) and the
 * same onChange(e => e.target.value) handler, so pages keep their option lists and logic unchanged.
 */
export function SfSelect({ id, value, className, disabled, style, onChange, children, ...aria }: Props) {
  const items: OptionItem[] = [];
  collect(children, items);
  const htmlAttributes: Record<string, string> = {};
  if (aria['aria-label']) htmlAttributes['aria-label'] = aria['aria-label'];
  if (aria['aria-describedby']) htmlAttributes['aria-describedby'] = aria['aria-describedby'];
  if (aria['aria-invalid'] !== undefined) htmlAttributes['aria-invalid'] = String(aria['aria-invalid']);
  const current = value === undefined || value === null ? undefined : String(value);
  // The host span belongs to React, so removing the field never touches nodes Syncfusion moved.
  return (
    <span className="sf-host" style={{ display: 'contents' }}>
    <DropDownListComponent
      id={id}
      cssClass={className}
      width={style?.width as string | number | undefined}
      enabled={!disabled}
      dataSource={items}
      fields={{ text: 'text', value: 'value', disabled: 'disabled' }}
      value={current}
      htmlAttributes={htmlAttributes}
      change={(args: { value?: unknown }) => {
        const next = args.value == null ? '' : String(args.value);
        if (next !== current) onChange?.({ target: { value: next } });
      }}
    />
    </span>
  );
}
