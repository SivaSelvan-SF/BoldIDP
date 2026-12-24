import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inject, PdfViewerComponent, Magnification, Navigation, Toolbar, Annotation } from '@syncfusion/ej2-react-pdfviewer';
import { WorkspaceViewerLoadFailed } from './WorkspaceErrorStates';
import type { ReviewWorkspaceDocumentContentDto } from '../models';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';
import { buildHighlightDescriptor } from '../services/HighlightService';
import { loadDocument } from '../services/DocumentViewerService';
import { focusViewer, navigateToPage } from '../services/DocumentNavigationService';
import { revealPageBox } from '../services/pageBoxReveal';
import { SELECTED_FIELD_COLOR, getFieldAnnotationColor, getPageSize, toAnnotationBounds, type AnnotatableField, type CoordinateUnit } from '../services/AnnotationMappingService';
import { HighlightOverlayLayer } from './HighlightOverlayLayer';
import { useViewerSynchronization } from '../services/ViewerSynchronizationService';
import { PDF_VIEWER_RESOURCE_URL } from '@/shared/syncfusion/pdfViewerResourceUrl';


type DocumentViewerPanelProps = {
  documentId: string;
  documentName: string;
  selectedField: SelectedFieldState | null;
  documentContent?: ReviewWorkspaceDocumentContentDto;
  isDocumentContentLoading: boolean;
  documentContentError: Error | null;
  /**
   * S-004R (Lock A1): canonical review document source (`viewer.documentUrl`).
   * When present, the panel loads PDF bytes from this URL (D06) and skips the
   * legacy `/content` availability flow. Absent → legacy behavior, unchanged.
   */
  documentUrl?: string;
  /**
   * When provided, each field with a location becomes a selectable annotation on the PDF. Only the selected field's box is visible; the
   * others are invisible, so clicking a spot on the page still selects its field without boxes covering the document.
   */
  fields?: AnnotatableField[];
  coordinateUnit?: CoordinateUnit;
  onFieldSelect?: (fieldId: string) => void;
};

type OutlineAnnotation = { annotationId?: string; customData?: { selectedOutline?: string }; annotationSettings?: { isLock?: boolean }; opacity?: number };

/**
 * Removes every selected-field box from the viewer (normally one; a sweep also catches any left behind). The boxes are drawn locked so they
 * cannot be dragged, and the viewer refuses to delete a locked annotation, so each is unlocked first. If the viewer still keeps one, it is
 * made invisible, so an old box never stays on the page.
 */
function removeSelectedOutlines(viewer: any, knownId: string | null) {
  const collection: OutlineAnnotation[] = viewer?.annotationCollection ?? [];
  const outlines = collection.filter((a) => a?.customData?.selectedOutline || (knownId && a?.annotationId === knownId));
  outlines.forEach((annotation) => {
    try {
      if (annotation.annotationSettings) {
        annotation.annotationSettings.isLock = false;
        if (typeof viewer.annotation?.editAnnotation === 'function') viewer.annotation.editAnnotation(annotation);
      }
      if (annotation.annotationId && typeof viewer.annotation?.deleteAnnotationById === 'function') {
        viewer.annotation.deleteAnnotationById(annotation.annotationId);
      }
    } catch {
      // Fall through to hiding it.
    }
    const stillThere = (viewer?.annotationCollection ?? []).some((a: OutlineAnnotation) => a?.annotationId === annotation.annotationId);
    if (stillThere) {
      try {
        annotation.opacity = 0;
        if (typeof viewer.annotation?.editAnnotation === 'function') viewer.annotation.editAnnotation(annotation);
      } catch {
        // Nothing more can be done without blocking the viewer.
      }
    }
  });
}

