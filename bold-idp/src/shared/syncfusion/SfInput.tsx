import type { CSSProperties, KeyboardEvent } from 'react';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { CheckBoxComponent, RadioButtonComponent } from '@syncfusion/ej2-react-buttons';

type InputEvent = { target: { value: string }; currentTarget: { value: string } };
/** display: contents keeps the host out of the layout: the field sizes and aligns exactly as before. */
const HOST = { display: 'contents' } as const;

const event = (value: string): InputEvent => ({ target: { value }, currentTarget: { value } });

/** Attributes the text box puts on its <input> element as-is. */
const PASS_THROUGH = ['aria-label', 'aria-invalid', 'aria-describedby', 'autoComplete', 'maxLength', 'list', 'title', 'inputMode', 'min', 'max', 'step', 'name', 'spellCheck'] as const;
const HTML_NAME: Record<string, string> = { autoComplete: 'autocomplete', maxLength: 'maxlength', inputMode: 'inputmode', spellCheck: 'spellcheck' };

type SfInputProps = {
  id?: string;
  type?: string;
  value?: string | number;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  style?: CSSProperties;
  onChange?: (event: InputEvent) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  /** Moves focus into the field once Syncfusion has rendered it (the TextBox has no autoFocus prop). */
  autoFocus?: boolean;
  /** Keys bubble from the inner <input> to the host span, so Enter-to-add keeps working. */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
} & Partial<Record<(typeof PASS_THROUGH)[number], string | number | boolean | undefined>>;

/**
 * A Syncfusion TextBox that is written like a native <input> (text, email, password, url, number): same id, value,
 * placeholder, aria-* and onChange(e => e.target.value), so forms keep their logic unchanged. Fires onChange only when the
 * text really changes (Syncfusion also reports a change when the field loses focus).
 */
export function SfInput({ id, type, value, className, placeholder, disabled, readOnly, style, onChange, onFocus, onBlur, onKeyDown, autoFocus, ...rest }: SfInputProps) {
  const current = value == null ? '' : String(value);
  const htmlAttributes: Record<string, string> = {};
  for (const key of PASS_THROUGH) {
    const v = rest[key];
    if (v !== undefined && v !== null) htmlAttributes[HTML_NAME[key] ?? key] = String(v);
  }
  const emit = (next?: string) => { const text = next ?? ''; if (text !== current) onChange?.(event(text)); };
  // The host span belongs to React: when the field is removed, React removes the span, not the <input> Syncfusion moved.
  return (
    <span className="sf-host" style={HOST} onKeyDown={onKeyDown}>
    <TextBoxComponent
      id={id}
      type={type ?? 'text'}
      value={current}
      cssClass={className}
      placeholder={placeholder}
      enabled={!disabled}
      readonly={readOnly}
      width={style?.width as string | number | undefined}
      htmlAttributes={htmlAttributes}
      input={(args: { value?: string }) => emit(args.value)}
      change={(args: { value?: string }) => emit(args.value)}
      focus={onFocus ? () => onFocus() : undefined}
      blur={onBlur ? () => onBlur() : undefined}
      created={autoFocus ? function focusOnCreate(this: { element?: HTMLElement }) { this.element?.focus(); } : undefined}
    />
    </span>
  );
}

type CheckProps = {
  id?: string;
  checked?: boolean;
  disabled?: boolean;
  label?: string;
  name?: string;
  value?: string;
  className?: string;
  onChange?: (event: { target: { checked: boolean; value: string } }) => void;
  'aria-label'?: string;
  'aria-describedby'?: string;
};

const checkAttributes = (props: CheckProps) => {
  const attrs: Record<string, string> = {};
  if (props.id) attrs.id = props.id;
  if (props['aria-label']) attrs['aria-label'] = props['aria-label'];
  if (props['aria-describedby']) attrs['aria-describedby'] = props['aria-describedby'];
  return attrs;
};

/** Syncfusion CheckBox written like a native checkbox: checked + onChange(e => e.target.checked). */
export function SfCheckBox(props: CheckProps) {
  return (
    <span className="sf-host" style={HOST}>
    <CheckBoxComponent
      checked={Boolean(props.checked)}
      disabled={props.disabled}
      label={props.label}
      name={props.name}
      value={props.value}
      cssClass={props.className}
      htmlAttributes={checkAttributes(props)}
      change={(args: { checked?: boolean }) => props.onChange?.({ target: { checked: Boolean(args.checked), value: props.value ?? '' } })}
    />
    </span>
  );
}

/** Syncfusion RadioButton written like a native radio: name, value, checked + onChange. */
export function SfRadio(props: CheckProps) {
  return (
    <span className="sf-host" style={HOST}>
    <RadioButtonComponent
      checked={Boolean(props.checked)}
      disabled={props.disabled}
      label={props.label}
      name={props.name}
      value={props.value}
      cssClass={props.className}
      htmlAttributes={checkAttributes(props)}
      change={() => props.onChange?.({ target: { checked: true, value: props.value ?? '' } })}
    />
    </span>
  );
}
