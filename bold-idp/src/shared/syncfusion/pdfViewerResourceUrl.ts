/**
 * PDF viewer engine files (pdfium.js, pdfium.wasm), served by the app itself from public/assets/ej2-pdfviewer-lib (no CDN).
 * The folder is committed. After upgrading @syncfusion/ej2-pdfviewer, copy the new files over it:
 *   cp -R node_modules/@syncfusion/ej2-pdfviewer/dist/ej2-pdfviewer-lib public/assets/
 * Absolute, because the viewer's own default depends on the current page path.
 */
export const PDF_VIEWER_RESOURCE_URL = `${window.location.origin}/assets/ej2-pdfviewer-lib`;
