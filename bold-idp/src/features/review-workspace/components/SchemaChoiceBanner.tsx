// 0001 (R5 F2): tells the reviewer why the document's schema needs a person and offers the schemas that fit almost equally well.
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { ReviewSchemaChoice } from '../types/review';

const REASONS: Record<ReviewSchemaChoice['reason'], string> = {
  PersonPicks: 'Two or more schemas fit this document almost equally well. Pick the schema before you approve.',
  CloseToBuiltIn: 'A built-in schema fits almost equally well. Your own schema was used. Check that it is the right one.',
  BelowThreshold: 'The schema was chosen with a low score. Check that it is the right one.',
  PickedByPerson: '',
};

export function SchemaChoiceBanner({ choice, canPick, picking, error, onPick }: {
  choice: ReviewSchemaChoice;
  canPick: boolean;
  picking: boolean;
  error: string | null;
  onPick: (schemaName: string) => void;
}) {
  if (choice.reason === 'PickedByPerson') return null;
  // Without a needed pick, the schema in use is only information: there is nothing to confirm.
  const offered = (candidateIsCurrent: boolean) => choice.mustPick || !candidateIsCurrent;
  return (
    <section aria-label="Schema choice" className="review-assignment-banner review-assignment-banner--readonly review-schema-choice">
      <div className="review-assignment-banner__text">
        <b>{choice.mustPick ? 'Pick the schema.' : 'Check the schema.'}</b> {REASONS[choice.reason]}
        {choice.candidates.length > 0 ? (
          <ul className="review-schema-choice__list">
            {choice.candidates.map((c) => (
              <li key={c.schemaName}>
                <span><b>{c.schemaName}</b> ({c.builtIn ? 'built-in' : 'your schema'}{c.current ? ', in use now' : ''}): score {Math.round(c.score)}%</span>
                {offered(c.current) ? (
                  <ButtonComponent type="button" cssClass="secondary-button" disabled={!canPick || picking} onClick={() => onPick(c.schemaName)}>{`Use ${c.schemaName}`}</ButtonComponent>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {choice.candidates.some((c) => !c.current) ? <p>Picking another schema matches the saved text again and opens a new review.</p> : null}
        {error ? <p role="alert" className="review-dialog__error">{error}</p> : null}
      </div>
    </section>
  );
}