export function DocumentViewerPanel({
  documentId,
  documentName,
  selectedField,
  documentContent,
  isDocumentContentLoading,
  documentContentError,
  documentUrl,
  fields,
  coordinateUnit = 'points',
  onFieldSelect,
}: DocumentViewerPanelProps) {
  const viewerRef = useRef<any>(null);
  const loadedDocumentIdRef = useRef<string | null>(null);
  const [viewerResourceLoaded, setViewerResourceLoaded] = useState(false);
  const [documentLoadError, setDocumentLoadError] = useState<string | null>(null);
  const annotationIdByFieldIdRef = useRef<Map<string, string>>(new Map());
  // The page sizes from the last document load (needed to place boxes) and the visible box of the selected field.
  const pageDataRef = useRef<unknown>(null);
  const selectedOutlineIdRef = useRef<string | null>(null);
  const useAnnotations = Boolean(fields);
  const highlight = useMemo(() => buildHighlightDescriptor(selectedField), [selectedField]);

  // With annotations, the viewer reveals the selected field itself (revealSelectedField), moving the page only when the field's
  // box is out of view. The page-level sync always jumps to the top of the page, so it is used only for the overlay mode.
  useViewerSynchronization(viewerRef, useAnnotations ? null : selectedField);

  useEffect(() => {
    loadedDocumentIdRef.current = null;
    annotationIdByFieldIdRef.current = new Map();
    pageDataRef.current = null;
    selectedOutlineIdRef.current = null;
    setViewerResourceLoaded(false);
    setDocumentLoadError(null);
  }, [documentId]);

  // Bring the selected field's box into view. Nothing moves when it is already visible; otherwise the viewer scrolls just enough
  // to show it, and goes to its page only when that page has not been rendered yet ('navigated', the caller then retries).
  // The outline drawn by showSelectedOutline marks the selection, so the viewer's own annotation selection (which scrolls to
  // the annotation and adds its own selector border) is not used.
  const revealSelectedField = useCallback((fieldId: string, pageNumber?: number) => {
    const viewer = viewerRef.current;
    if (!viewer) return 'unavailable' as const;
    const loc = fields?.find((f) => f.fieldId === fieldId)?.locationMetadata;
    const pageSize = loc ? getPageSize(pageDataRef.current, loc.pageNumber) : null;
    const bounds = loc ? toAnnotationBounds(loc, coordinateUnit, pageSize) : null;
    if (!loc || !bounds || !pageSize) return pageNumber && navigateToPage(viewer, pageNumber) ? 'navigated' as const : 'unavailable' as const;
    return revealPageBox(viewer, loc.pageNumber, bounds, pageSize.width);
  }, [fields, coordinateUnit]);

  // The selected field's box: thicker, drawn over its normal outline, in its review colour. Replaces the previous selected box.
  const showSelectedOutline = useCallback((fieldId: string | null | undefined) => {
    const viewer = viewerRef.current;
    if (!viewer?.annotation || !fields) return;
    removeSelectedOutlines(viewer, selectedOutlineIdRef.current);
    selectedOutlineIdRef.current = null;

    const field = fieldId ? fields.find((f) => f.fieldId === fieldId) : undefined;
    const loc = field?.locationMetadata;
    if (!field || !loc || typeof viewer.annotation.addAnnotation !== 'function') return;
    const bounds = toAnnotationBounds(loc, coordinateUnit, getPageSize(pageDataRef.current, loc.pageNumber));
    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
    try {
      viewer.annotation.addAnnotation('Rectangle', {
        offset: { x: bounds.left, y: bounds.top },
        pageNumber: loc.pageNumber,
        width: bounds.width,
        height: bounds.height,
        strokeColor: SELECTED_FIELD_COLOR,
        thickness: 2,
        opacity: 1,
        isLock: true,
        allowedInteractions: [],
        subject: `${field.fieldName} (selected)`,
        customData: { selectedOutline: field.fieldId },
      });
      const added = viewer.annotationCollection?.[viewer.annotationCollection.length - 1];
      selectedOutlineIdRef.current = added?.annotationId ?? null;
    } catch {
      // Drawing the box must never block document viewing.
    }
  }, [fields, coordinateUnit]);

  const handleDocumentLoad = useCallback((args: { pageData?: unknown }) => {
    const viewer = viewerRef.current;
    if (!viewer || !fields) return;
    pageDataRef.current = args?.pageData ?? null;
    selectedOutlineIdRef.current = null;
    const map = new Map<string, string>();
    try {
      // Every extracted field is outlined in its status colour and can be clicked to select it. The selected field also gets
      // a thicker box on top (see showSelectedOutline), which moves when another field is selected.
      fields.forEach((field) => {
        if (field.isTable) return;
        const loc = field.locationMetadata;
        if (!loc || typeof viewer.annotation?.addAnnotation !== 'function') return;
        const bounds = toAnnotationBounds(loc, coordinateUnit, getPageSize(args?.pageData, loc.pageNumber));
        if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
        viewer.annotation.addAnnotation('Rectangle', {
          offset: { x: bounds.left, y: bounds.top },
          pageNumber: loc.pageNumber,
          width: bounds.width,
          height: bounds.height,
          strokeColor: getFieldAnnotationColor(field),
          thickness: 1,
          isLock: true,
          allowedInteractions: ['Select'],
          subject: field.fieldName,
          customData: { fieldId: field.fieldId },
        });
        const added = viewer.annotationCollection?.[viewer.annotationCollection.length - 1];
        if (added?.annotationId) map.set(field.fieldId, added.annotationId);
      });
    } catch {
      // Annotation mapping must never block document viewing.
    }
    annotationIdByFieldIdRef.current = map;
    loadedDocumentIdRef.current = documentId;
    if (selectedField) {
      showSelectedOutline(selectedField.fieldId);
      revealSelectedField(selectedField.fieldId, selectedField.pageNumber);
    }
  }, [documentId, fields, coordinateUnit, selectedField, revealSelectedField, showSelectedOutline]);

  const handleAnnotationSelect = useCallback((args: { annotation?: { customData?: { fieldId?: string } }; annotationId?: string }) => {
    let fieldId = args.annotation?.customData?.fieldId;
    if (!fieldId && args.annotationId) {
      fieldId = [...annotationIdByFieldIdRef.current.entries()].find(([, id]) => id === args.annotationId)?.[0];
    }
    if (fieldId && fieldId !== selectedField?.fieldId) onFieldSelect?.(fieldId);
  }, [onFieldSelect, selectedField?.fieldId]);

  // Extraction -> Viewer: outline the field in red and reveal it. When its page had to be rendered first, reveal it once more
  // after the page settles, so the box itself (not just the top of its page) ends up in view.
  useEffect(() => {
    if (!useAnnotations || !selectedField || !viewerResourceLoaded || loadedDocumentIdRef.current !== documentId) return undefined;
    const { fieldId, pageNumber } = selectedField;
    showSelectedOutline(fieldId);
    if (revealSelectedField(fieldId, pageNumber) !== 'navigated') return undefined;
    const timer = window.setTimeout(() => revealSelectedField(fieldId, pageNumber), 250);
    return () => window.clearTimeout(timer);
  }, [useAnnotations, selectedField, revealSelectedField, showSelectedOutline, viewerResourceLoaded, documentId]);

  useEffect(() => {
    if (!viewerResourceLoaded) {
      return;
    }

    // S-004R (Lock A1/D06): in review mode, viewer.documentUrl is canonical;
    // the legacy /content availability gate does not apply.
    if (documentUrl) {
      if (loadedDocumentIdRef.current === documentId) {
        return;
      }
    } else if (!documentContent || documentContentError || isDocumentContentLoading || !documentContent.documentAvailable) {
      return;
    }

    if (loadedDocumentIdRef.current === documentId) {
      return;
    }

    let cancelled = false;

    async function loadPdf() {
      try {
        const blob = await loadDocument(documentId, documentUrl);
        const bytes = new Uint8Array(await blob.arrayBuffer());

        if (cancelled) {
          return;
        }

        const viewer = viewerRef.current;
        if (!viewer || typeof viewer.load !== 'function') {
          throw new Error('The PDF viewer is not ready.');
        }

        viewer.load(bytes, '');
        if (selectedField) {
          navigateToPage(viewer, selectedField.pageNumber);
          focusViewer(viewer);
        }
        loadedDocumentIdRef.current = documentId;
        setDocumentLoadError(null);
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : 'Unable to load the document file stream.';
          setDocumentLoadError(message);
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
    };
  }, [documentId, documentContent, documentContentError, isDocumentContentLoading, selectedField, viewerResourceLoaded, documentUrl]);

  const legacyUnavailable = !documentUrl && (documentContentError || documentContent?.documentAvailable === false);

  if (legacyUnavailable || documentLoadError) {
    return <WorkspaceViewerLoadFailed />;
  }

  return (
    <div className="review-workspace__viewer-shell">
      <div className="review-workspace__viewer-main" aria-label={`${documentName} PDF viewer`}>
      {useAnnotations ? null : <HighlightOverlayLayer highlight={highlight} />}
      <PdfViewerComponent
        ref={viewerRef}
        id="review-workspace-pdf"
        style={{ width: '100%', height: '100%' }}
        enableNavigationToolbar={false}
        toolbarSettings={{ showTooltip: true, toolbarItems: ['PageNavigationTool', 'MagnificationTool'] }}
        resourceUrl={PDF_VIEWER_RESOURCE_URL}
        resourcesLoaded={() => setViewerResourceLoaded(true)}
        documentLoad={handleDocumentLoad}
        annotationSelect={handleAnnotationSelect}
      >
        <Inject services={[Toolbar, Magnification, Navigation, Annotation]} />
      </PdfViewerComponent>
      {!viewerResourceLoaded || (!documentUrl && isDocumentContentLoading) ? (
        <div className="review-workspace__viewer-loading" aria-live="polite">
          <div className="review-workspace__viewer-loading-card">
            <p className="review-workspace__viewer-loading-title">Loading document</p>
            <p className="review-workspace__viewer-loading-copy">The viewer is initializing and will load the file stream once the document metadata is ready.</p>
          </div>
        </div>
      ) : null}
      </div>
    </div>
  );
}
