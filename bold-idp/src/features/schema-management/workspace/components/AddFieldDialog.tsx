import { SfInput, SfCheckBox } from '@/shared/syncfusion/SfInput';
import { SfSelect } from '@/shared/syncfusion/SfSelect';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { THRESHOLD_DEFAULT_LABEL } from '@/shared/metadata';
import { generateDisplayName, inferFieldType } from '../fieldDefaults';
import { KeywordsInput } from './KeywordsInput';
import {
  FIELD_TYPE_LABELS,
  SIMPLE_TYPES,
  defaultChildrenFor,
  fieldTypeOptions,
  isContainerType,
  parseConfidenceThreshold,
  type ChildFormRow,
  type FieldContext,
  type FieldFormState,
} from '../schemaFieldModel';

/** Name, display name, type, confidence, aliases, required, sensitive, remove. */
const CHILD_COLUMNS = 'minmax(110px, 1.2fr) minmax(130px, 1.4fr) minmax(90px, 0.9fr) 84px minmax(200px, 1.8fr) 90px 90px 80px';

/**
 * The "Add Field" dialog (FR-7D.1, ABBYY Vantage field model). State and handlers stay in the editor; this only renders the form.
 * `context` says where the new field goes: the top level, a group, or a table (where it becomes a column).
 * <p>
 * Aliases and a confidence threshold belong to fields that hold a value, so a table or group has neither here; each of its columns has its own.
 * A problem with the form (`error`) is shown inside the dialog, at its top, not on the page behind it.
 */
