import { SfInput } from '@/shared/syncfusion/SfInput';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useEffect, useRef, useState } from 'react';
import { useDialogFocus } from '../components/useDialogFocus';
import type { EnvironmentVariableDto } from './environmentVariablesApi';
import { useCreateEnvironmentVariable, useUpdateEnvironmentVariable } from './useEnvironmentVariables';

interface EnvironmentVariableDialogProps {
  open: boolean;
  variable: EnvironmentVariableDto | null;
  existingNames: string[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const NAME_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export function EnvironmentVariableDialog({
  open,
  variable,
  existingNames,
  onClose,
  onSuccess,
}: EnvironmentVariableDialogProps) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  useDialogFocus(formRef, open, onClose);

  const createMutation = useCreateEnvironmentVariable();
  const updateMutation = useUpdateEnvironmentVariable();

  const isEditing = Boolean(variable);

  useEffect(() => {
    if (open) {
      if (variable) {
        setName(variable.name);
        setValue('');
        setDescription(variable.description || '');
      } else {
        setName('');
        setValue('');
        setDescription('');
      }
      setError(null);
    }
  }, [open, variable]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a name.');
      return;
    }

    if (!NAME_PATTERN.test(trimmedName)) {
      setError('Name must start with an uppercase letter and contain only uppercase letters, numbers, and underscores (e.g. ERP_TOKEN).');
      return;
    }

    if (!isEditing) {
      if (existingNames.some((n) => n.toUpperCase() === trimmedName.toUpperCase())) {
        setError('Names must be unique.');
        return;
      }
      if (!value) {
        setError('The value cannot be empty.');
        return;
      }
    } else {
      if (existingNames.some((n) => n.toUpperCase() === trimmedName.toUpperCase() && n.toUpperCase() !== variable?.name.toUpperCase())) {
        setError('Names must be unique.');
        return;
      }
    }

    try {
      if (isEditing && variable) {
        await updateMutation.mutateAsync({
          id: variable.id,
          request: {
            value: value || undefined,
            description,
          },
        });
        onSuccess(`Variable ${trimmedName} updated.`);
      } else {
        await createMutation.mutateAsync({
          name: trimmedName,
          value,
          description,
        });
        onSuccess(`Variable ${trimmedName} created.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save variable.');
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="ov" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <form ref={formRef} className="dlg" role="dialog" aria-modal="true" aria-labelledby="var-dialog-title" onSubmit={handleSubmit}>
        <h2 id="var-dialog-title">{isEditing ? 'Edit Variable' : 'Create Variable'}</h2>
        {error ? <p className="schema-editor__banner schema-editor__banner--error env-dialog-error" role="alert">{error}</p> : null}
        <div className="f">
          <label htmlFor="vn">Name</label>
          <SfInput id="vn" type="text" className="mono" value={name} disabled={isEditing} onChange={(e) => setName(e.target.value)} placeholder="e.g. ERP_API_TOKEN" />
          <span className="note">Used in connectors as <span className="mono">env:{name.trim() || 'VAR_NAME'}</span>.</span>
        </div>
        <div className="f">
          <label htmlFor="vv">Value (Secret)</label>
          <SfInput id="vv" type="password" className="mono" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder={isEditing ? 'Enter the value again (leave blank to keep current value)' : 'Paste secret key or token'} />
          <span className="note">Stored write-only with AES-256-GCM encryption. Never returned in read requests.</span>
        </div>
        <div className="f">
          <label htmlFor="vd">Description</label>
          <SfInput id="vd" type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Production ERP Bearer Authentication Token" />
        </div>
        <div className="row">
          <ButtonComponent type="button" cssClass="btn" onClick={onClose} disabled={isSaving}>Cancel</ButtonComponent>
          <ButtonComponent type="submit" cssClass="btn pri" disabled={isSaving}>{isSaving ? 'Saving…' : 'Save'}</ButtonComponent>
        </div>
      </form>
    </div>
  );
}
