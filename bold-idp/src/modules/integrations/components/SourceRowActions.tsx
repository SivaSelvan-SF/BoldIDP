import { useEffect, useRef, type ReactNode } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';
import '@/modules/integrations/overview/integrationsOverview.css';

export type RowMenuAction = {
  /** Unique within the row, for example 'edit'. */
  key: string;
  text: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Shown in red, for Delete. */
  danger?: boolean;
};

export type RowMainAction = {
  text: string;
  /** Accessible name, for example "Sync Supplier invoices". */
  ariaLabel?: string;
  onClick: () => void;
  disabled?: boolean;
  /** Blue button for the action that fixes a problem or starts a source. */
  primary?: boolean;
};

const safeId = (value: string) => value.replace(/[^A-Za-z0-9_-]/g, '_');

/**
 * Row actions of the source tables: one visible main action (or a custom node such as a link) and a Syncfusion "⋯" menu
 * with the other actions. The actions and their rules are the page's own; this only decides where they are shown.
 */
export function SourceRowActions({ rowId, name, main, mainNode, menu }: {
  rowId: string;
  name: string;
  main?: RowMainAction | null;
  mainNode?: ReactNode;
  menu: RowMenuAction[];
}) {
  const prefix = `row-${safeId(rowId)}-`;
  const menuLabel = `More actions for ${name}`;
  const menuRef = useRef<DropDownButtonComponent | null>(null);
  // Syncfusion writes its own aria-label ("dropdownbutton") on the button, so give it a real name after every render.
  const labelMenu = () => menuRef.current?.element?.setAttribute('aria-label', menuLabel);
  useEffect(labelMenu);
  const items = menu.map((a) => ({ id: `${prefix}${a.key}`, text: a.text, disabled: a.disabled, iconCss: a.danger ? 'int-row-menu__danger' : undefined }));

  function onSelect(args: MenuEventArgs) {
    const id = args.item?.id ?? '';
    const action = menu.find((a) => `${prefix}${a.key}` === id);
    if (action && !action.disabled) action.onSelect();
  }

  return (
    <div className="int-row-actions">
      {mainNode ?? (main ? (
        <ButtonComponent
          type="button"
          cssClass={`e-small${main.primary ? ' e-primary' : ''}`}
          aria-label={main.ariaLabel}
          disabled={main.disabled}
          onClick={main.onClick}
        >
          {main.text}
        </ButtonComponent>
      ) : null)}
      {menu.length > 0 ? (
        <DropDownButtonComponent
          ref={menuRef}
          created={labelMenu}
          cssClass="e-small e-caret-hide int-row-menu"
          iconCss="e-icons e-more-horizontal-1"
          items={items}
          title={menuLabel}
          select={onSelect}
        />
      ) : null}
    </div>
  );
}
