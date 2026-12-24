import { useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { DateRangePickerComponent, type RangeEventArgs } from '@syncfusion/ej2-react-calendars';
import { HISTORY_CATEGORIES, HISTORY_CATEGORY_LABEL, type HistoryFilterState } from '../types/HistoryModels';

const fields = { value: 'v', text: 't' };

/** How many of the four filters behind the Filters button are set (the date range counts once). Search is always visible, so it is not counted. */
export function countActiveHistoryFilters(value: HistoryFilterState): number {
  return [value.category, value.performedBy, value.eventType, value.from || value.to].filter(Boolean).length;
}

/**
 * Search is always visible next to a Filters button. Category, User, Event Type and Date Range sit behind that button, so
 * the filter block stays one short row until it is needed. The fields stay mounted while hidden, so the date range keeps
 * the range that was picked. All but Search are sent to the server.
 */
export function HistoryFilters({ value, users, eventTypes, onChange }: {
  value: HistoryFilterState;
  users: string[];
  eventTypes: string[];
  onChange: (next: HistoryFilterState) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = countActiveHistoryFilters(value);

  return (
    <div className="history-panel__filters" role="search" aria-label="Filter history">
      <div className="history-panel__filter-bar">
        <TextBoxComponent
          cssClass="history-dropdown"
          placeholder="Search..."
          value={value.search}
          showClearButton
          htmlAttributes={{ 'aria-label': 'Search History' }}
          input={(e: { value?: string }) => onChange({ ...value, search: e.value ?? '' })}
        />
        <ButtonComponent
          type="button"
          cssClass="e-outline history-panel__filters-toggle"
          aria-expanded={open}
          aria-controls="history-filter-fields"
          onClick={() => setOpen((current) => !current)}
        >
          {active > 0 ? `Filters (${active})` : 'Filters'}
        </ButtonComponent>
      </div>
      <div id="history-filter-fields" className="history-panel__filter-fields" hidden={!open}>
        <DropDownListComponent
          cssClass="history-dropdown"
          dataSource={[{ v: '', t: 'All categories' }, ...HISTORY_CATEGORIES.map((c) => ({ v: c, t: HISTORY_CATEGORY_LABEL[c] }))]}
          fields={fields}
          value={value.category}
          popupHeight="240px"
          htmlAttributes={{ 'aria-label': 'Filter Category' }}
          change={(e: { value: string | null }) => onChange({ ...value, category: (e.value ?? '') as HistoryFilterState['category'] })}
        />
        <DropDownListComponent
          cssClass="history-dropdown"
          dataSource={[{ v: '', t: 'All users' }, ...users.map((u) => ({ v: u, t: u }))]}
          fields={fields}
          value={value.performedBy}
          popupHeight="240px"
          htmlAttributes={{ 'aria-label': 'Filter User' }}
          change={(e: { value: string | null }) => onChange({ ...value, performedBy: e.value ?? '' })}
        />
        <DropDownListComponent
          cssClass="history-dropdown"
          dataSource={[{ v: '', t: 'All events' }, ...eventTypes.map((u) => ({ v: u, t: u }))]}
          fields={fields}
          value={value.eventType}
          popupHeight="240px"
          htmlAttributes={{ 'aria-label': 'Filter Event Type' }}
          change={(e: { value: string | null }) => onChange({ ...value, eventType: e.value ?? '' })}
        />
        <DateRangePickerComponent
          cssClass="history-dropdown"
          placeholder="Date range"
          showClearButton
          htmlAttributes={{ 'aria-label': 'Filter Date Range' }}
          change={(e: RangeEventArgs) => onChange({
            ...value,
            from: e.startDate ? e.startDate.toISOString() : '',
            to: e.endDate ? new Date(e.endDate.getTime() + 86_399_999).toISOString() : '',
          })}
        />
      </div>
    </div>
  );
}
