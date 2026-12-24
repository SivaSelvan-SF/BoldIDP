/** The export UI is always on. */
export const EXPORTS_ENABLED = true;

/** Export status is shown only for Completed documents (S-009A rule: Rejected/other never export). */
export const showsExportStatus = (documentStatus: unknown) => documentStatus === 'Completed';