export function AddFieldDialog({ newField, setNewField, typeOverridden, setTypeOverridden, onAdd, onCancel, context = 'top', parentName = '', error = null }: {
  newField: FieldFormState;
  setNewField: Dispatch<SetStateAction<FieldFormState>>;
  typeOverridden: boolean;
  setTypeOverridden: (value: boolean) => void;
  onAdd: () => void;
  onCancel: () => void;
  context?: FieldContext;
  parentName?: string;
  error?: string | null;
}) {
  const errorRef = useRef<HTMLDivElement | null>(null);
  // A new problem is scrolled into view, so it is seen even when the dialog was scrolled down to its Add button.
  useEffect(() => { if (error) errorRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [error]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const childCount = newField.children.length;
  const previousCount = useRef(childCount);
  // A column just added is scrolled into view at the bottom of the list.
  useEffect(() => {
    if (childCount > previousCount.current && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    previousCount.current = childCount;
  }, [childCount]);
  const title = context === 'column' ? `Add column to ${parentName}` : context === 'group' ? `Add field to ${parentName}` : 'Add Field';
  const isTable = newField.type === 'table';
  const container = isContainerType(newField.type);
  const childNoun = isTable ? 'column' : 'field';

  // A new type brings its starting columns, until the person edits the list themselves.
  function withType(current: FieldFormState, type: string): FieldFormState {
    const next = { ...current, type };
    if (!isContainerType(type)) return { ...next, children: [], childrenEdited: false };
    // A table or group has no aliases, threshold or Sensitive flag of its own.
    next.keywords = [];
    next.sensitive = false;
    next.confidenceThreshold = undefined;
    if (!current.childrenEdited || current.children.length === 0) next.children = defaultChildrenFor(type, current.name);
    return next;
  }

  function onNameChange(name: string) {
    setNewField((current) => {
      const renamed = { ...current, name };
      if (typeOverridden) return renamed;
      const inferred = inferFieldType(name);
      // A column is always a simple field, so a name such as "Items" does not turn a column into a table.
      const type = context === 'column' && isContainerType(inferred) ? 'string' : inferred;
      return withType(renamed, type);
    });
  }

  function updateChild(index: number, patch: Partial<ChildFormRow>) {
    setNewField((current) => ({ ...current, childrenEdited: true, children: current.children.map((row, i) => (i === index ? { ...row, ...patch } : row)) }));
  }

  function removeChild(index: number) {
    setNewField((current) => ({ ...current, childrenEdited: true, children: current.children.filter((_, i) => i !== index) }));
  }

  function addChild() {
    setNewField((current) => ({ ...current, childrenEdited: true, children: [...current.children, { name: `${isTable ? 'Column' : 'Field'}${current.children.length + 1}`, type: 'string', required: false }] }));
  }

  return (
    <section role="dialog" aria-modal="true" aria-label={`${title} dialog`} className="schema-editor__confirm schema-editor__add-field" style={{ maxWidth: container ? 1100 : 680, width: '100%' }}>
      <h2>{title}</h2>
      {error && <div ref={errorRef} role="alert" className="schema-editor__banner schema-editor__banner--error" style={{ margin: 0 }}>{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>{context === 'column' ? 'Column Name *' : 'Field Name *'}</span>
          <SfInput aria-label="Field Name" value={newField.name} onChange={(event) => onNameChange(event.target.value)} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>Display Name</span>
          <SfInput
            aria-label="Display Name"
            value={newField.displayName}
            placeholder={generateDisplayName(newField.name)}
            maxLength={100}
            onChange={(event) => setNewField((current) => ({ ...current, displayName: event.target.value }))}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>Field Type *</span>
          <SfSelect
            aria-label="Field Type"
            value={newField.type}
            onChange={(event) => { setTypeOverridden(true); setNewField((current) => withType(current, event.target.value)); }}
          >
            {fieldTypeOptions(context).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </SfSelect>
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
          <SfCheckBox label="Required"
              aria-label="Required"
              checked={newField.required}
              onChange={(event) => setNewField((current) => ({ ...current, required: event.target.checked }))} />
          {!container && (
            <span title="Personal or bank data. Masked before text is sent to AI when masking is on." style={{ display: 'inline-flex' }}><SfCheckBox label="Sensitive"
                aria-label="Sensitive"
                checked={newField.sensitive}
                onChange={(event) => setNewField((current) => ({ ...current, sensitive: event.target.checked }))} /></span>
          )}
        </div>
        {!container && (
          <>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span>Confidence %</span>
              <SfInput
                type="number"
                aria-label="Confidence threshold"
                min={50}
                max={100}
                step={1}
                placeholder={THRESHOLD_DEFAULT_LABEL}
                title="Empty: the review default confidence threshold is used."
                value={newField.confidenceThreshold ?? ''}
                onChange={(event) => {
                  const value = parseConfidenceThreshold(event.target.value);
                  if (value !== null) setNewField((current) => ({ ...current, confidenceThreshold: value }));
                }}
              />
            </label>
            <div style={{ gridColumn: '1 / span 2' }}>
              <span>Field Aliases</span>
              <KeywordsInput label="new field" keywords={newField.keywords} onChange={(keywords) => setNewField((current) => ({ ...current, keywords }))} />
            </div>
          </>
        )}
      </div>

      {container && (
        <fieldset aria-label={isTable ? 'Table columns' : 'Group fields'} style={{ marginTop: 16, border: '1px solid #e5e7eb', borderRadius: 6, padding: 12 }}>
          <legend>{isTable ? 'Columns' : 'Fields'}</legend>
          {newField.children.length === 0 && <p className="note">Add at least one {childNoun}.</p>}
          {newField.children.length > 0 && (
            // Many columns scroll inside this list, so the dialog stays within the window and its Add button stays in reach.
            <div ref={listRef} className="schema-editor__child-list" data-testid="add-field-children" style={{ maxHeight: 'min(45vh, 420px)', overflowY: 'auto', overflowX: 'auto', paddingRight: 4 }}>
              <div aria-hidden="true" className="note" style={{ display: 'grid', gridTemplateColumns: CHILD_COLUMNS, gap: 8, fontSize: 12, marginBottom: 4, position: 'sticky', top: 0, background: '#fff', zIndex: 1, minWidth: 960 }}>
                <span>Name</span><span>Display Name</span><span>Type</span><span>Confidence %</span><span>Aliases</span><span>Required</span><span>Sensitive</span><span />
              </div>
              {newField.children.map((row, index) => {
                const noun = isTable ? 'Column' : 'Field';
                return (
                  <div key={index} style={{ display: 'grid', gridTemplateColumns: CHILD_COLUMNS, gap: 8, alignItems: 'start', marginBottom: 6, minWidth: 960 }}>
                    <SfInput aria-label={`${noun} ${index + 1} name`} value={row.name} onChange={(event) => updateChild(index, { name: event.target.value })} />
                    <SfInput
                      aria-label={`${noun} ${index + 1} display name`}
                      value={row.displayName ?? ''}
                      placeholder={generateDisplayName(row.name)}
                      maxLength={100}
                      onChange={(event) => updateChild(index, { displayName: event.target.value })}
                    />
                    <SfSelect aria-label={`${noun} ${index + 1} type`} value={row.type} onChange={(event) => updateChild(index, { type: event.target.value })}>
                      {SIMPLE_TYPES.map((type) => <option key={type} value={type}>{FIELD_TYPE_LABELS[type]}</option>)}
                    </SfSelect>
                    <SfInput
                      type="number"
                      aria-label={`${noun} ${index + 1} confidence threshold`}
                      min={50}
                      max={100}
                      step={1}
                      placeholder={THRESHOLD_DEFAULT_LABEL}
                      title="Empty: the review default confidence threshold is used."
                      style={{ width: '100%' }}
                      value={row.confidenceThreshold ?? ''}
                      onChange={(event) => {
                        const value = parseConfidenceThreshold(event.target.value);
                        if (value !== null) updateChild(index, { confidenceThreshold: value });
                      }}
                    />
                    <KeywordsInput label={`${noun.toLowerCase()} ${index + 1}`} keywords={row.keywords ?? []} onChange={(keywords) => updateChild(index, { keywords })} />
                    <SfCheckBox label="Required" aria-label={`${noun} ${index + 1} required`} checked={row.required} onChange={(event) => updateChild(index, { required: event.target.checked })} />
                    <span title="Personal or bank data. Masked before text is sent to AI when masking is on." style={{ display: 'inline-flex' }}>
                      <SfCheckBox label="Sensitive" aria-label={`${noun} ${index + 1} sensitive`} checked={row.sensitive === true} onChange={(event) => updateChild(index, { sensitive: event.target.checked })} />
                    </span>
                    <ButtonComponent type="button" cssClass="e-flat" onClick={() => removeChild(index)} aria-label={`Remove ${isTable ? 'column' : 'field'} ${index + 1}`}>Remove</ButtonComponent>
                  </div>
                );
              })}
            </div>
          )}
          <ButtonComponent type="button" cssClass="e-outline" onClick={addChild}>{isTable ? 'Add column' : 'Add field'}</ButtonComponent>
          {!isTable && <p className="note" style={{ fontSize: 12 }}>Tables and groups can be added inside this group after it is created.</p>}
        </fieldset>
      )}

      <div className="schema-editor__confirm-actions" style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <ButtonComponent type="button" onClick={onCancel}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="e-primary" onClick={onAdd}>Add</ButtonComponent>
      </div>
    </section>
  );
}
