import { Component, inject, signal, computed, effect, untracked, OnInit, OnDestroy, HostListener, viewChild, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerCadIcons } from '../cad-icons';
import { CadCheckinDialogComponent, CadCheckinResult } from '../cad-checkin-dialog/cad-checkin-dialog.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDividerModule } from '@angular/material/divider';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { CadModelService } from '../../../services/cad-model.service';
import { InventoryService } from '../../../services/inventory.service';
import { CadTabsService } from '../../../services/cad-tabs.service';
import { CadClipboardService } from '../../../services/cad-clipboard.service';
import { buildPartBundle, partFileName, sameModel, serializeBundle, type ClipboardBundle } from '../../../cad/lib/clipboard';
import { applyPasteChoices, buildItemsBundle, pasteBundle, type PasteTarget } from '../../../cad/lib/clipboardItems';
import { CadPasteConfirmDialogComponent, type PasteConfirmData, type PasteConfirmResult } from '../cad-paste-confirm-dialog/cad-paste-confirm-dialog.component';
import { CadPartTabsComponent } from '../cad-part-tabs/cad-part-tabs.component';
import { Part } from '../../../models/part.model';
import { CadModel, CadCommit, CadBranch, CadCommitDiff, CadWorkflow, CadDefaultView, CadCommitGeometry, PartWithCadSummary } from '../../../models/cad-model.model';
import { AuthService } from '../../../services/auth.service';
import { ErrorNotificationService } from '../../../services/error-notification.service';
import { CadStreamService, type CadStreamEvent } from '../../../services/cad-stream.service';
import { CadUiStateService } from '../../../services/cad-ui-state.service';
import { CadViewerComponent, type DisplayMode, type SketchPreview, type ProfileFill, type HolePreview, type CosmeticThread } from '../cad-viewer/cad-viewer.component';
import { CadFeatureTreePanelComponent, type FeatureTreeAction, type FeatureSelectEvent, type SketchSelectEvent, type ExternalTreeEvent, type TreeNode, type BodyGroupAction, folderNode } from '../cad-feature-tree-panel/cad-feature-tree-panel.component';
import { CadSketchEditorComponent, type CircleMode } from '../cad-sketch-editor/cad-sketch-editor.component';
import { CadConstraintListComponent } from '../cad-constraint-list/cad-constraint-list.component';
import { CadDimensionPropertiesComponent } from '../cad-dimension-properties/cad-dimension-properties.component';
import { CategoryBadge } from '../../common/category-badge/category-badge';
import { CadContextOrphanDialogComponent, type CadContextOrphanResult } from '../cad-context-orphan-dialog/cad-context-orphan-dialog.component';
import { SketchDeleteWarningDialogComponent, type SketchDeleteAction } from '../sketch-delete-warning-dialog/sketch-delete-warning-dialog.component';
import { projectTo3D, projectFrom3D } from '../../../cad/lib/plane';
import { disabledReason, DISABLED_REASON } from '../../../cad/lib/disabledReason';
import { sameSavedContent, type SavedContent } from '../../../cad/lib/savedContent';
import { hasMigrations, migrateReferences, migrateSketchDoc, type IdMigration } from '../../../cad/lib/idMigration';
import type { Observable } from 'rxjs';
import { finalize } from 'rxjs';
import { closestPointOnSegment, crossPartEdgeRef, crossPartVertexRef } from '../../../cad/lib/externalSnap';
import { findProjectedBySource, listProjectedCurves } from '../../../cad/lib/projectedGeometry';
import { extrudePreview, revolvePreview, sweepPreview } from '../../../cad/lib/preview';
import { propagateTangentEdges } from '../../../cad/lib/tangentPropagation';
import { CadSelectionListComponent, SelectionRow } from '../cad-selection-list/cad-selection-list.component';
import { computeMeasure, fitCircle, MeasureItem } from '../../../cad/lib/measure';
import { staleDirtyAgeMs, formatStaleAge } from '../../../cad/lib/staleness';
import { cacheCoversRollback } from '../../../cad/lib/rollbackCoverage';
import type { FeatureTree, Feature, OriginFeature, SketchDocument, SketchId, ModelGeometry, ModelTopology, SketchState, SketchConstraint, ExtrudeFeature, ExtrudeEndCondition, LineEntity, CircleEntity, PointEntity, ChamferFeature, DatumPlaneFeature, PlaneRef, VertexRef, EdgeRef3D, Plane3, ReferenceCandidate, AxisRef, AxisSnapshot } from '../../../cad/lib/types';
import {
  emptyFeatureTree, addFeature, defaultDatumVisibility,
  removeFeature, updateFeatureParam, setExtrudeKind, removeFeaturesReferencingSketch,
  featureReferencesSketch, setBodyVisibility, setBodyName, setBodyColor, setBodyTransparent, setRollbackIndex,
  addBodyGroup, renameBodyGroup, ungroupBodies, removeBodyFromGroup, addBodiesToGroup,
} from '../../../cad/lib/featureTree';
import { adoptHostPlanes } from '../../../cad/lib/hostPlanes';
import { newFeatureId } from '../../../cad/lib/ids';
import { emptyDocument, createSketch, updateSketchState, deleteSketch, setSketchVisibility, setSketchName, projectTopologyToCandidates } from '../../../cad/lib/document';
import { sizeOptions as holeSizeOptionsFor, defaultSizeFor as holeDefaultSizeFor, holeSpec, isDrillStandard, type HoleStandard, type HoleSizeKey } from '../../../cad/lib/holeSpecs';
import { removeConstraint, setConstraintValue, setDimensionValue, addPoint, addLine, addCircle, addCircleByPoint, addArc, addArcByPoints, updateTextEntity, updatePictureEntity, updateEquationCurveEntity, rotateTextBox, deletePrimitive, ORIGIN_POINT_ID } from '../../../cad/lib/store';
import { chainEdgeIds } from '../../../cad/lib/edgeChain';
import { solveSketch } from '../../../cad/lib/solver';
import { coincidentOnCurve } from '../../../cad/lib/types';
import { parseUserValue, formatNumber, type Unit } from '../../../cad/lib/units';
import { migrateSketchDocument, migrateFeatureTree } from '../../../cad/lib/migration';
import { friendlyError } from '../../../cad/lib/errorMessages';
import { planeForDatum, buildOriginDatums, computeDatumPlane, computeDatumAxis, computeDatumPoint, resolvePlaneRef } from '../../../cad/lib/datum';
import { inverseTransform, transformPoint } from '../../../cad/lib/placementMath';
import { csysQuat, qMul, type Quat } from '../../../cad/lib/insertOrientation';
import { circularTransforms, linearTransforms } from '../../../cad/lib/pattern';
import { inferLineEnd, inferHoverOnCurve, inferAlignment } from '../../../cad/lib/inference';
import { allCurveIntersections, angleInArcSweep, planeSketchIntersection, lineSketchProjection } from '../../../cad/lib/geometry';
import { findPoint as findPt } from '../../../cad/lib/types';
import { buildCrossPartExternalRef, parseScopedId, type CrossPartFallback } from '../../../cad/lib/crossPartRef';
import { computeFilletGeometry, computeFilletLineArcGeometry, computeChamferGeometry } from '../../../cad/lib/sketchEditOps';
import { chooseTwoPointDimType, twoPointDimValue } from '../../../cad/lib/dimensions';
import { type EquationDoc, resolveEquations, evalExpression, setEquation, removeEquation } from '../../../cad/lib/equations';
import { DimInputComponent } from '../dim-input/dim-input.component';
import { CadEquationsPanelComponent } from '../cad-equations-panel/cad-equations-panel.component';
import { CadConfigurationsPanelComponent } from '../cad-configurations-panel/cad-configurations-panel.component';
import { CadFeatureDeleteDialogComponent, type FeatureDeleteResult } from '../cad-feature-delete-dialog/cad-feature-delete-dialog.component';
import { AssemblyEditController } from '../assembly-editor/assembly-edit.controller';
import { CadPartInfoPanelComponent } from '../cad-part-info-panel/cad-part-info-panel.component';
import { HarnessEditController } from '../../harness/harness-edit.controller';
import { HarnessCanvas } from '../../harness/harness-canvas/harness-canvas';
import { HarnessPropertyPanel } from '../../harness/harness-property-panel/harness-property-panel';
import { HarnessService } from '../../../services/harness.service';
import type { WireHarness } from '../../../models/harness.model';
import { AssemblyService } from '../../../services/assembly.service';
import { assemblyTreeRefs, creationOrderTree, reorderBlocker, withRollbackBar } from '../../../cad/lib/assemblyTreeOrder';
import { assemblyOriginDatums, computeSkeletonDatums, meshCylinderAxis, meshFacePlane, meshIsFlat, placedOriginDatums, ORIGIN_DATUM_DESCRIPTORS, type PlacedDatum } from '../../../cad/lib/assemblyDatums';
import type { Assembly, AssemblyInstance, Mate, AssemblyPattern, DisplayState } from '../../../cad/lib/assembly.types';
import { ASSEMBLY_REF_ID, FRAME_AXES, datumRowMateRef, csysRefId } from '../../../cad/lib/assembly.types';
import { buildInContextOverlay, SKELETON_INSTANCE_ID, type InContextOverlay, type OverlayEdge, type OverlayFace, type OverlayVertex } from '../../../cad/lib/inContextOverlay';

/** Snap kinds. Drives the viewer's snap-indicator glyph: square for
 * endpoint (existing point), triangle for midpoint, X for intersection,
 * diamond for quadrant. */
type SnapKind = 'endpoint' | 'midpoint' | 'intersection' | 'quadrant' | 'on-edge' | 'center';
/** Generic feature-tree selectable kinds — features, sketches, and origin datums
 *  all share one unified selection/anchor model. */
type TreeSelKind = 'feature' | 'sketch' | 'datum';
/** Pattern / Move-Copy axis: an origin axis, or a straight edge picked in the viewer. */
type AxisChoice = 'x_axis' | 'y_axis' | 'z_axis' | 'edge';
type AxisSlot = 'dir1' | 'dir2' | 'circ' | 'moveCopy';
import { extractRegions, tessellateProfileLoop, topLevelRegionIndices } from '../../../cad/lib/profile';
import { makeVarResolver, type TextResolver } from '../../../cad/lib/textGlyphs';
import { buildBinaryStl } from '../../../cad/lib/stlExport';
import { build3mf, groupObjects, type ThreeMfBody } from '../../../cad/lib/threeMf';
import { assemblyThreeMfObjects } from '../../../cad/lib/assemblyThreeMf';
import { applyFolders, canFolder, foldersAdd, foldersAddTo, foldersDelete, foldersRemove, foldersRename } from '../../../cad/lib/treeFolders';
import { CadExportDialogComponent, DEFAULT_EXPORT_NAME_TEMPLATE, resolveExportName, type ExportDialogResult } from '../cad-export-dialog/cad-export-dialog.component';
import { CadNewPartDialogComponent, type CadNewPartDialogData } from '../cad-new-part-dialog/cad-new-part-dialog.component';
import JSZip from 'jszip';
import { environment } from '../../../../environments/environment';

type EditorMode =
  | 'idle' | 'pick-plane' | 'pick-sketch-host'
  | 'pick-extrude-target' | 'pick-cut-extrude-target'
  | 'pick-revolve-target' | 'pick-cut-revolve-target'
  | 'pick-sweep-target' | 'pick-cut-sweep-target'
  // REQ 920 — picking the origin point for a NEW child part of the assembly.
  | 'pick-child-origin';

interface HistorySnapshot {
  featureTree: FeatureTree;
  doc: SketchDocument;
  /** REQ 859: equations restore with the tree/doc so equation-driven dims
   * never desynchronize from a reverted feature tree. */
  equations: EquationDoc;
}

// Fed to the viewer when the kernel is offline so it clears all meshes (an
// empty-but-truthy geometry triggers syncGeometry's clear-and-rebuild path).
const EMPTY_GEOMETRY: ModelGeometry = { datums: [], faces: [], topology: { vertices: [], edges: [] } };

@Component({
  selector: 'app-cad-editor',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatButtonModule, MatIconModule, MatTooltipModule,
    MatProgressSpinnerModule, MatDialogModule, MatInputModule, MatFormFieldModule, MatDividerModule,
    MatSelectModule, MatMenuModule,
    CadViewerComponent, CadFeatureTreePanelComponent, CadSketchEditorComponent, CadConstraintListComponent,
    CadDimensionPropertiesComponent,
    CategoryBadge, DimInputComponent, CadSelectionListComponent, CadPartTabsComponent,
    HarnessCanvas, HarnessPropertyPanel, CadPartInfoPanelComponent,
  ],
  // Assembly / harness mode state is scoped per editor instance.
  providers: [AssemblyEditController, HarnessEditController],
  // REQ 1040 — read-only parts still open feature panels for inspection; the
  // class makes every panel control inert (styles below).
  host: { '[class.cad-view-only]': 'readonly()' },
  template: `
    <div class="cad-editor" [class.fullscreen]="fullscreen()" [class.harness-mode]="harnessMode()" [attr.data-testid]="'cad-editor'">
      <!-- Mobile: the CAD editor needs landscape. We best-effort lock the
           orientation (Android/Chrome fullscreen only) and show this prompt on
           touch devices held in portrait as the universal fallback. -->
      <div class="rotate-to-landscape">
        <mat-icon>screen_rotation</mat-icon>
        <p>Rotate your device to landscape to use the CAD editor.</p>
      </div>
      <!-- REQ 1002 — open parts/assemblies tab strip. -->
      <app-cad-part-tabs [activePartID]="partID()" [activeHarnessID]="harnessMode() ? hx.currentHarnessId() : null" />
      <!-- REQ 616 — tabbed ribbon. Toolbar content swaps with the active tab.
           Active tab follows the editor context (auto-switches to Sketch when a
           sketch is active) but the user can manually click tabs to override.
           OnShape/SolidWorks layout: content row on top, tab labels at the bottom. -->
      <div class="ribbon">
        <div class="tab-strip tab-strip-top">
          <button class="tab" data-testid="tab-file"
                  [class.active]="activeTab() === 'file'"
                  (click)="setActiveTab('file')">File</button>
          <button class="tab" data-testid="tab-features"
                  *ngIf="partMode() && activeSketchId() === null"
                  [class.active]="activeTab() === 'features'"
                  (click)="setActiveTab('features')">Features</button>
          <button class="tab" data-testid="tab-tools"
                  *ngIf="partMode() && activeSketchId() === null"
                  [class.active]="activeTab() === 'tools'"
                  (click)="setActiveTab('tools')">Tools</button>
          <!-- REQ 911: the Sketch tab also appears in assembly mode while a
               skeleton sketch is active. -->
          <button class="tab" data-testid="tab-sketch"
                  *ngIf="activeSketchId() !== null"
                  [class.active]="activeTab() === 'sketch'"
                  (click)="setActiveTab('sketch')">Sketch</button>
          <button class="tab" data-testid="tab-assembly"
                  *ngIf="assemblyMode()"
                  [class.active]="activeTab() === 'assembly'"
                  (click)="setActiveTab('assembly')">Assembly</button>
          <!-- REQ 1067 — harness mode: the drawing tools live on their own tab. -->
          <button class="tab" data-testid="tab-harness"
                  *ngIf="harnessMode()"
                  [class.active]="activeTab() === 'harness'"
                  (click)="setActiveTab('harness')">Harness</button>
          <button class="tab" data-testid="tab-visualize"
                  [class.active]="activeTab() === 'visualize'"
                  (click)="setActiveTab('visualize')">Visualize</button>
          <button class="tab" data-testid="tab-analyze"
                  *ngIf="assemblyMode()"
                  [class.active]="activeTab() === 'analyze'"
                  (click)="setActiveTab('analyze')">Analyze</button>
        </div>
        <div class="ribbon-content">
          <!-- File tab: version control + release (Phase 1-4). -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'file'">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-checkout"
                        *ngIf="model() && canWrite()" [disabled]="!!checkoutBlock()"
                        [matTooltip]="checkoutBlock() || (onMainBranch() ? 'main is protected — check out creates a draft branch to edit' : 'Check out — acquire the exclusive edit lock')"
                        (click)="onCheckout()">
                  <mat-icon svgIcon="cad-checkout"></mat-icon><span class="ribbon-label">Check out</span>
                </button>
                <button class="ribbon-button" data-testid="action-branches"
                        [disabled]="!model()" [class.active]="showBranches()"
                        [matTooltip]="(!model() ? DISABLED_REASON.loading : null) || 'Branches + cherry-pick'" (click)="toggleBranches()">
                  <mat-icon svgIcon="cad-branch"></mat-icon><span class="ribbon-label">{{ currentBranch() }}</span>
                </button>
                <button class="ribbon-button" data-testid="action-checkin"
                        [disabled]="!!lockedByMeBlock()"
                        [matTooltip]="lockedByMeBlock() || 'Check in — commit the working copy'"
                        (click)="onCheckin()">
                  <mat-icon svgIcon="cad-checkin"></mat-icon><span class="ribbon-label">Check in</span>
                </button>
                <button class="ribbon-button" data-testid="action-undo-checkout"
                        [disabled]="!!lockedByMeBlock()"
                        [matTooltip]="lockedByMeBlock() || 'Undo checkout — discard uncommitted changes + unlock'"
                        (click)="onUndoCheckout()">
                  <mat-icon svgIcon="cad-reopen"></mat-icon><span class="ribbon-label">Undo checkout</span>
                </button>
              </div>
              <div class="ribbon-group-label">Working copy</div>
            </div>
            <div class="ribbon-divider"></div>
            <!-- REQ 1073 — the part record behind this document. -->
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-part-info" [class.active]="showPartInfo()"
                        matTooltip="Show the part's number, description and projects" (click)="showPartInfo.set(!showPartInfo())">
                  <mat-icon>info</mat-icon><span class="ribbon-label">Part info</span>
                </button>
              </div>
              <div class="ribbon-group-label">Part</div>
            </div>
            <div class="ribbon-divider"></div>
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-history"
                        *ngIf="!harnessMode()" [disabled]="!model()"
                        [matTooltip]="(!model() ? DISABLED_REASON.loading : null) || (assemblyMode() ? 'Open the full version history of this assembly' : 'Open the full version history of this part')" (click)="openVersionHistory()">
                  <mat-icon svgIcon="cad-history"></mat-icon><span class="ribbon-label">History</span>
                </button>
                <button class="ribbon-button" data-testid="action-compare"
                        [disabled]="commits().length < 2" [class.active]="showCompare()"
                        [matTooltip]="(commits().length < 2 ? DISABLED_REASON.needsTwoCommits : null) || 'Compare two commits'" (click)="toggleCompare()">
                  <mat-icon svgIcon="cad-compare"></mat-icon><span class="ribbon-label">Compare</span>
                </button>
              </div>
              <div class="ribbon-group-label">History</div>
            </div>
            <div class="ribbon-divider"></div>
            <!-- REQ 1012 — copy the whole part (works read-only); paste it as a
                 new part on the CAD landing page, in any environment.
                 REQ 1078 — an assembly copies with all of its components. -->
            <div class="ribbon-group" *ngIf="!harnessMode()">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-copy-part" [disabled]="!model() || bundleBusy()"
                        [matTooltip]="(!model() ? DISABLED_REASON.loading : bundleBusy() ? DISABLED_REASON.busy : null) || (assemblyMode() ? 'Copy this assembly and all of its components — paste it with Ctrl+V on the CAD landing page (any environment) to create new copies' : 'Copy this part — paste it with Ctrl+V on the CAD landing page (any environment) to create a new part')"
                        (click)="onCopyPart()">
                  <mat-icon>content_copy</mat-icon><span class="ribbon-label">{{ assemblyMode() ? 'Copy assembly' : 'Copy part' }}</span>
                </button>
                <button class="ribbon-button" data-testid="action-export-part" [disabled]="!model() || bundleBusy()"
                        [matTooltip]="(!model() ? DISABLED_REASON.loading : bundleBusy() ? DISABLED_REASON.busy : null) || (assemblyMode() ? 'Download this assembly and its components as a .lwcad file — import it on the CAD landing page' : 'Download this part as a .lwcad file — import it on the CAD landing page')"
                        (click)="onExportPart()">
                  <mat-icon>download</mat-icon><span class="ribbon-label">Export .lwcad</span>
                </button>
              </div>
              <div class="ribbon-group-label">Copy</div>
            </div>
            <div class="ribbon-divider" *ngIf="!harnessMode()"></div>
            <!-- REQ 1067 — harness documents exchange as JSON and export as PNG. -->
            <div class="ribbon-group" *ngIf="harnessMode()">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-import-json" [disabled]="readonly()"
                        [matTooltip]="readonly() ? readonlyHint() : 'Replace this harness with a design from a JSON file'"
                        (click)="hx.onImportJSON()">
                  <mat-icon>upload</mat-icon><span class="ribbon-label">Import JSON</span>
                </button>
                <button class="ribbon-button" data-testid="action-export-json" [disabled]="!hx.harnessData()"
                        matTooltip="Download this harness as JSON" (click)="hx.onExportJSON()">
                  <mat-icon>code</mat-icon><span class="ribbon-label">Export JSON</span>
                </button>
                <button class="ribbon-button" data-testid="action-export-png" [disabled]="!hx.harnessData()"
                        matTooltip="Download the diagram as an image" (click)="hx.onExportPNG()">
                  <mat-icon>image</mat-icon><span class="ribbon-label">Export PNG</span>
                </button>
              </div>
              <div class="ribbon-group-label">Import / export</div>
            </div>
            <div class="ribbon-divider" *ngIf="harnessMode()"></div>
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <!-- Production review workflow (submit / approve) — only on main,
                     gating the production-letter release. -->
                <button class="ribbon-button" *ngFor="let a of (onMainBranch() ? (workflow()?.actions || []) : [])"
                        [attr.data-testid]="'workflow-' + a.action"
                        [matTooltip]="'Production review: ' + a.action"
                        (click)="onWorkflowAction(a.action)">
                  <mat-icon [svgIcon]="'cad-' + a.action"></mat-icon><span class="ribbon-label">{{ a.action }}</span>
                </button>
                <!-- Release the draft branch onto main as the next revision —
                     self-service (no approval); locks the released revision. -->
                <button class="ribbon-button" data-testid="action-release-main"
                        *ngIf="canWrite() && !onMainBranch()"
                        [disabled]="releasing() || model()?.behindMain || model()?.dirty || !model()?.baseCommitHash"
                        [matTooltip]="releasing() ? 'Releasing — freezing the geometry…' : model()?.behindMain ? 'Behind main — merge main in before releasing' : (model()?.dirty || !model()?.baseCommitHash) ? 'Check in the branch first' : 'Release this branch onto main and lock it as the next revision'"
                        (click)="onReleaseToMain()">
                  @if (releasing()) {
                    <mat-icon>hourglass_empty</mat-icon><span class="ribbon-label">Releasing…</span>
                  } @else {
                    <mat-icon svgIcon="cad-release"></mat-icon><span class="ribbon-label">Release</span>
                  }
                </button>
                <!-- Behind main → merge main's latest in (pick which branch changes to keep). -->
                <button class="ribbon-button" data-testid="action-merge"
                        *ngIf="model()?.behindMain"
                        matTooltip="Branch is behind main — merge main's latest features in (choose which branch changes to keep)"
                        (click)="onMerge()">
                  <mat-icon>merge</mat-icon><span class="ribbon-label">Merge</span>
                </button>
                <!-- Production release — promote the released main revision to a letter rev. -->
                <button class="ribbon-button" data-testid="action-prod-release"
                        *ngIf="canApprove() && onMainBranch() && model()?.released"
                        [disabled]="workflow()?.state !== 'approved'"
                        [matTooltip]="workflow()?.state === 'approved' ? 'Promote to production (letter revision)' : 'Requires workflow approval first'"
                        (click)="onProductionRelease()">
                  <mat-icon svgIcon="cad-approve"></mat-icon><span class="ribbon-label">Production</span>
                </button>
                <!-- Edit a released part: create the next draft branch. -->
                <button class="ribbon-button" data-testid="action-new-branch"
                        *ngIf="canWrite() && onMainBranch()"
                        matTooltip="Create a draft branch to make changes"
                        (click)="onCreateBranch()">
                  <mat-icon svgIcon="cad-branch"></mat-icon><span class="ribbon-label">New branch</span>
                </button>
                <!-- Export: multi-body parts choose bodies (and one file vs one
                     per body) in the export dialog; a single body downloads
                     directly (the frozen files for a released revision). -->
                <button class="ribbon-button" data-testid="action-dl-step" *ngIf="bodies().length > 0"
                        [disabled]="stepExporting()"
                        matTooltip="Export STEP" (click)="exportStep()">
                  <mat-icon>{{ stepExporting() ? 'hourglass_empty' : 'category' }}</mat-icon><span class="ribbon-label">STEP</span>
                </button>
                <button class="ribbon-button" data-testid="action-dl-stl" *ngIf="bodies().length > 0"
                        matTooltip="Export STL" (click)="exportStl()">
                  <mat-icon>view_in_ar</mat-icon><span class="ribbon-label">STL</span>
                </button>
                <button class="ribbon-button" data-testid="action-dl-3mf" *ngIf="bodies().length > 0"
                        [disabled]="threeMfExporting()"
                        matTooltip="Export 3MF for slicers — touching bodies stay together, body colors become filaments" (click)="export3mf()">
                  <mat-icon>{{ threeMfExporting() ? 'hourglass_empty' : 'print' }}</mat-icon><span class="ribbon-label">3MF</span>
                </button>
                <!-- Assemblies export the whole composed assembly. -->
                <button class="ribbon-button" data-testid="action-dl-step" *ngIf="assemblyMode()"
                        matTooltip="Export STEP" (click)="asm.exportStep()">
                  <mat-icon>category</mat-icon><span class="ribbon-label">STEP</span>
                </button>
                <button class="ribbon-button" data-testid="action-dl-stl" *ngIf="assemblyMode()"
                        matTooltip="Export STL" (click)="asm.exportStl()">
                  <mat-icon>view_in_ar</mat-icon><span class="ribbon-label">STL</span>
                </button>
                <button class="ribbon-button" data-testid="action-dl-3mf" *ngIf="assemblyMode()"
                        [disabled]="threeMfExporting()"
                        matTooltip="Export 3MF for slicers — one object per shown component" (click)="exportAssembly3mf()">
                  <mat-icon>{{ threeMfExporting() ? 'hourglass_empty' : 'print' }}</mat-icon><span class="ribbon-label">3MF</span>
                </button>
              </div>
              <div class="ribbon-group-label">Review &amp; release</div>
            </div>
          </div>
          <div class="ribbon-pane" [hidden]="activeTab() !== 'features'">
            <!-- ── Sketch-based: Sketch + Extrude/Revolve/Sweep (each
                 with a Boss/Cut split-button). ────────────────────── -->
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button"
                        data-testid="action-sketch"
                        [disabled]="!!editBlock()"
                        [class.active]="mode() === 'pick-plane'"
                        [matTooltip]="editBlock() || 'Start a new sketch on a datum plane'"
                        (click)="onSketchAction()">
                  <mat-icon svgIcon="cad-new-sketch"></mat-icon>
                  <span class="ribbon-label">Sketch</span>
                </button>
                <!-- Extrude split-button (Boss/Cut via the dropdown; also
                     toggleable in the sidebar once open). -->
                <div class="ribbon-split">
                  <button class="ribbon-button"
                          data-testid="action-extrude"
                          [disabled]="!!extrudeBlock()"
                          [class.active]="mode() === 'pick-extrude-target' || mode() === 'pick-cut-extrude-target' || extrudeSidebar() !== null"
                          [matTooltip]="extrudeBlock() || (extrudeMode() === 'cut' ? 'Cut Extrude — subtract the sketched profile from the existing body' : 'Extrude an existing sketch, or start a new one on a plane')"
                          (click)="invokeExtrude()">
                    <mat-icon [svgIcon]="extrudeMode() === 'cut' ? 'cad-cut-extrude' : 'cad-extrude'"></mat-icon>
                    <span class="ribbon-label">{{ extrudeMode() === 'cut' ? 'Cut Extrude' : 'Extrude' }}</span>
                  </button>
                  <button class="ribbon-split-chevron"
                          data-testid="action-extrude-menu"
                          [matMenuTriggerFor]="extrudeMenu"
                          matTooltip="Switch between Boss / Cut">
                    <mat-icon>arrow_drop_down</mat-icon>
                  </button>
                  <mat-menu #extrudeMenu>
                    <button mat-menu-item (click)="extrudeMode.set('boss'); onExtrudeAction()">
                      <mat-icon svgIcon="cad-extrude"></mat-icon> Boss Extrude
                    </button>
                    <button mat-menu-item [disabled]="!hasAdditiveBody()" [matTooltip]="hasAdditiveBody() ? '' : DISABLED_REASON.noBody" (click)="extrudeMode.set('cut'); onCutExtrudeAction()">
                      <mat-icon svgIcon="cad-cut-extrude"></mat-icon> Cut Extrude
                    </button>
                  </mat-menu>
                </div>
                <!-- Revolve split-button -->
                <div class="ribbon-split">
                  <button class="ribbon-button"
                          data-testid="action-revolve"
                          [disabled]="!!revolveBlock()"
                          [class.active]="mode() === 'pick-revolve-target' || mode() === 'pick-cut-revolve-target'"
                          [matTooltip]="revolveBlock() || (revolveMode() === 'cut' ? 'Cut Revolve — subtract a revolved profile' : 'Revolve a sketch around a sketched axis line')"
                          (click)="invokeRevolve()">
                    <mat-icon [svgIcon]="revolveMode() === 'cut' ? 'cad-cut-revolve' : 'cad-revolve'"></mat-icon>
                    <span class="ribbon-label">{{ revolveMode() === 'cut' ? 'Cut Revolve' : 'Revolve' }}</span>
                  </button>
                  <button class="ribbon-split-chevron"
                          data-testid="action-revolve-menu"
                          [matMenuTriggerFor]="revolveMenu"
                          matTooltip="Switch between Boss / Cut">
                    <mat-icon>arrow_drop_down</mat-icon>
                  </button>
                  <mat-menu #revolveMenu>
                    <button mat-menu-item (click)="revolveMode.set('boss'); onRevolveAction()">
                      <mat-icon svgIcon="cad-revolve"></mat-icon> Boss Revolve
                    </button>
                    <button mat-menu-item [disabled]="!hasAdditiveBody()" [matTooltip]="hasAdditiveBody() ? '' : DISABLED_REASON.noBody" (click)="revolveMode.set('cut'); onCutRevolveAction()">
                      <mat-icon svgIcon="cad-cut-revolve"></mat-icon> Cut Revolve
                    </button>
                  </mat-menu>
                </div>
                <!-- Sweep split-button -->
                <div class="ribbon-split">
                  <button class="ribbon-button"
                          data-testid="action-sweep"
                          [disabled]="!!sweepBlock()"
                          [class.active]="mode() === 'pick-sweep-target' || mode() === 'pick-cut-sweep-target'"
                          [matTooltip]="sweepBlock() || (sweepMode() === 'cut' ? 'Cut Sweep — subtract a swept profile' : 'Sweep — drag a profile sketch along a path sketch')"
                          (click)="invokeSweep()">
                    <mat-icon [svgIcon]="sweepMode() === 'cut' ? 'cad-cut-sweep' : 'cad-sweep'"></mat-icon>
                    <span class="ribbon-label">{{ sweepMode() === 'cut' ? 'Cut Sweep' : 'Sweep' }}</span>
                  </button>
                  <button class="ribbon-split-chevron"
                          data-testid="action-sweep-menu"
                          [matMenuTriggerFor]="sweepMenu"
                          matTooltip="Switch between Boss / Cut">
                    <mat-icon>arrow_drop_down</mat-icon>
                  </button>
                  <mat-menu #sweepMenu>
                    <button mat-menu-item (click)="sweepMode.set('boss'); onSweepAction()">
                      <mat-icon svgIcon="cad-sweep"></mat-icon> Boss Sweep
                    </button>
                    <button mat-menu-item [disabled]="!hasAdditiveBody()" [matTooltip]="hasAdditiveBody() ? '' : DISABLED_REASON.noBody" (click)="sweepMode.set('cut'); onCutSweepAction()">
                      <mat-icon svgIcon="cad-cut-sweep"></mat-icon> Cut Sweep
                    </button>
                  </mat-menu>
                </div>
                <button class="ribbon-button"
                        data-testid="action-loft"
                        [disabled]="!!loftBlock()"
                        [class.active]="loftSidebar() !== null"
                        [matTooltip]="loftBlock() || 'Loft — blend a solid through 2+ profile sketches'"
                        (click)="onLoftAction()">
                  <mat-icon svgIcon="cad-loft"></mat-icon>
                  <span class="ribbon-label">Loft</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-hole"
                        [disabled]="!!bodyBlock()"
                        [class.active]="holeSidebar() !== null"
                        [matTooltip]="bodyBlock() || 'Hole Wizard — click points (vertices) to drop standardized hardware holes'"
                        (click)="onHoleAction()">
                  <mat-icon svgIcon="cad-hole"></mat-icon>
                  <span class="ribbon-label">Hole</span>
                </button>
              </div>
              <div class="ribbon-group-label">Sketch-based</div>
            </div>

            <div class="ribbon-divider"></div>

            <!-- ── Body modifiers ──────────────────────────────────── -->
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button"
                        data-testid="action-fillet"
                        [disabled]="!!bodyBlock()"
                        [class.active]="edgeBlendSidebar()?.kind === 'fillet'"
                        [matTooltip]="bodyBlock() || 'Fillet — round edges of the existing body'"
                        (click)="onFilletAction()">
                  <mat-icon svgIcon="cad-fillet"></mat-icon>
                  <span class="ribbon-label">Fillet</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-chamfer"
                        [disabled]="!!bodyBlock()"
                        [class.active]="edgeBlendSidebar()?.kind === 'chamfer'"
                        [matTooltip]="bodyBlock() || 'Chamfer — bevel edges of the existing body'"
                        (click)="onChamferAction()">
                  <mat-icon svgIcon="cad-chamfer"></mat-icon>
                  <span class="ribbon-label">Chamfer</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-shell"
                        [disabled]="!!bodyBlock()"
                        [class.active]="shellSidebar() !== null"
                        [matTooltip]="bodyBlock() || 'Shell — hollow the body by removing faces'"
                        (click)="onShellAction()">
                  <mat-icon svgIcon="cad-shell"></mat-icon>
                  <span class="ribbon-label">Shell</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-combine"
                        [disabled]="!!combineBlock()"
                        [class.active]="combineSidebar() !== null"
                        [matTooltip]="combineBlock() || 'Combine — boolean operation between bodies (add / subtract / common)'"
                        (click)="onCombineAction()">
                  <mat-icon svgIcon="cad-combine"></mat-icon>
                  <span class="ribbon-label">Combine</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-move-copy-body"
                        [disabled]="!!bodyBlock()"
                        [class.active]="moveCopyBodySidebar() !== null"
                        [matTooltip]="bodyBlock() || 'Move/Copy Body — translate and/or rotate selected bodies'"
                        (click)="onMoveCopyBodyAction()">
                  <mat-icon svgIcon="cad-move"></mat-icon>
                  <span class="ribbon-label">Move/Copy</span>
                </button>
              </div>
              <div class="ribbon-group-label">Body</div>
            </div>

            <div class="ribbon-divider"></div>

            <!-- ── Reference geometry ──────────────────────────────── -->
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button"
                        data-testid="action-datum-plane"
                        [disabled]="!!editBlock()"
                        [class.active]="datumPlaneSidebar() !== null"
                        [matTooltip]="editBlock() || 'Plane — create a user-defined reference plane (offset, three-point, angled, etc.)'"
                        (click)="onDatumPlaneAction()">
                  <mat-icon svgIcon="cad-datum-plane"></mat-icon>
                  <span class="ribbon-label">Plane</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-datum-axis"
                        [disabled]="!!editBlock()"
                        [class.active]="datumAxisSidebar() !== null"
                        [matTooltip]="editBlock() || 'Axis — create a user-defined reference axis'"
                        (click)="onDatumAxisAction()">
                  <mat-icon svgIcon="cad-datum-axis"></mat-icon>
                  <span class="ribbon-label">Axis</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-datum-point"
                        [disabled]="!!editBlock()"
                        [class.active]="datumPointSidebar() !== null"
                        [matTooltip]="editBlock() || 'Point — create a user-defined reference point'"
                        (click)="onDatumPointAction()">
                  <mat-icon svgIcon="cad-datum-point"></mat-icon>
                  <span class="ribbon-label">Point</span>
                </button>
              </div>
              <div class="ribbon-group-label">Reference</div>
            </div>

            <div class="ribbon-divider"></div>

            <!-- ── Replication ─────────────────────────────────────── -->
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button"
                        data-testid="action-mirror"
                        [disabled]="!!bodyBlock()"
                        [class.active]="patternSidebar()?.kind === 'mirror'"
                        [matTooltip]="bodyBlock() || 'Mirror — reflect features or bodies across a plane'"
                        (click)="onMirrorAction()">
                  <mat-icon svgIcon="cad-mirror"></mat-icon>
                  <span class="ribbon-label">Mirror</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-linear-pattern"
                        [disabled]="!!bodyBlock()"
                        [class.active]="patternSidebar()?.kind === 'linearPattern'"
                        [matTooltip]="bodyBlock() || 'Linear Pattern — copy the body along one or two directions'"
                        (click)="onLinearPatternAction()">
                  <mat-icon svgIcon="cad-pattern-linear"></mat-icon>
                  <span class="ribbon-label">Linear</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-circular-pattern"
                        [disabled]="!!bodyBlock()"
                        [class.active]="patternSidebar()?.kind === 'circularPattern'"
                        [matTooltip]="bodyBlock() || 'Circular Pattern — rotate copies of the body around an axis'"
                        (click)="onCircularPatternAction()">
                  <mat-icon svgIcon="cad-pattern-circular"></mat-icon>
                  <span class="ribbon-label">Circular</span>
                </button>
              </div>
              <div class="ribbon-group-label">Pattern</div>
            </div>


            <!-- Cancel (Esc) — sits outside any group; only shows
                 while a pick-mode is active. -->
            <button class="ribbon-button"
                    *ngIf="mode() !== 'idle' && activeSketchId() === null"
                    matTooltip="Cancel (Esc)"
                    (click)="setMode('idle')">
              <mat-icon>close</mat-icon>
              <span class="ribbon-label">Cancel</span>
            </button>
          </div>
          <!-- Tools tab: measurement + design variables (moved off Features). -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'tools'">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button"
                        data-testid="action-measure"
                        [disabled]="activeSketchId() !== null"
                        [class.active]="measureSidebar()"
                        [matTooltip]="(activeSketchId() !== null ? DISABLED_REASON.inSketch : null) || 'Measure — distance / angle between vertices, edges, or faces'"
                        (click)="onMeasureAction()">
                  <mat-icon svgIcon="cad-measure"></mat-icon>
                  <span class="ribbon-label">Measure</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-equations"
                        [disabled]="!model()"
                        [matTooltip]="(!model() ? DISABLED_REASON.loading : null) || (readonly() ? 'Equations — view variables (check out to edit)' : 'Equations — define global variables and drive dimensions by expression')"
                        (click)="openEquationsPanel()">
                  <mat-icon svgIcon="cad-equations"></mat-icon>
                  <span class="ribbon-label">Equations</span>
                </button>
                <button class="ribbon-button"
                        data-testid="action-configurations"
                        [disabled]="!model()"
                        [matTooltip]="(!model() ? DISABLED_REASON.loading : null) || (readonly() ? 'Configurations — view the design table (check out to edit)' : 'Configurations — named variants overriding variable values and feature suppression')"
                        (click)="openConfigurationsPanel()">
                  <mat-icon>tune</mat-icon>
                  <span class="ribbon-label">{{ activeConfigName() || 'Configurations' }}</span>
                </button>
              </div>
              <div class="ribbon-group-label">Tools</div>
            </div>
          </div>
          <div class="ribbon-pane" [hidden]="activeTab() !== 'sketch'">
            <!-- Sketch-editor renders the sketch toolbar (tools + constraints
                 + DOF readout). Pointer events come from the 3D viewer via
                 onViewerSketchX() handlers below. -->
            <app-cad-sketch-editor #sketchEditor
              [sketchId]="activeSketchId() ?? ''"
              [doc]="doc()"
              [candidates]="activeSketchCandidates()"
              [debugVisible]="debugVisible()"
              [showInfluence]="showInfluence()"
              (toggleInfluence)="toggleInfluence()"
              [frontendBuild]="buildMarker"
              [kernelBuild]="kernelBuild()"
              [readonly]="readonly() || activeSketchId() === null"
              [readonlyReason]="activeSketchId() === null ? DISABLED_REASON.noSketch : readonlyHint()"
              (sketchChanged)="onSketchChanged($event)"
              (exitSketch)="onExitSketch()"
              (extrudeRequested)="onExtrudeRequested()"
              (cutExtrudeRequested)="onCutExtrudeRequested()"
              (revolveRequested)="onRevolveRequested()"
              (dimensionCreated)="onDimensionCreated($event)">
            </app-cad-sketch-editor>
            <span class="ribbon-hint" *ngIf="activeSketchId() === null">
              Pick or create a sketch first — switch to Features → Sketch.
            </span>
          </div>

          <!-- Assembly ribbon -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'assembly'" *ngIf="assemblyMode()">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="asm-action-insert" (click)="asm.togglePicker()" [disabled]="!asm.assembly()" [matTooltip]="(!asm.assembly() ? DISABLED_REASON.loading : null) || 'Insert a component part'">
                  <mat-icon>add_box</mat-icon><span class="ribbon-label">Insert</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-new-part"
                        [class.active]="mode() === 'pick-child-origin'"
                        [disabled]="!!asmEditBlock()"
                        (click)="onNewChildPartAction()"
                        [matTooltip]="asmEditBlock() || 'Add a new part to this assembly — pick its origin point, then set its orientation'">
                  <mat-icon>add</mat-icon><span class="ribbon-label">Add part</span>
                </button>
                <button class="ribbon-button" [disabled]="!asm.selectedInstance()" (click)="asm.startReplace(asm.selectedInstance()!)" [matTooltip]="(!asm.selectedInstance() ? DISABLED_REASON.selectComponent : null) || 'Replace the selected component'">
                  <mat-icon>swap_horiz</mat-icon><span class="ribbon-label">Replace</span>
                </button>
                <button class="ribbon-button" [disabled]="!asm.selectedInstance()" (click)="asm.openPatternForm(asm.selectedInstance()!)" [matTooltip]="(!asm.selectedInstance() ? DISABLED_REASON.selectComponent : null) || 'Pattern the selected component'">
                  <mat-icon>grid_view</mat-icon><span class="ribbon-label">Pattern</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-mate" [class.active]="asm.facePickActive()" [disabled]="asm.instances().length < 2"
                        (click)="asm.facePickActive() ? asm.cancelMate() : asm.startMate()" [matTooltip]="(asm.instances().length < 2 ? DISABLED_REASON.twoComponents : null) || 'Mate two component faces'">
                  <mat-icon>link</mat-icon><span class="ribbon-label">Mate</span>
                </button>
              </div>
              <div class="ribbon-group-label">Components</div>
            </div>
            <div class="ribbon-divider"></div>
            <!-- REQ 911/912 — assembly skeleton: master sketch + datum planes. -->
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="asm-action-sketch"
                        [class.active]="mode() === 'pick-plane'"
                        [disabled]="readonly()"
                        (click)="onSketchAction()"
                        [matTooltip]="(readonly() ? readonlyHint() : null) || 'Skeleton sketch — click an assembly datum plane to host it'">
                  <mat-icon>draw</mat-icon><span class="ribbon-label">Sketch</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-datum-plane"
                        [class.active]="datumPlaneSidebar() !== null"
                        [disabled]="readonly()"
                        (click)="onDatumPlaneAction()"
                        [matTooltip]="(readonly() ? readonlyHint() : null) || 'Datum plane from assembly datums'">
                  <mat-icon svgIcon="cad-datum-plane"></mat-icon><span class="ribbon-label">Plane</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-datum-point"
                        [class.active]="datumPointSidebar() !== null"
                        [disabled]="readonly()"
                        (click)="onDatumPointAction()"
                        [matTooltip]="(readonly() ? readonlyHint() : null) || 'Reference point from component geometry'">
                  <mat-icon>place</mat-icon><span class="ribbon-label">Point</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-variables"
                        (click)="openEquationsPanel()"
                        matTooltip="Assembly variables and equations">
                  <mat-icon>functions</mat-icon><span class="ribbon-label">Variables</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-push-variables"
                        [disabled]="readonly() || pushVariablesBusy()"
                        (click)="onPushVariables()"
                        [matTooltip]="(readonly() ? readonlyHint() : pushVariablesBusy() ? DISABLED_REASON.busy : null) || 'Push assembly variables into child part equations (shared values)'">
                  <mat-icon>publish</mat-icon><span class="ribbon-label">Push vars</span>
                </button>
              </div>
              <div class="ribbon-group-label">Skeleton</div>
            </div>
          </div>

          <!-- Visualize ribbon (assembly) -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'visualize'" *ngIf="assemblyMode()">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" [class.active]="asm.sectionEnabled()" (click)="asm.sectionEnabled.set(!asm.sectionEnabled())" matTooltip="Section view">
                  <mat-icon>content_cut</mat-icon><span class="ribbon-label">Section</span>
                </button>
                <button class="ribbon-button" data-testid="asm-explode" [class.active]="asm.explodeEnabled()" [disabled]="asm.explodeBusy()" (click)="asm.toggleExplode()" [matTooltip]="(asm.explodeBusy() ? DISABLED_REASON.busy : null) || 'Exploded view — components spread radially from the assembly center'">
                  <mat-icon>open_with</mat-icon><span class="ribbon-label">Explode</span>
                </button>
                <button class="ribbon-button" (click)="asm.saveDisplayState()" matTooltip="Save current visibility as a display state">
                  <mat-icon>bookmark_add</mat-icon><span class="ribbon-label">Save view</span>
                </button>
              </div>
              <div class="ribbon-group-label">Visualize</div>
            </div>
          </div>

          <!-- Visualize ribbon (part) — REQ 869: section view for single parts. -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'visualize'" *ngIf="partMode()">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="part-section-toggle"
                        [class.active]="partSectionEnabled()"
                        (click)="partSectionEnabled.set(!partSectionEnabled())"
                        matTooltip="Section view — clip the displayed geometry against a plane (render-only)">
                  <mat-icon>content_cut</mat-icon><span class="ribbon-label">Section</span>
                </button>
                @if (partSectionEnabled()) {
                  <label class="tool-param">Plane
                    <select class="asm-input" [ngModel]="partSectionAxis()" (ngModelChange)="partSectionAxis.set($event)">
                      <option value="X">X</option><option value="Y">Y</option><option value="Z">Z</option>
                    </select></label>
                  <label class="tool-param">Pos
                    <input type="range" min="-100" max="100" step="1" [value]="partSectionPos()"
                           (input)="partSectionPos.set(+$any($event.target).value)" /></label>
                }
              </div>
              <div class="ribbon-group-label">Visualize</div>
            </div>
          </div>

          <!-- Harness ribbon (REQ 1067) — drawing tools, insert, arrange, undo/redo. -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'harness'" *ngIf="harnessMode()">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="tool-select" [class.active]="hx.activeTool() === 'select'"
                        matTooltip="Select (V)" (click)="hx.onToolChanged('select')">
                  <mat-icon>near_me</mat-icon><span class="ribbon-label">Select</span>
                </button>
                <button class="ribbon-button" data-testid="tool-wire" [class.active]="hx.activeTool() === 'wire'"
                        [disabled]="readonly()" [matTooltip]="readonly() ? readonlyHint() : 'Draw wire (W)'" (click)="hx.onToolChanged('wire')">
                  <mat-icon>cable</mat-icon><span class="ribbon-label">Wire</span>
                </button>
                <button class="ribbon-button" data-testid="tool-nodeEdit" [class.active]="hx.activeTool() === 'nodeEdit'"
                        [disabled]="readonly()" [matTooltip]="readonly() ? readonlyHint() : 'Edit wire nodes (N) — drag to move, double-click to add or remove'" (click)="hx.onToolChanged('nodeEdit')">
                  <mat-icon>linear_scale</mat-icon><span class="ribbon-label">Nodes</span>
                </button>
                <button class="ribbon-button" data-testid="tool-pan" [class.active]="hx.activeTool() === 'pan'"
                        matTooltip="Pan (H)" (click)="hx.onToolChanged('pan')">
                  <mat-icon>pan_tool</mat-icon><span class="ribbon-label">Pan</span>
                </button>
              </div>
              <div class="ribbon-group-label">Tools</div>
            </div>
            <div class="ribbon-divider"></div>
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-add-connector" [disabled]="readonly()"
                        [matTooltip]="readonly() ? readonlyHint() : 'Add a connector'" (click)="hx.onAddConnector()">
                  <mat-icon>power</mat-icon><span class="ribbon-label">Connector</span>
                </button>
                <button class="ribbon-button" data-testid="action-add-cable" [disabled]="readonly()"
                        [matTooltip]="readonly() ? readonlyHint() : 'Add a cable'" (click)="hx.onAddCable()">
                  <mat-icon>settings_input_svideo</mat-icon><span class="ribbon-label">Cable</span>
                </button>
                <button class="ribbon-button" data-testid="action-add-component" [disabled]="readonly()"
                        [matTooltip]="readonly() ? readonlyHint() : 'Add a component'" (click)="hx.onAddComponent()">
                  <mat-icon>memory</mat-icon><span class="ribbon-label">Component</span>
                </button>
                <button class="ribbon-button" data-testid="action-add-subharness" [disabled]="readonly()"
                        [matTooltip]="readonly() ? readonlyHint() : 'Add another harness as a sub-harness'" (click)="hx.onAddSubHarness()">
                  <mat-icon>electrical_services</mat-icon><span class="ribbon-label">Harness</span>
                </button>
              </div>
              <div class="ribbon-group-label">Insert</div>
            </div>
            <div class="ribbon-divider"></div>
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-rotate" [disabled]="readonly() || !harnessElementSelected()"
                        matTooltip="Rotate 90° (R)" (click)="hx.rotateSelected(90)">
                  <mat-icon>rotate_right</mat-icon><span class="ribbon-label">Rotate</span>
                </button>
                <button class="ribbon-button" data-testid="action-mirror" [disabled]="readonly() || !harnessElementSelected()"
                        matTooltip="Mirror (F)" (click)="hx.flipSelected()">
                  <mat-icon>flip</mat-icon><span class="ribbon-label">Mirror</span>
                </button>
                <button class="ribbon-button" data-testid="action-delete" [disabled]="readonly() || !hx.currentSelection()"
                        matTooltip="Delete selected (Del)" (click)="hx.onDeleteSelected()">
                  <mat-icon>delete</mat-icon><span class="ribbon-label">Delete</span>
                </button>
              </div>
              <div class="ribbon-group-label">Arrange</div>
            </div>
            <div class="ribbon-divider"></div>
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-undo" [disabled]="readonly() || !hx.canUndo()"
                        matTooltip="Undo (Ctrl+Z)" (click)="hx.onUndo()">
                  <mat-icon>undo</mat-icon><span class="ribbon-label">Undo</span>
                </button>
                <button class="ribbon-button" data-testid="action-redo" [disabled]="readonly() || !hx.canRedo()"
                        matTooltip="Redo (Ctrl+Y)" (click)="hx.onRedo()">
                  <mat-icon>redo</mat-icon><span class="ribbon-label">Redo</span>
                </button>
              </div>
              <div class="ribbon-group-label">History</div>
            </div>
          </div>

          <!-- Visualize ribbon (harness) — zoom and canvas display toggles. -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'visualize'" *ngIf="harnessMode()">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="action-zoom-in" matTooltip="Zoom in" (click)="hx.onZoomIn()">
                  <mat-icon>zoom_in</mat-icon><span class="ribbon-label">Zoom in</span>
                </button>
                <button class="ribbon-button" data-testid="action-zoom-out" matTooltip="Zoom out" (click)="hx.onZoomOut()">
                  <mat-icon>zoom_out</mat-icon><span class="ribbon-label">Zoom out</span>
                </button>
                <button class="ribbon-button" data-testid="action-zoom-reset" matTooltip="Reset zoom" (click)="hx.onResetZoom()">
                  <mat-icon>fit_screen</mat-icon><span class="ribbon-label">Reset</span>
                </button>
              </div>
              <div class="ribbon-group-label">Zoom</div>
            </div>
            <div class="ribbon-divider"></div>
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="toggle-grid" [class.active]="hx.gridEnabled()"
                        matTooltip="Show the grid" (click)="hx.gridEnabled.set(!hx.gridEnabled())">
                  <mat-icon>grid_on</mat-icon><span class="ribbon-label">Grid</span>
                </button>
                <button class="ribbon-button" data-testid="toggle-bounds" [class.active]="hx.showSubHarnessBounds()"
                        matTooltip="Outline sub-harnesses" (click)="hx.showSubHarnessBounds.set(!hx.showSubHarnessBounds())">
                  <mat-icon>select_all</mat-icon><span class="ribbon-label">Bounds</span>
                </button>
              </div>
              <div class="ribbon-group-label">Show</div>
            </div>
          </div>

          <!-- Analyze ribbon (assembly) -->
          <div class="ribbon-pane" [hidden]="activeTab() !== 'analyze'" *ngIf="assemblyMode()">
            <div class="ribbon-group">
              <div class="ribbon-group-row">
                <button class="ribbon-button" data-testid="asm-action-interference" [disabled]="asm.analysisBusy()" (click)="asm.checkInterference()" [matTooltip]="(asm.analysisBusy() ? DISABLED_REASON.busy : null) || 'Detect interfering components'">
                  <mat-icon>warning</mat-icon><span class="ribbon-label">Interfere</span>
                </button>
                <button class="ribbon-button" [disabled]="asm.analysisBusy()" (click)="asm.computeMass()" [matTooltip]="(asm.analysisBusy() ? DISABLED_REASON.busy : null) || 'Volume + center of mass'">
                  <mat-icon>scale</mat-icon><span class="ribbon-label">Mass</span>
                </button>
                <button class="ribbon-button" data-testid="asm-action-sync-bom" (click)="asm.syncBom()" matTooltip="Write this assembly's BOM into inventory">
                  <mat-icon>sync</mat-icon><span class="ribbon-label">Sync BOM</span>
                </button>
                <button class="ribbon-button" [class.active]="measureSidebar()" (click)="onMeasureAction()" matTooltip="Measure — distance / angle between vertices, edges, or faces">
                  <mat-icon svgIcon="cad-measure"></mat-icon><span class="ribbon-label">Measure</span>
                </button>
              </div>
              <div class="ribbon-group-label">Analyze</div>
            </div>
          </div>
        </div>
      </div>

      <div class="editor-body">
        <!-- Assembly component panel (replaces the feature tree in assembly mode) -->
        <div class="feature-tree asm-panel" *ngIf="assemblyMode()"
             [class.mini]="sidebarMode() === 'mini'" [class.collapsed]="sidebarMode() === 'hidden'">
          @if (asm.loading()) {
            <div class="asm-loading"><mat-spinner diameter="28"></mat-spinner></div>
          } @else if (!asm.assembly()) {
            <div class="asm-empty">
              <p>No assembly exists for this part yet.</p>
              <button mat-flat-button color="primary" (click)="asm.createAssembly()">Create assembly</button>
            </div>
          } @else {
            <!-- Constraint state moved to the editor footer. -->

            <!-- Insert picker + mate chooser now live in the secondary sidebar
                 (alongside the part-mode feature property panels). -->


            <!-- Assembly tree: origin + skeleton group + components + mates. -->
            <app-cad-feature-tree-panel
              [externalNodes]="asmTreeNodes()"
              headerTitle="Assembly"
              [showBodies]="false"
              [compact]="sidebarMode() === 'mini'"
              (externalEvent)="onAsmTreeEvent($event)">
            </app-cad-feature-tree-panel>
            @if (asm.mateNodes().length) {
              <app-cad-feature-tree-panel
                [externalNodes]="asm.mateNodes()"
                headerTitle="Mates" headerIcon="link"
                [showBodies]="false"
                [compact]="sidebarMode() === 'mini'"
                (externalEvent)="onAsmTreeEvent($event)">
              </app-cad-feature-tree-panel>
            }

            <!-- Assembly tree right-click menu (components + mates) -->
            <div class="ctx-anchor" #asmCtxAnchor [style.left.px]="asmCtxMenuX()" [style.top.px]="asmCtxMenuY()" [matMenuTriggerFor]="asmCtxMenu"></div>
            <mat-menu #asmFolderPickMenu="matMenu">
              @for (f of asmFoldersAccepting(asmCtxFolderKeys()); track f.id) {
                <button mat-menu-item [attr.data-testid]="'asm-ctx-folder-pick-' + f.id" (click)="onFolderAction({ action: 'add', folderId: f.id, keys: asmCtxFolderKeys() })"><mat-icon>folder</mat-icon> {{ f.name }}</button>
              }
            </mat-menu>
            <mat-menu #asmCtxMenu="matMenu">
              @if (asmCtxItem(); as item) {
                @if (asmCtxCreatedAt(item) !== null) {
                  <button mat-menu-item data-testid="asm-ctx-rollback-here" [disabled]="readonly()" (click)="asmRollbackTo(asmCtxCreatedAt(item))"><mat-icon>arrow_drop_down</mat-icon> Roll back to here</button>
                  @if (featureTree().rollbackAt != null) {
                    <button mat-menu-item data-testid="asm-ctx-rollback-forward" [disabled]="readonly()" (click)="asmRollbackTo(null)"><mat-icon>arrow_drop_up</mat-icon> Roll forward to end</button>
                  }
                }
                <!-- REQ 1046 — folders for top-level component / skeleton rows. -->
                @if (!readonly() && (item.kind === 'component' || item.kind === 'skeleton-sketch' || item.kind === 'skeleton-plane')) {
                  @if (asmCanFolder(asmCtxFolderKeys())) {
                    <button mat-menu-item data-testid="asm-ctx-folder-new" (click)="onFolderAction({ action: 'create', keys: asmCtxFolderKeys() })"><mat-icon>create_new_folder</mat-icon> Add to new folder…</button>
                  }
                  @if (asmFoldersAccepting(asmCtxFolderKeys()).length > 0) {
                    <button mat-menu-item data-testid="asm-ctx-folder-add" [matMenuTriggerFor]="asmFolderPickMenu"><mat-icon>drive_file_move</mat-icon> Add to folder</button>
                  }
                  @if (asmInFolder(asmCtxFolderKeys())) {
                    <button mat-menu-item data-testid="asm-ctx-folder-remove" (click)="onFolderAction({ action: 'remove', keys: asmCtxFolderKeys() })"><mat-icon>drive_file_move_rtl</mat-icon> Remove from folder</button>
                  }
                }
                @if (item.kind === 'component') {
                  <button mat-menu-item (click)="openPartInTab(item.inst)"><mat-icon>tab</mat-icon> Open in new tab</button>
                  <button mat-menu-item (click)="openPartInNewTab(item.inst)"><mat-icon>open_in_new</mat-icon> Open part</button>
                  <button mat-menu-item (click)="editInContext(item.inst)"><mat-icon>edit_note</mat-icon> Edit in context</button>
                  <button mat-menu-item (click)="asm.startReplace(item.inst)"><mat-icon>swap_horiz</mat-icon> Replace…</button>
                  <button mat-menu-item (click)="asm.openTrackBranch(item.inst)"><mat-icon svgIcon="cad-branch"></mat-icon> Track branch…</button>
                  <button mat-menu-item (click)="asm.openInstanceConfig(item.inst)"><mat-icon>tune</mat-icon> Configuration…</button>
                  <button mat-menu-item data-testid="asm-ctx-transparent" (click)="asm.setBodiesTransparent(asm.instanceBodyIds(item.inst.instanceId), !asm.instanceTransparent(item.inst.instanceId))">
                    <mat-icon>opacity</mat-icon> {{ asm.instanceTransparent(item.inst.instanceId) ? 'Make opaque' : 'Make transparent' }}
                  </button>
                  <button mat-menu-item (click)="asm.toggleSuppressed(item.inst)">
                    <mat-icon>{{ item.inst.suppressed ? 'play_arrow' : 'block' }}</mat-icon>
                    {{ item.inst.suppressed ? 'Unsuppress' : 'Suppress' }}
                  </button>
                  <button mat-menu-item (click)="asm.remove(item.inst)"><mat-icon>delete</mat-icon> Delete</button>
                } @else if (item.kind === 'component-body') {
                  <button mat-menu-item data-testid="asm-ctx-body-transparent" (click)="asm.setBodiesTransparent([item.bodyId], !asm.transparentComponentBodies().has(item.bodyId))">
                    <mat-icon>opacity</mat-icon> {{ asm.transparentComponentBodies().has(item.bodyId) ? 'Make opaque' : 'Make transparent' }}
                  </button>
                } @else if (item.kind === 'mate') {
                  @if (asm.mateEditable(item.mate)) {
                    <button mat-menu-item (click)="asm.startEditMate(item.mate)"><mat-icon>edit</mat-icon> Edit…</button>
                  }
                  <button mat-menu-item (click)="asm.removeMate(item.mate)"><mat-icon>delete</mat-icon> Delete mate</button>
                } @else if (item.kind === 'pattern') {
                  <button mat-menu-item (click)="asm.removePattern(item.pattern)"><mat-icon>delete</mat-icon> Delete pattern</button>
                } @else if (item.kind === 'skeleton-sketch') {
                  <button mat-menu-item [disabled]="readonly()" (click)="activeSketchId.set(item.sketchId)"><mat-icon>edit</mat-icon> Edit sketch</button>
                  <button mat-menu-item [disabled]="readonly()" (click)="renameSkeletonSketch(item.sketchId)"><mat-icon>drive_file_rename_outline</mat-icon> Rename…</button>
                  <button mat-menu-item [disabled]="readonly()" (click)="deleteSkeletonSketch(item.sketchId)"><mat-icon>delete</mat-icon> Delete sketch</button>
                } @else if (item.kind === 'skeleton-plane') {
                  <button mat-menu-item [disabled]="readonly()" (click)="editSkeletonFeature(item.featureId)"><mat-icon>edit</mat-icon> Edit</button>
                  <button mat-menu-item [disabled]="readonly()" (click)="deleteSkeletonPlane(item.featureId)"><mat-icon>delete</mat-icon> Delete</button>
                } @else if (item.kind === 'folder') {
                  <button mat-menu-item data-testid="asm-ctx-folder-rename" [disabled]="readonly()" (click)="onFolderAction({ action: 'rename', folderId: item.folderId })"><mat-icon>drive_file_rename_outline</mat-icon> Rename folder</button>
                  <button mat-menu-item data-testid="asm-ctx-folder-delete" [disabled]="readonly()" (click)="onFolderAction({ action: 'delete', folderId: item.folderId })"><mat-icon>folder_off</mat-icon> Delete folder</button>
                } @else {
                  <button mat-menu-item (click)="asm.applyDisplayState(item.state)"><mat-icon>visibility</mat-icon> Apply</button>
                  <button mat-menu-item (click)="asm.deleteDisplayState(item.state)"><mat-icon>delete</mat-icon> Delete display state</button>
                }
              }
            </mat-menu>

            @if (asm.sectionEnabled()) {
              <div class="asm-section">
                <div class="asm-head">Section</div>
                <select class="asm-input" [ngModel]="asm.sectionAxis()" (ngModelChange)="asm.sectionAxis.set($event)"><option value="X">X plane</option><option value="Y">Y plane</option><option value="Z">Z plane</option></select>
                <label class="asm-field">Pos<input type="range" min="-100" max="100" step="1" [value]="asm.sectionPos()" (input)="asm.sectionPos.set(+$any($event.target).value)" /></label>
              </div>
            }

            <!-- REQ 764 — exploded-view factor: 0 = assembled … 1 = fully exploded. -->
            @if (asm.explodeEnabled()) {
              <div class="asm-section" data-testid="asm-explode-controls">
                <div class="asm-head">Explode</div>
                <label class="asm-field">Factor<input type="range" min="0" max="1" step="0.01" [value]="asm.explodeFactor()" (input)="asm.explodeFactor.set(+$any($event.target).value)" /></label>
              </div>
            }

            <!-- Analysis results -->
            @if (asm.interferencePairs(); as pairs) {
              <div class="asm-head">Interference</div>
              @if (pairs.length === 0) { <div class="asm-hint ok">None detected.</div> }
              @else {
                <ul class="asm-tree">
                  @for (p of pairs; track p.a + p.b) {
                    <li><mat-icon class="asm-mi warn">warning</mat-icon><span class="asm-lbl">{{ asm.instName(p.a) }} ↔ {{ asm.instName(p.b) }}{{ p.interfering === null ? ' (possible)' : '' }}</span></li>
                  }
                </ul>
              }
            }
            @if (asm.massProps(); as mp) {
              <div class="asm-head">Mass</div>
              <div class="asm-hint">Vol {{ mp.volume | number:'1.0-1' }} mm³@if (mp.centerOfMass) {, CoM ({{ mp.centerOfMass[0] | number:'1.0-1' }}, {{ mp.centerOfMass[1] | number:'1.0-1' }}, {{ mp.centerOfMass[2] | number:'1.0-1' }})}</div>
            }
            @if (asm.regenError()) { <div class="asm-err">{{ asm.regenError() }}</div> }
          }
        </div>

        <!-- Harness properties rail (replaces the feature tree in harness mode) -->
        <div class="feature-tree harness-rail" *ngIf="harnessMode()" data-testid="harness-rail"
             [class.collapsed]="sidebarMode() !== 'full'" [style.width.px]="harnessRailWidth()">
          <app-harness-property-panel
            [harnessData]="hx.harnessData()"
            [selection]="hx.currentSelection()"
            [isLocked]="readonly()"
            [isViewOnly]="!canWrite()"
            (connectorChanged)="hx.onConnectorPropertyChanged($event)"
            (connectionChanged)="hx.onConnectionPropertyChanged($event)"
            (bulkWiresChanged)="hx.onBulkWiresChanged($event)"
            (pinLabelChanged)="hx.onPinLabelChanged($event)"
            (deleteConnector)="hx.onDeleteSelected()"
            (deleteCable)="hx.onDeleteSelected()"
            (deleteComponent)="hx.onDeleteSelected()"
            (componentChanged)="hx.onComponentPropertyChanged($event)"
            (connectorEdited)="hx.onConnectorEdited($event)"
            (cableEdited)="hx.onCableEdited($event)"
            (deleteConnection)="hx.onDeleteSelected()">
          </app-harness-property-panel>
        </div>

        <app-cad-feature-tree-panel
          #partTree
          *ngIf="partMode()"
          [features]="featureTree().features"
          [contextNodes]="contextNodes()"
          (contextMenu)="onContextRowMenu($event)"
          (contextVisibilityToggled)="toggleContextVisible($event)"
          [doc]="doc()"
          [selectableSketches]="mode() === 'pick-extrude-target' || mode() === 'pick-revolve-target' || mode() === 'pick-cut-extrude-target' || mode() === 'pick-cut-revolve-target' || sketchPickSlot() !== null"
          [selectedFeatures]="selectedFeatures()"
          [featureErrors]="mergedFeatureErrors()"
          [selectedSketches]="selectedSketches()"
          [selectedDatums]="selectedDatums()"
          [danglingSketchIds]="missingHostSketchIds()"
          [bodyList]="bodiesForTree()"
          (bodyClicked)="onTreeBodyClicked($event)"
          [hiddenBodyIds]="hiddenBodies()"
          [transparentBodyIds]="transparentBodies()"
          (bodiesTransparencySet)="setBodiesTransparent($event.bodyIds, $event.transparent)"
          [rollbackBeforeIndex]="rollbackBeforeIndex()"
          [rollbackBeforeCreatedAt]="rollbackBeforeCreatedAt()"
          [cosmeticThreadsCount]="cosmeticThreadsTotalCount()"
          [cosmeticThreadsVisible]="cosmeticThreadsVisible()"
          [debugVisible]="debugVisible()"
          [readonly]="readonly()"
          (rollbackChanged)="setRollbackBeforeIndex($event)"
          (rollbackToSketch)="rollBackBeforeSketch($event)"
          (reorderFeature)="onReorderFeature($event)"
          (reorderSketch)="onReorderSketch($event)"
          (sketchSelected)="onTreeSketchSelected($event)"
          (sketchSelect)="onTreeSketchSelect($event)"
          (visibilityToggled)="onDatumVisibilityToggled($event)"
          (actionRequested)="onTreeAction($event)"
          (featureSelect)="onFeatureTreeSelect($event)"
          (datumSelect)="onTreeDatumSelect($event)"
          (bodyVisibilityToggled)="toggleBodyVisibility($event)"
          (bodyIsolated)="onIsolateBodies($event)"
          (bodiesVisibilitySet)="setBodiesVisibility($event.bodyIds, $event.visible)"
          (bodyGroupAction)="onBodyGroupAction($event)"
          (bodyRenamed)="onRenameBody($event)"
          (bodyColorChanged)="onBodyColor($event.bodyIds, $event.color)"
          [bodyGroups]="featureTree().bodyGroups ?? []"
          [folders]="featureTree().treeFolders ?? []"
          (folderAction)="onFolderAction($event)"
          (bodyDeleted)="onDeleteBody($event)"
          class="feature-tree"
          [compact]="sidebarMode() === 'mini'"
          [class.collapsed]="sidebarMode() === 'hidden'"
          [style.width.px]="sidebarMode() === 'hidden' ? 0 : sidebarMode() === 'mini' ? SIDEBAR_MINI_WIDTH : sidebarWidth()">
        </app-cad-feature-tree-panel>
        <!-- Context-row right-click menu (REQ 920 follow-up). -->
        <div class="ctx-anchor" #ctxRowAnchor *ngIf="!assemblyMode()"
             [style.left.px]="ctxRowMenuX()" [style.top.px]="ctxRowMenuY()"
             [matMenuTriggerFor]="ctxRowMenu"></div>
        <mat-menu #ctxRowMenu="matMenu">
          @if (ctxRowAssemblyId(); as aid) {
            @if (inContextAssemblyId() === aid) {
              <button mat-menu-item data-testid="ctxrow-leave" (click)="leaveContext()"><mat-icon>visibility_off</mat-icon> Leave context</button>
            } @else {
              <button mat-menu-item data-testid="ctxrow-edit" (click)="enterContext(aid)"><mat-icon>edit_note</mat-icon> Edit in context</button>
            }
            <button mat-menu-item data-testid="ctxrow-open" (click)="openContextAssembly(aid)"><mat-icon>open_in_new</mat-icon> Open assembly</button>
            @if (canRemoveContext(aid)) {
              <button mat-menu-item data-testid="ctxrow-remove" (click)="removeContext(aid)"><mat-icon>link_off</mat-icon> Remove context</button>
            }
          }
        </mat-menu>
        <!-- Drag the bar to resize the feature-tree sidebar (part mode); the
             button cycles full → minimized → hidden → full (REQ 995). -->
        <div class="sidebar-resize" [class.no-resize]="assemblyMode()"
             (mousedown)="!assemblyMode() && startSidebarResize($event)">
          <button class="sidebar-toggle" type="button" data-testid="sidebar-toggle"
                  (mousedown)="$event.stopPropagation()"
                  (click)="toggleSidebar()"
                  [title]="sidebarMode() === 'full' ? 'Minimize sidebar' : sidebarMode() === 'mini' ? 'Hide sidebar' : 'Show sidebar'">
            <mat-icon>{{ sidebarMode() === 'hidden' ? 'chevron_right' : 'chevron_left' }}</mat-icon>
          </button>
        </div>

        <!-- Sketch properties rail — ONE sidebar shown only while editing a
             sketch (activeSketchId): the host plane/face selection at the top,
             the constraint list below. The host face is highlighted in the
             viewer; a dangling reference reads "Reference face missing". The
             pick button / row-remove start a re-pick. Hidden while a
             PropertyManager tool (Mirror/Fillet/Chamfer) or the entity-props
             panel owns the column. -->
        <div class="sketch-rail"
             *ngIf="activeSketchId() as sid"
             [hidden]="sketchEditor.tool() === 'fillet' || sketchEditor.tool() === 'chamfer' || sketchEntityProps() !== null">
          <cad-selection-list
            label="Sketch Plane"
            headerIcon="dashboard"
            testid="sketch-plane"
            appearance="section"
            [collapsible]="true"
            [collapsed]="sketchPlaneCollapsed()"
            (toggleCollapsed)="toggleRailSection('plane')"
            [rows]="inspectedSketchPlaneRows()"
            [showCount]="false"
            [active]="mode() === 'pick-sketch-host'"
            emptyHint="No reference — pick a plane or face"
            (remove)="changeInspectedSketchHost()"
            (clear)="changeInspectedSketchHost()"
            class="sketch-plane-list"
            [style.flex]="sketchPlaneFlex()">
            <button class="btn panel-flip"
                    data-testid="sketch-plane-pick"
                    [class.active]="mode() === 'pick-sketch-host'"
                    (click)="changeInspectedSketchHost()">
              <mat-icon>swap_horiz</mat-icon>
              {{ mode() === 'pick-sketch-host' ? 'Click a plane or face in the viewer' : 'Change reference plane/face' }}
            </button>
            <button class="btn panel-flip"
                    data-testid="sketch-plane-flip"
                    matTooltip="Reverse the sketch normal (flips the normal-to view side and default extrude direction)"
                    (click)="flipInspectedSketchNormal()">
              <mat-icon>swap_vert</mat-icon>
              Flip normal
            </button>
          </cad-selection-list>
          <!-- Drag to resize the Sketch Plane section against the rest of
               the rail (same interaction as the other section dividers).
               Hidden while the section is collapsed — nothing to resize. -->
          @if (!sketchPlaneCollapsed()) {
            <div class="rail-divider" (mousedown)="startRailResize($event, 'plane')"></div>
          }

          <!-- STANDARD sketch-tool options section — one slot between the
               Sketch Plane section and Dimension/Constraints, with the same
               header chrome (chevron + icon + title) as its neighbors. Any
               sketch tool with options/pickers renders its body here; the
               collapse state is shared across tools (it's "the tool
               section", not per-tool). -->
          @if (railTool(); as rt) {
            <div class="rail-tool-options" [attr.data-testid]="rt.tool + '-sidebar'"
                 [style.flex]="railToolFlex()">
              <header class="collapsible" (click)="toggleRailSection('toolOpts')">
                <mat-icon class="section-chevron">{{ toolOptsCollapsed() ? 'chevron_right' : 'expand_more' }}</mat-icon>
                @if (rt.svgIcon) { <mat-icon [svgIcon]="rt.svgIcon"></mat-icon> }
                @else { <mat-icon>{{ rt.icon }}</mat-icon> }
                <span class="rail-title">{{ rt.label }}</span>
              </header>
              <div class="rail-tool-body" [hidden]="toolOptsCollapsed()">
                @switch (rt.tool) {
                  @case ('circle') {
                    @for (m of circleModes; track m.mode) {
                      <label class="panel-toggle" [attr.data-testid]="'circle-mode-' + m.mode">
                        <input type="radio" name="circle-mode"
                               [checked]="sketchEditor.circleMode() === m.mode"
                               (change)="sketchEditor.setCircleMode(m.mode)" />
                        <span>{{ m.label }}</span>
                      </label>
                    }
                    <p class="rail-tool-hint">{{ circleModeHint() }}</p>
                  }
                  @case ('trim') {
                    <label class="panel-toggle" data-testid="trim-keep-construction">
                      <input type="checkbox"
                             [checked]="sketchEditor.trimKeepConstruction()"
                             (change)="sketchEditor.setTrimOption('keep', $any($event.target).checked)" />
                      <span>Keep trimmed segments as construction</span>
                    </label>
                    <label class="panel-toggle" data-testid="trim-ignore-construction">
                      <input type="checkbox"
                             [checked]="sketchEditor.trimIgnoreConstruction()"
                             (change)="sketchEditor.setTrimOption('ignore', $any($event.target).checked)" />
                      <span>Ignore construction lines (trim only to solid geometry)</span>
                    </label>
                  }
                  @case ('mirror') {
                    <p class="rail-tool-hint">
                      {{ sketchEditor.mirrorStage() === 'pick-axis'
                         ? 'Click a line in the canvas to set the mirror axis.'
                         : 'Click each entity in the canvas to add it — the mirrored result previews live. OK commits.' }}
                    </p>
                    <cad-selection-list
                        label="Mirror axis"
                        headerIcon="straighten"
                        testid="mirror-axis"
                        [rows]="mirrorAxisRows()"
                        [showCount]="false"
                        [active]="sketchEditor.mirrorStage() === 'pick-axis'"
                        emptyHint="Click a line in the canvas"
                        (remove)="sketchEditor.clearMirrorAxis()"
                        (clear)="sketchEditor.clearMirrorAxis()">
                      <button class="btn panel-flip"
                              data-testid="mirror-pick-axis"
                              [class.active]="sketchEditor.mirrorStage() === 'pick-axis'"
                              (click)="sketchEditor.mirrorStage.set('pick-axis')">
                        <mat-icon>touch_app</mat-icon> Pick axis line
                      </button>
                    </cad-selection-list>
                    <cad-selection-list
                        label="Entities to mirror"
                        headerIcon="layers"
                        testid="mirror-entities"
                        [rows]="mirrorEntityRows()"
                        [active]="sketchEditor.mirrorStage() === 'pick-entities'"
                        emptyHint="Pick the axis, then click entities"
                        (remove)="sketchEditor.deselectEntity($event)"
                        (clear)="clearMirrorEntities()">
                      <button class="btn panel-flip"
                              data-testid="mirror-pick-entities"
                              [class.active]="sketchEditor.mirrorStage() === 'pick-entities'"
                              (click)="sketchEditor.mirrorStage.set('pick-entities')">
                        <mat-icon>touch_app</mat-icon> Pick entities
                      </button>
                    </cad-selection-list>
                    <div class="rail-tool-actions">
                      <button class="btn btn-primary"
                              [disabled]="sketchEditor.selected().size === 0 || !sketchEditor.mirrorAxisId()"
                              (click)="sketchEditor.commitMirror()"
                              data-testid="mirror-ok">
                        <mat-icon>check</mat-icon> OK
                      </button>
                      <button class="btn"
                              (click)="sketchEditor.cancelMirror()"
                              data-testid="mirror-cancel">
                        <mat-icon>close</mat-icon> Cancel
                      </button>
                    </div>
                  }
                  @case ('convert-entities') {
                    <label class="panel-toggle" data-testid="convert-construction">
                      <input type="checkbox"
                             [checked]="convertToConstruction()"
                             (change)="setConvertOption('construction', $any($event.target).checked)" />
                      <span>Convert as construction geometry</span>
                    </label>
                    <label class="panel-toggle" data-testid="convert-chain">
                      <input type="checkbox"
                             [checked]="convertChain()"
                             (change)="setConvertOption('chain', $any($event.target).checked)" />
                      <span>Select chained edges (whole connected chain)</span>
                    </label>
                    <p class="panel-hint">Converted geometry is listed in the
                      <strong>Projected Geometry</strong> section below.</p>
                  }
                }
              </div>
            </div>
            <!-- Drag to resize the tool section against the sections below
                 (same interaction as the other rail dividers). -->
            @if (!toolOptsCollapsed()) {
              <div class="rail-divider" (mousedown)="startRailResize($event, 'toolOpts')"></div>
            }
          }

          <!-- REQ 938 — Projected Geometry: every curve in this sketch linked
               to reference geometry by an on-edge external ref. Derived from
               the document, so it is present whether or not Convert Entities
               is armed and survives leaving/re-entering the sketch. -->
          @if (projectedRows().length) {
            <cad-selection-list
                label="Projected Geometry"
                headerIcon="playlist_add_check"
                testid="projected-geometry"
                appearance="section"
                [collapsible]="true"
                [collapsed]="projectedCollapsed()"
                (toggleCollapsed)="toggleRailSection('projected')"
                [rows]="projectedRows()"
                [rowsClickable]="true"
                [selectedId]="singleSelectedSketchEntityId()"
                emptyHint="Nothing projected into this sketch yet"
                (remove)="removeConverted($event)"
                (rowClick)="selectProjected($event)"
                (clear)="clearConverted()"
                class="projected-list"
                [style.flex]="projectedFlex()">
            </cad-selection-list>
            @if (!projectedCollapsed()) {
              <div class="rail-divider" (mousedown)="startRailResize($event, 'projected')"></div>
            }
          }

          <!-- Dimension properties — shown while a dimension is selected
               (label click in the viewer or a dimensional row in the
               constraint list). Value edit routes through the same raw-
               string parser as the inline viewer editor. -->
          @if (selectedDimension(); as sdim) {
            <app-cad-dimension-properties
              class="dim-props"
              [style.flex]="dimPropsFlex()"
              [constraint]="sdim"
              [defaultUnit]="defaultUnit()"
              [readonly]="readonly()"
              [equationExpr]="drivenSketchDimensions()[sdim.id] || null"
              [collapsed]="dimPropsCollapsed()"
              (toggleCollapsed)="toggleRailSection('dim')"
              (commitValue)="onDimensionCommitted($event)"
              (toggleArrows)="onDimensionArrowsToggled($event)"
              (toggleDriven)="onToggleDimensionDriven($event)"
              (switchType)="onDimensionTypeSwitched($event)"
              (closed)="selectedConstraintId.set(null)" />
            <!-- Drag to split the rail between Dimension and Constraints
                 (same interaction as the feature-tree ↔ bodies divider). -->
            @if (!dimPropsCollapsed()) {
              <div class="rail-divider" (mousedown)="startRailResize($event, 'dim')"></div>
            }
          }

          <app-cad-constraint-list
            [constraints]="activeSketchConstraints()"
            [entities]="activeSketchEntities()"
            [defaultUnit]="defaultUnit()"
            [conflictIds]="sketchConflictConstraintIds()"
            [redundantIds]="sketchRedundantConstraintIds()"
            [danglingIds]="sketchDanglingConstraintIds()"
            [selectedId]="selectedConstraintId()"
            [selectedEntityIds]="sketchEditor.selected()"
            [collapsed]="constraintsCollapsed()"
            (toggleCollapsed)="toggleRailSection('constraints')"
            (remove)="onRemoveConstraint(sid, $event)"
            (edit)="onEditConstraint(sid, $event)"
            (select)="onConstraintListSelect($event)"
            class="constraint-list"
            [style.flex]="constraintsCollapsed() ? '0 0 auto' : null">
          </app-cad-constraint-list>
        </div>

        <!-- Assembly: insert-component picker (secondary sidebar, feature-panel UX) -->
        <ng-container *ngIf="assemblyMode() && asm.showPicker()">
          <div class="tool-panel" data-testid="asm-insert-sidebar">
            <h3 class="panel-title">
              <mat-icon>{{ asm.replaceTargetId() ? 'find_replace' : 'add' }}</mat-icon>
              {{ asm.replaceTargetId() ? 'Replace component' : 'Insert component' }}
            </h3>
            <p class="panel-hint">Pick a part with a CAD model to {{ asm.replaceTargetId() ? 'replace the selected component' : 'add to the assembly' }}.</p>
            @if (!asm.replaceTargetId()) {
              <label class="asm-check"><input type="checkbox" [checked]="asm.insertOriginMate()" (change)="asm.insertOriginMate.set($any($event.target).checked)" /> Mate origin to assembly origin</label>
            }
            <input class="panel-input" [ngModel]="asm.partSearch()" (ngModelChange)="asm.partSearch.set($event)" placeholder="Search parts with CAD" />
            <div class="asm-picker-list">
              @for (p of asm.filteredParts(); track p.partID) {
                <button class="asm-row" [class.sel]="asm.pendingInsertPart()?.partID === p.partID" (click)="asm.selectInsertPart(p)">
                  <span class="asm-row-line"><mat-icon>memory</mat-icon> {{ asm.partName(p.partID) }}</span>
                  @if (partThumb(p)) { <img class="asm-part-thumb" [src]="partThumb(p)" alt="" loading="lazy" /> }
                </button>
              }
              @if (asm.filteredParts().length === 0) { <div class="asm-hint">No parts with CAD models.</div> }
            </div>
            @if (asm.pendingInsertPart(); as pending) {
              <div class="panel-field active">
                <div class="field-header"><mat-icon class="field-icon" svgIcon="cad-branch"></mat-icon><span class="field-label">Track branch</span></div>
                <select class="panel-input" [ngModel]="asm.insertBranch()" (ngModelChange)="asm.setInsertBranch($event)">
                  @for (b of asm.insertBranches(); track b) { <option [value]="b">{{ b }}</option> }
                </select>
                <div class="sub-label">Uses the latest of this branch.</div>
                <!-- REQ 1081 — the preview follows the cursor in the viewport. -->
                <div class="sub-label" data-testid="asm-insert-preview-hint">
                  {{ !asm.insertGhost() ? (asm.insertGhostNote() || 'Loading preview…')
                     : asm.insertOriginMate() ? 'Shown mated to the origin — click in the view or Insert to add it.'
                     : 'Click in the view to place it, or Insert to put it at the origin.' }}
                </div>
              </div>
            }
            <div class="panel-actions">
              @if (!asm.replaceTargetId()) {
                <button class="btn btn-primary" [disabled]="!asm.pendingInsertPart()" (click)="asm.confirmInsert()"><mat-icon>check</mat-icon> Insert</button>
              }
              <button class="btn" (click)="asm.togglePicker()"><mat-icon>close</mat-icon> Cancel</button>
            </div>
          </div>
        </ng-container>

        <!-- Assembly: component pattern (secondary sidebar, feature-panel UX) -->
        <ng-container *ngIf="assemblyMode() && asm.patternSeedId()">
          <div class="tool-panel" data-testid="asm-pattern-sidebar">
            <h3 class="panel-title"><mat-icon>apps</mat-icon> Component pattern</h3>
            <p class="panel-hint">Copies {{ asm.instName(asm.patternSeedId()!) }} in a row, around an axis, or across a mirror plane.</p>
            <div class="panel-field active">
              <div class="field-header"><mat-icon class="field-icon">category</mat-icon><span class="field-label">Pattern type</span></div>
              <div class="asm-chips" data-testid="asm-pattern-types">
                <button class="asm-chip" [class.on]="asm.patternKind()==='linear'" (click)="asm.setPatternKind('linear')">Linear</button>
                <button class="asm-chip" [class.on]="asm.patternKind()==='circular'" (click)="asm.setPatternKind('circular')">Circular</button>
                <button class="asm-chip" [class.on]="asm.patternKind()==='mirror'" (click)="asm.setPatternKind('mirror')">Mirror</button>
              </div>
            </div>
            @if (asm.patternKind() === 'linear') {
              <div class="panel-field active">
                <div class="field-header"><mat-icon class="field-icon">tag</mat-icon><span class="field-label">Instances</span></div>
                <input class="panel-input" type="number" min="2" step="1" data-testid="asm-pattern-count" [ngModel]="asm.pCount()" (ngModelChange)="asm.pCount.set(+$event)" />
              </div>
              <div class="panel-field active">
                <div class="field-header"><mat-icon class="field-icon">straighten</mat-icon><span class="field-label">Spacing (mm)</span></div>
                <div class="sub-row"><span class="sub-label">X</span><input class="panel-input" type="number" data-testid="asm-pattern-dx" [ngModel]="asm.pSpacing()[0]" (ngModelChange)="asm.pSpacing.set([+$event, asm.pSpacing()[1], asm.pSpacing()[2]])" /></div>
                <div class="sub-row"><span class="sub-label">Y</span><input class="panel-input" type="number" data-testid="asm-pattern-dy" [ngModel]="asm.pSpacing()[1]" (ngModelChange)="asm.pSpacing.set([asm.pSpacing()[0], +$event, asm.pSpacing()[2]])" /></div>
                <div class="sub-row"><span class="sub-label">Z</span><input class="panel-input" type="number" data-testid="asm-pattern-dz" [ngModel]="asm.pSpacing()[2]" (ngModelChange)="asm.pSpacing.set([asm.pSpacing()[0], asm.pSpacing()[1], +$event])" /></div>
              </div>
            } @else if (asm.patternKind() === 'circular') {
              <cad-selection-list style="cursor:pointer" (click)="asm.patternPick.set('axis')"
                  label="Rotation axis" headerIcon="rotate_right" testid="asm-pattern-axis"
                  [rows]="asmPatternAxisRows()" [showCount]="false" [active]="asm.patternPick() === 'axis'"
                  [emptyHint]="asm.patternPick() === 'axis' ? 'Click a datum axis or a cylindrical face, in the viewer or tree' : 'Not selected'"
                  (remove)="asm.pAxisRef.set(null); asm.patternPick.set('axis')" (clear)="asm.pAxisRef.set(null); asm.patternPick.set('axis')">
              </cad-selection-list>
              <div class="panel-field active">
                <div class="field-header"><mat-icon class="field-icon">tag</mat-icon><span class="field-label">Instances</span></div>
                <input class="panel-input" type="number" min="2" step="1" data-testid="asm-pattern-count" [ngModel]="asm.pCount()" (ngModelChange)="asm.pCount.set(+$event)" />
              </div>
              <div class="panel-field active">
                <div class="field-header"><mat-icon class="field-icon">rotate_right</mat-icon><span class="field-label">Angle between (°)</span></div>
                <input class="panel-input" type="number" data-testid="asm-pattern-angle" [ngModel]="asm.pAngle()" (ngModelChange)="asm.pAngle.set(+$event)" />
              </div>
            } @else {
              <cad-selection-list style="cursor:pointer" (click)="asm.patternPick.set('plane')"
                  label="Mirror plane" headerIcon="filter_none" testid="asm-pattern-plane"
                  [rows]="asmPatternPlaneRows()" [showCount]="false" [active]="asm.patternPick() === 'plane'"
                  [emptyHint]="asm.patternPick() === 'plane' ? 'Click a datum plane or a flat face, in the viewer or tree' : 'Not selected'"
                  (remove)="asm.pPlaneRef.set(null); asm.patternPick.set('plane')" (clear)="asm.pPlaneRef.set(null); asm.patternPick.set('plane')">
              </cad-selection-list>
            }
            <div class="panel-actions">
              <button class="btn btn-primary" data-testid="asm-pattern-ok" [disabled]="!asm.canCreatePattern()" (click)="asm.createPattern()"><mat-icon>check</mat-icon> OK</button>
              <button class="btn" (click)="asm.cancelPattern()"><mat-icon>close</mat-icon> Cancel</button>
            </div>
          </div>
        </ng-container>

        <!-- Assembly: mate creation (secondary sidebar, feature-panel UX) -->
        <ng-container *ngIf="assemblyMode() && asm.mateActive()">
          <div class="tool-panel" data-testid="asm-mate-sidebar">
            <h3 class="panel-title"><mat-icon>link</mat-icon> {{ asm.editingMate() ? 'Edit mate' : 'Mate' }}</h3>
            <p class="panel-hint">{{ asm.matePrompt() }}</p>
            <!-- REQ 1000 — every type up front; unavailable ones disable as
                 references are picked. Choosing one limits further picks. -->
            <div class="panel-field active">
              <div class="field-header"><mat-icon class="field-icon">link</mat-icon><span class="field-label">Mate type</span></div>
              <div class="asm-chips" data-testid="asm-mate-types">
                @for (t of asm.mateTypes; track t) {
                  <button class="asm-chip" [class.on]="asm.selectedMateType() === t" [disabled]="!asm.typeAvailable(t)" (click)="asm.selectMateType(t)">{{ t }}</button>
                }
              </div>
            </div>
            <!-- Click a slot to re-pick that reference (works for new + edit). -->
            <cad-selection-list style="cursor:pointer" (click)="asm.repickFace('a')"
                label="First reference" headerIcon="filter_1" testid="asm-mate-face-a"
                [rows]="asm.mateRowsA()" [showCount]="false" [active]="asm.matePickStage() === 'a'"
                [emptyHint]="asm.matePickStage() === 'a' ? 'Click a face, or a datum in the viewer or tree' : 'Not selected'"
                (remove)="asm.clearFace('a')" (clear)="asm.clearFace('a')">
            </cad-selection-list>
            <cad-selection-list style="cursor:pointer" (click)="asm.repickFace('b')"
                label="Second reference" headerIcon="filter_2" testid="asm-mate-face-b"
                [rows]="asm.mateRowsB()" [showCount]="false" [active]="asm.matePickStage() === 'b'"
                [emptyHint]="asm.matePickStage() === 'b' ? 'Click a face, or a datum in the viewer or tree' : 'Not selected'"
                (remove)="asm.clearFace('b')" (clear)="asm.clearFace('b')">
            </cad-selection-list>
            @if (asm.selectedMateType()) {
              <div class="panel-field active">
                @if (asm.needsMateValue()) {
                  <div class="sub-row">
                    <span class="sub-label">Value (mm/°)</span>
                    <input class="panel-input" type="number" [ngModel]="asm.mateValue()" (ngModelChange)="asm.mateValue.set(+$event)" />
                  </div>
                }
                @if (asm.needsMateFlip()) {
                  <label class="asm-check"><input type="checkbox" [checked]="asm.mateFlip()" (change)="asm.mateFlip.set($any($event.target).checked)" /> Flip normal</label>
                }
                <!-- REQ 998 — origin pair: align the second component's axes. -->
                @if (asm.showFrame()) {
                  <label class="asm-check"><input type="checkbox" data-testid="asm-mate-align-axes" [checked]="asm.alignAxes()" (change)="asm.alignAxes.set($any($event.target).checked)" /> Align axes</label>
                  @if (asm.alignAxes()) {
                    <div class="sub-row">
                      <span class="sub-label">Second X →</span>
                      <select class="panel-input" data-testid="asm-mate-frame-x" [ngModel]="asm.frameX()" (ngModelChange)="asm.setFrameX($event)">
                        @for (ax of FRAME_AXES; track ax) { <option [value]="ax">First {{ ax }}</option> }
                      </select>
                    </div>
                    <div class="sub-row">
                      <span class="sub-label">Second Y →</span>
                      <select class="panel-input" data-testid="asm-mate-frame-y" [ngModel]="asm.frameY()" (ngModelChange)="asm.frameY.set($event)">
                        @for (ax of asm.frameYChoices(); track ax) { <option [value]="ax">First {{ ax }}</option> }
                      </select>
                    </div>
                  }
                }
              </div>
            }
            <div class="panel-actions">
              <button class="btn btn-primary" [disabled]="!asm.canCreateMate()" (click)="asm.confirmMate()"><mat-icon>check</mat-icon> OK</button>
              <button class="btn" (click)="asm.cancelMate()"><mat-icon>close</mat-icon> Cancel</button>
            </div>
          </div>
        </ng-container>

        <!-- Assembly: choose which branch a component instance tracks (REQ 788) -->
        <ng-container *ngIf="assemblyMode() && asm.trackBranchInst() as tbi">
          <div class="tool-panel" data-testid="asm-track-branch">
            <h3 class="panel-title"><mat-icon svgIcon="cad-branch"></mat-icon> Track branch</h3>
            <p class="panel-hint">{{ asm.partName(tbi.partID) }} follows the latest state of the chosen branch.</p>
            <div class="panel-field active">
              <div class="field-header"><mat-icon class="field-icon" svgIcon="cad-branch"></mat-icon><span class="field-label">Branch</span></div>
              <div class="asm-chips">
                @for (b of asm.trackBranches(); track b) {
                  <button class="asm-chip" [class.on]="(tbi.ref?.branch || 'main') === b" (click)="asm.setTrackedBranch(b)">{{ b }}</button>
                }
              </div>
            </div>
            <div class="panel-actions">
              <button class="btn" (click)="asm.cancelTrackBranch()"><mat-icon>close</mat-icon> Cancel</button>
            </div>
          </div>
        </ng-container>

        <!-- Per-instance child-part configuration (REQ: configurations) -->
        <ng-container *ngIf="assemblyMode() && asm.configInst() as cfi">
          <div class="tool-panel" data-testid="asm-instance-config">
            <h3 class="panel-title"><mat-icon>tune</mat-icon> Configuration</h3>
            <p class="panel-hint">{{ asm.partName(cfi.partID) }} resolves at the chosen configuration of the child part.</p>
            <div class="panel-field active">
              <div class="field-header"><mat-icon class="field-icon">tune</mat-icon><span class="field-label">Configuration</span></div>
              <div class="asm-chips">
                <button class="asm-chip" [class.on]="!cfi.configurationId" (click)="asm.setInstanceConfiguration('')">Active (default)</button>
                @for (c of asm.configOptions(); track c.id) {
                  <button class="asm-chip" [class.on]="cfi.configurationId === c.id" (click)="asm.setInstanceConfiguration(c.id)">{{ c.name }}</button>
                }
              </div>
              <p class="panel-hint" *ngIf="asm.configOptions().length === 0">This part has no configurations yet — define them in the part editor.</p>
            </div>
            <div class="panel-actions">
              <button class="btn" (click)="asm.cancelInstanceConfig()"><mat-icon>close</mat-icon> Cancel</button>
            </div>
          </div>
        </ng-container>


        <!-- REQ Batch 6 — Sketch entity properties panel. Shows
             editable fields for the selected text / picture /
             equation entity. Lives in the same column as the
             constraint list and replaces it while editing. -->
        <ng-container *ngIf="sketchEntityProps() as props">
          <div class="tool-panel" data-testid="sketch-entity-props">
            <h3 class="panel-title">
              <mat-icon>{{ props.kind === 'text' ? 'text_fields' : props.kind === 'picture' ? 'image' : 'functions' }}</mat-icon>
              {{ props.kind === 'text' ? 'Text' : props.kind === 'picture' ? 'Picture' : 'Equation Curve' }}
            </h3>

            <ng-container *ngIf="props.kind === 'text'">
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">title</mat-icon>
                  <span class="field-label">Text</span>
                </div>
                <input class="panel-input"
                       data-testid="text-prop-text"
                       [value]="props.text"
                       (input)="onSketchTextEdit(props.id, 'text', $any($event.target).value)" />
                <p class="panel-hint" style="margin: 4px 0 0;">
                  Use <code>{{ '#{name}' }}</code> for equations. Live: <em>{{ resolveTextPreview(props.text) }}</em>
                </p>
                <p class="panel-hint" style="margin: 4px 0 0;">
                  Size is set by the construction box — dimension a side via Smart Dim to fix the text size.
                </p>
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">format_align_left</mat-icon>
                  <span class="field-label">Alignment</span>
                </div>
                <div style="display: flex; gap: 4px;">
                  <button class="btn"
                          data-testid="text-prop-justify-left"
                          [class.active]="(props.justify ?? 'left') === 'left'"
                          (click)="onSketchTextEdit(props.id, 'justify', 'left')">
                    <mat-icon>format_align_left</mat-icon>
                  </button>
                  <button class="btn"
                          data-testid="text-prop-justify-center"
                          [class.active]="props.justify === 'center'"
                          (click)="onSketchTextEdit(props.id, 'justify', 'center')">
                    <mat-icon>format_align_center</mat-icon>
                  </button>
                  <button class="btn"
                          data-testid="text-prop-justify-right"
                          [class.active]="props.justify === 'right'"
                          (click)="onSketchTextEdit(props.id, 'justify', 'right')">
                    <mat-icon>format_align_right</mat-icon>
                  </button>
                </div>
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">font_download</mat-icon>
                  <span class="field-label">Font</span>
                </div>
                <select class="text-input" style="width: 100%;"
                        data-testid="text-prop-font"
                        [value]="props.font ?? 'outline'"
                        (change)="onSketchTextEdit(props.id, 'font', $any($event.target).value)">
                  <option value="outline">Outline (extrudable)</option>
                  <option value="singleLine">Single line (engraving)</option>
                </select>
                <p class="panel-hint" *ngIf="props.font === 'singleLine'" style="margin: 4px 0 0;">
                  Single-stroke engraving font — open strokes for V-carve / engraving. Not a closed region, so it won't extrude into a solid.
                </p>
              </div>
              <!-- REQ 1048 — Roboto Bold / Italic faces (outline font only). -->
              <div class="panel-field" *ngIf="props.font !== 'singleLine'">
                <div class="field-header">
                  <mat-icon class="field-icon">text_format</mat-icon>
                  <span class="field-label">Style</span>
                </div>
                <div style="display: flex; gap: 4px;">
                  <button class="btn"
                          data-testid="text-prop-bold"
                          [class.active]="!!props.bold"
                          matTooltip="Bold"
                          (click)="onSketchTextEdit(props.id, 'bold', props.bold ? 0 : 1)">
                    <mat-icon>format_bold</mat-icon>
                  </button>
                  <button class="btn"
                          data-testid="text-prop-italic"
                          [class.active]="!!props.italic"
                          matTooltip="Italic"
                          (click)="onSketchTextEdit(props.id, 'italic', props.italic ? 0 : 1)">
                    <mat-icon>format_italic</mat-icon>
                  </button>
                </div>
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">flip</mat-icon>
                  <span class="field-label">Orientation</span>
                </div>
                <div style="display: flex; gap: 4px; align-items: center;">
                  <button class="btn"
                          data-testid="text-prop-mirror"
                          [class.active]="!!props.mirror"
                          matTooltip="Mirror horizontally"
                          (click)="onSketchTextEdit(props.id, 'mirror', props.mirror ? 0 : 1)">
                    <mat-icon>flip</mat-icon>
                  </button>
                  <button class="btn"
                          data-testid="text-prop-rotate"
                          matTooltip="Rotate 90°"
                          (click)="onSketchTextEdit(props.id, 'rotation', (((props.rotation ?? 0) + 90) % 360))">
                    <mat-icon>rotate_right</mat-icon>
                  </button>
                  <input type="number" class="text-input" step="15" style="width: 70px;"
                         data-testid="text-prop-rotation"
                         [value]="props.rotation ?? 0"
                         (input)="onSketchTextEdit(props.id, 'rotation', $any($event.target).valueAsNumber)" />
                  <span class="panel-hint" style="margin: 0;">deg</span>
                </div>
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">key</mat-icon>
                  <span class="field-label">Available variables</span>
                </div>
                <p class="panel-hint" style="margin: 0; font-family: monospace; line-height: 1.5;">
                  <span *ngFor="let kv of textVariableEntries(); last as last">{{ '#{' + kv.name + '}' }} = {{ kv.value || '—' }}<span *ngIf="!last">, </span></span>
                </p>
              </div>
            </ng-container>

            <ng-container *ngIf="props.kind === 'picture'">
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">straighten</mat-icon>
                  <span class="field-label">Width (mm)</span>
                </div>
                <input type="number" min="0.1" step="0.5" class="panel-input"
                       data-testid="picture-prop-width"
                       [value]="props.width"
                       (input)="onSketchPictureEdit(props.id, 'width', +$any($event.target).value)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">height</mat-icon>
                  <span class="field-label">Height (mm)</span>
                </div>
                <input type="number" min="0.1" step="0.5" class="panel-input"
                       data-testid="picture-prop-height"
                       [value]="props.height"
                       (input)="onSketchPictureEdit(props.id, 'height', +$any($event.target).value)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">rotate_right</mat-icon>
                  <span class="field-label">Rotation (deg)</span>
                </div>
                <input type="number" step="1" class="panel-input"
                       data-testid="picture-prop-rotation"
                       [value]="props.rotation * 180 / 3.141592653589793"
                       (input)="onSketchPictureEdit(props.id, 'rotation', (+$any($event.target).value) * 3.141592653589793 / 180)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">opacity</mat-icon>
                  <span class="field-label">Opacity</span>
                </div>
                <input type="number" min="0" max="1" step="0.05" class="panel-input"
                       data-testid="picture-prop-opacity"
                       [value]="props.opacity"
                       (input)="onSketchPictureEdit(props.id, 'opacity', +$any($event.target).value)" />
              </div>
            </ng-container>

            <ng-container *ngIf="props.kind === 'equation'">
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">functions</mat-icon>
                  <span class="field-label">x(t)</span>
                </div>
                <input class="panel-input"
                       data-testid="eq-prop-xexpr"
                       [value]="props.xExpr"
                       (input)="onSketchEquationEdit(props.id, 'xExpr', $any($event.target).value)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">functions</mat-icon>
                  <span class="field-label">y(t)</span>
                </div>
                <input class="panel-input"
                       data-testid="eq-prop-yexpr"
                       [value]="props.yExpr"
                       (input)="onSketchEquationEdit(props.id, 'yExpr', $any($event.target).value)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">first_page</mat-icon>
                  <span class="field-label">t min</span>
                </div>
                <input type="number" step="0.1" class="panel-input"
                       data-testid="eq-prop-tmin"
                       [value]="props.tMin"
                       (input)="onSketchEquationEdit(props.id, 'tMin', +$any($event.target).value)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">last_page</mat-icon>
                  <span class="field-label">t max</span>
                </div>
                <input type="number" step="0.1" class="panel-input"
                       data-testid="eq-prop-tmax"
                       [value]="props.tMax"
                       (input)="onSketchEquationEdit(props.id, 'tMax', +$any($event.target).value)" />
              </div>
              <div class="panel-field">
                <div class="field-header">
                  <mat-icon class="field-icon">density_medium</mat-icon>
                  <span class="field-label">Samples</span>
                </div>
                <input type="number" min="8" max="2000" step="10" class="panel-input"
                       data-testid="eq-prop-samples"
                       [value]="props.samples"
                       (input)="onSketchEquationEdit(props.id, 'samples', +$any($event.target).value)" />
              </div>
            </ng-container>
          </div>
        </ng-container>

        <!-- Mirror PropertyManager — same column as the constraint list,
             rendered only while the Mirror tool is active. State + commit/
             cancel methods live on the sketch-editor, wired in via the
             #sketchEditor template ref. -->
        <!-- Fillet PropertyManager — radius input + corner list. Each click
             on a corner toggles it in the list; OK runs filletLines on every
             corner with the current radius. -->
        <ng-container *ngIf="activeSketchId() && sketchEditor.tool() === 'fillet'">
          <div class="tool-panel" data-testid="fillet-sidebar">
            <h3 class="panel-title">
              <mat-icon>rounded_corner</mat-icon> Fillet
            </h3>
            <p class="panel-hint">
              Set the radius below, then click each corner in the canvas to add it. Click X to remove. OK applies the fillet to every corner with the same radius.
            </p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">straighten</mat-icon>
                <span class="field-label">Radius</span>
              </div>
              <input class="panel-input"
                     type="number" min="0.01" step="0.5"
                     data-testid="fillet-radius-input"
                     [value]="sketchEditor.filletRadius() ?? 5"
                     (input)="setSketchToolNumber(sketchEditor.filletRadius, $any($event.target).value)" />
            </div>

            <cad-selection-list
                label="Corners to fillet"
                headerIcon="layers"
                testid="fillet-corners"
                [rows]="filletCornerRows()"
                [active]="true"
                emptyHint="Click corner points in the canvas"
                (remove)="sketchEditor.removeFilletCorner($event)"
                (clear)="clearFilletCorners()">
            </cad-selection-list>

            <label class="panel-toggle" data-testid="fillet-keep-construction">
              <input type="checkbox"
                     [checked]="sketchEditor.filletKeepConstruction()"
                     (change)="sketchEditor.filletKeepConstruction.set($any($event.target).checked)" />
              <span>Keep removed segments as construction</span>
            </label>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="filletCornersArray().length === 0"
                      (click)="sketchEditor.commitFillet()"
                      data-testid="fillet-ok">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="sketchEditor.cancelFillet()"
                      data-testid="fillet-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Chamfer PropertyManager — same shape as Fillet but with a
             distance input. OK runs chamferLines on every queued corner. -->
        <ng-container *ngIf="activeSketchId() && sketchEditor.tool() === 'chamfer'">
          <div class="tool-panel" data-testid="chamfer-sidebar">
            <h3 class="panel-title">
              <mat-icon>crop_din</mat-icon> Chamfer
            </h3>
            <p class="panel-hint">
              Set the distance below, then click each corner to add it. OK applies the chamfer to every corner.
            </p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Mode</span>
              </div>
              <select class="panel-input"
                      data-testid="chamfer-mode"
                      [value]="sketchEditor.chamferModeKind()"
                      (change)="sketchEditor.chamferModeKind.set($any($event.target).value)">
                <option value="equal">Equal distance</option>
                <option value="dist-dist">Distance / Distance</option>
                <option value="dist-angle">Distance / Angle</option>
              </select>
            </div>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">
                  {{ sketchEditor.chamferModeKind() === 'dist-dist' ? 'swap_vert' : 'straighten' }}
                </mat-icon>
                <span class="field-label">
                  {{ sketchEditor.chamferModeKind() === 'dist-dist' ? 'Vertical' : 'Distance' }}
                </span>
              </div>
              <input class="panel-input"
                     type="number" min="0.01" step="0.5"
                     data-testid="chamfer-distance-input"
                     [value]="sketchEditor.chamferDistance() ?? 5"
                     (input)="setSketchToolNumber(sketchEditor.chamferDistance, $any($event.target).value)" />
            </div>

            <div class="panel-field active" *ngIf="sketchEditor.chamferModeKind() === 'dist-dist'">
              <div class="field-header">
                <mat-icon class="field-icon">swap_horiz</mat-icon>
                <span class="field-label">Horizontal</span>
              </div>
              <input class="panel-input"
                     type="number" min="0.01" step="0.5"
                     data-testid="chamfer-distance2-input"
                     [value]="sketchEditor.chamferDistance2() ?? 5"
                     (input)="setSketchToolNumber(sketchEditor.chamferDistance2, $any($event.target).value)" />
            </div>

            <div class="panel-field active" *ngIf="sketchEditor.chamferModeKind() === 'dist-angle'">
              <div class="field-header">
                <mat-icon class="field-icon">rotate_right</mat-icon>
                <span class="field-label">Angle (°)</span>
              </div>
              <input class="panel-input"
                     type="number" min="1" max="179" step="1"
                     data-testid="chamfer-angle-input"
                     [value]="sketchEditor.chamferAngleDeg() ?? 45"
                     (input)="setSketchToolNumber(sketchEditor.chamferAngleDeg, $any($event.target).value)" />
              <button class="btn panel-flip"
                      data-testid="chamfer-flip"
                      (click)="sketchEditor.chamferPrimaryLine.set(sketchEditor.chamferPrimaryLine() === 1 ? 2 : 1)">
                <mat-icon>swap_horiz</mat-icon>
                Flip reference (currently line {{ sketchEditor.chamferPrimaryLine() }})
              </button>
            </div>

            <cad-selection-list
                label="Corners to chamfer"
                headerIcon="layers"
                testid="chamfer-corners"
                [rows]="chamferCornerRows()"
                [active]="true"
                emptyHint="Click corner points in the canvas"
                (remove)="sketchEditor.removeChamferCorner($event)"
                (clear)="clearChamferCorners()">
            </cad-selection-list>

            <label class="panel-toggle" data-testid="chamfer-keep-construction">
              <input type="checkbox"
                     [checked]="sketchEditor.chamferKeepConstruction()"
                     (change)="sketchEditor.chamferKeepConstruction.set($any($event.target).checked)" />
              <span>Keep removed segments as construction</span>
            </label>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="chamferCornersArray().length === 0"
                      (click)="sketchEditor.commitChamfer()"
                      data-testid="chamfer-ok">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="sketchEditor.cancelChamfer()"
                      data-testid="chamfer-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Offset PropertyManager — distance + multi-select queue +
             auto-chain toggle. Each click in the canvas toggles a curve
             in the queue; OK applies offsetCurve to every member. -->
        <ng-container *ngIf="activeSketchId() && sketchEditor.tool() === 'offset'">
          <div class="tool-panel" data-testid="offset-sidebar">
            <h3 class="panel-title">
              <mat-icon svgIcon="cad-offset"></mat-icon> Offset
            </h3>
            <p class="panel-hint">
              Set the distance, then click curves to add them to the queue. Click again on the same side of a curve to toggle it off. OK offsets every queued curve in one commit.
            </p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon" svgIcon="cad-horizontal-distance"></mat-icon>
                <span class="field-label">Distance</span>
              </div>
              <input class="panel-input"
                     type="number" min="0.01" step="0.5"
                     data-testid="offset-distance-input"
                     [value]="sketchEditor.offsetDistance()"
                     (input)="setSketchToolNumber(sketchEditor.offsetDistance, $any($event.target).value)" />
            </div>

            <label class="panel-toggle" data-testid="offset-chain-mode">
              <input type="checkbox"
                     [checked]="sketchEditor.offsetChainMode()"
                     (change)="sketchEditor.offsetChainMode.set($any($event.target).checked)" />
              <span>Auto-chain: pull in connected curves on click</span>
            </label>

            <label class="panel-toggle" data-testid="offset-both-directions">
              <input type="checkbox"
                     [checked]="sketchEditor.offsetBothDirections()"
                     (change)="sketchEditor.offsetBothDirections.set($any($event.target).checked)" />
              <span>Both directions: offset each curve to both sides</span>
            </label>

            <label class="panel-toggle" data-testid="offset-fill-corners">
              <input type="checkbox"
                     [checked]="sketchEditor.offsetFillCorners()"
                     (change)="sketchEditor.offsetFillCorners.set($any($event.target).checked)" />
              <span>Fill convex corners with an arc (SolidWorks default)</span>
            </label>

            <label class="panel-toggle" data-testid="offset-keep-construction">
              <input type="checkbox"
                     [checked]="sketchEditor.offsetKeepConstruction()"
                     (change)="sketchEditor.offsetKeepConstruction.set($any($event.target).checked)" />
              <span>Keep originals as construction</span>
            </label>

            <cad-selection-list
                label="Curves to offset"
                headerIcon="layers"
                testid="offset-curve"
                [rows]="offsetCurveRows()"
                [active]="true"
                emptyHint="Click curves in the canvas (the click side decides which way to offset)"
                (remove)="sketchEditor.removeOffsetSelection($event)"
                (rowAction)="sketchEditor.flipOffsetSelectionSide($event)"
                (clear)="clearOffsetSelections()">
            </cad-selection-list>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="offsetSelectionsArray().length === 0 || sketchEditor.offsetDistance() <= 0"
                      (click)="sketchEditor.commitOffset()"
                      data-testid="offset-ok">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      [disabled]="offsetSelectionsArray().length === 0"
                      (click)="sketchEditor.flipOffsetSide()"
                      data-testid="offset-flip"
                      matTooltip="Flip the offset to the opposite side of every queued curve">
                <mat-icon>swap_horiz</mat-icon> Flip
              </button>
              <button class="btn"
                      (click)="sketchEditor.cancelOffset()"
                      data-testid="offset-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Extrude PropertyManager — opens when the Extrude ribbon button
             is clicked with a sketch selected (or after the "pick-extrude-
             target" mode lands on a sketch). Inputs mirror the previous
             MatDialog: distance, direction flip, loop selection. -->
        <!-- REQ 1029 — feature scope for multi-body parts: which bodies an
             additive feature merges with, or which bodies a cut/hole removes
             material from. Shared by Extrude, Revolve, Sweep, Loft and Hole. -->
        <ng-template #bodyScopeTpl>
          <ng-container *ngIf="showScope()">
            <ng-container *ngIf="scopeKind() === 'cut'">
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">deployed_code</mat-icon>
                  <span class="field-label">Feature scope</span>
                </div>
                <label class="loop-toggle">
                  <input type="checkbox" data-testid="scope-all-bodies"
                         [checked]="scopeAllBodies()"
                         (change)="setScopeAllBodies($any($event.target).checked)" />
                  <span>{{ scopeAllBodies() ? 'All bodies' : 'Selected bodies only' }}</span>
                </label>
              </div>
            </ng-container>
            <cad-selection-list *ngIf="scopeKind() === 'cut' ? !scopeAllBodies() : scopeMergeOn()"
                style="cursor:pointer" (click)="beginScopePick()"
                [label]="scopeKind() === 'cut' ? 'Bodies affected' : 'Merge with bodies'"
                headerIcon="deployed_code" testid="scope-bodies"
                [rows]="scopeRows()" [active]="scopePicking()"
                [emptyHint]="scopePicking() ? 'Click a face of a body, or a body in the tree' : 'Click here, then a body'"
                (remove)="removeScopeBody($event)" (clear)="scopeBodyIds.set([])">
            </cad-selection-list>
          </ng-container>
        </ng-template>

        <ng-container *ngIf="extrudeSidebar() as ctx">
          <div class="tool-panel" data-testid="extrude-sidebar"
               (keyup.enter)="onExtrudeSidebarEnter()">
            <h3 class="panel-title">
              <mat-icon>{{ ctx.mode === 'cutExtrude' ? 'vertical_align_bottom' : 'arrow_upward' }}</mat-icon>
              {{ ctx.editingFeatureId
                  ? (ctx.mode === 'cutExtrude' ? 'Edit Cut' : 'Edit Extrude')
                  : (ctx.mode === 'cutExtrude' ? 'Cut Extrude' : 'Extrude') }}
            </h3>
            <!-- Boss vs Cut toggle. Cut needs an existing body to subtract from
                 (unless we're editing a feature that's already a cut). -->
            <div class="mode-toggle" data-testid="extrude-mode-toggle">
              <button type="button" class="mt-btn" [class.on]="ctx.mode !== 'cutExtrude'"
                      data-testid="extrude-mode-boss" (click)="setExtrudeSidebarMode('extrude')">
                <mat-icon svgIcon="cad-extrude"></mat-icon> Boss
              </button>
              <button type="button" class="mt-btn" [class.on]="ctx.mode === 'cutExtrude'"
                      data-testid="extrude-mode-cut"
                      [disabled]="!hasAdditiveBody() && ctx.mode !== 'cutExtrude'"
                      [matTooltip]="(!hasAdditiveBody() && ctx.mode !== 'cutExtrude') ? 'Needs an existing body to cut from' : ''"
                      (click)="setExtrudeSidebarMode('cutExtrude')">
                <mat-icon svgIcon="cad-cut-extrude"></mat-icon> Cut
              </button>
            </div>
            <p class="panel-hint">
              Pick the end condition. {{ ctx.regionCount > 1 ? 'Choose which closed regions in the sketch to extrude.' : '' }}
            </p>

            <!-- Group: Start condition.
                 Default 'sketchPlane' keeps the historical behaviour;
                 'offset' shifts the profile along the plane normal by a
                 typed distance before extruding; 'upToVertex'/'upToSurface'
                 are typed but kernel-resolved later. -->
            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">flag</mat-icon>
                <span class="field-label">Start condition</span>
              </div>
              <div class="sub-row">
                <span class="sub-label">Start from</span>
                <select class="panel-input"
                        data-testid="extrude-start-condition"
                        [value]="extrudeStartKind()"
                        (change)="setExtrudeStartKind($any($event.target).value)">
                  <option value="sketchPlane">Sketch plane</option>
                  <option value="offset">Offset from sketch plane</option>
                  <option value="upToVertex">From vertex</option>
                  <option value="upToSurface">From surface</option>
                  <option value="offsetFromSurface">Offset from face</option>
                </select>
              </div>
              <div class="sub-row" *ngIf="extrudeStartKind() === 'offset'">
                <span class="sub-label">Offset distance</span>
                <div class="input-with-flip">
                  <app-dim-input
                    testid="extrude-start-offset"
                    ariaLabel="Extrude start offset"
                    [unit]="defaultUnit()"
                    [value]="extrudeStartOffset()"
                    [expression]="extrudeStartOffsetExpression()"
                    [equationValues]="equationValues()"
                    (valueChange)="setStartOffsetMagnitude($event)"
                    (expressionChange)="extrudeStartOffsetExpression.set($event)" />
                  <button class="btn flip-square"
                          data-testid="extrude-start-offset-flip"
                          [matTooltip]="extrudeStartOffsetFlipped() ? 'Reverse (currently against normal)' : 'Along normal'"
                          (click)="extrudeStartOffsetFlipped.set(!extrudeStartOffsetFlipped())">
                    <mat-icon>{{ extrudeStartOffsetFlipped() ? 'south' : 'north' }}</mat-icon>
                  </button>
                </div>
              </div>
              <cad-selection-list *ngIf="extrudeStartKind() === 'upToVertex'" style="cursor:pointer"
                  (click)="beginVertexPick('start')"
                  label="Start vertex" headerIcon="place" testid="extrude-start-pick-vertex"
                  [rows]="extrudeStartRows()" [showCount]="false"
                  [active]="vertexPickMode() && extrudePickTarget() === 'start'"
                  [emptyHint]="vertexPickMode() && extrudePickTarget() === 'start' ? 'Click a vertex in the viewer' : 'Click here, then a vertex'"
                  (remove)="clearExtrudeStartPick()" (clear)="clearExtrudeStartPick()">
              </cad-selection-list>
              <cad-selection-list *ngIf="extrudeStartKind() === 'upToSurface' || extrudeStartKind() === 'offsetFromSurface'" style="cursor:pointer"
                  (click)="beginFacePick('start')"
                  [label]="extrudeStartKind() === 'upToSurface' ? 'Start face' : 'Reference face'" headerIcon="crop_square"
                  [testid]="extrudeStartKind() === 'upToSurface' ? 'extrude-start-pick-face' : 'extrude-start-pick-offset-face'"
                  [rows]="extrudeStartRows()" [showCount]="false"
                  [active]="facePickMode() && extrudePickTarget() === 'start'"
                  [emptyHint]="facePickMode() && extrudePickTarget() === 'start' ? 'Click a face in the viewer' : 'Click here, then a face'"
                  (remove)="clearExtrudeStartPick()" (clear)="clearExtrudeStartPick()">
              </cad-selection-list>
              <div class="sub-row" *ngIf="extrudeStartKind() === 'offsetFromSurface'">
                <span class="sub-label">Offset distance</span>
                <div class="input-with-flip">
                  <app-dim-input
                    testid="extrude-start-offset-face-distance"
                    ariaLabel="Extrude start offset from face"
                    [unit]="defaultUnit()"
                    [value]="extrudeStartOffsetFromFaceDistance()"
                    [expression]="extrudeStartOffsetFromFaceExpression()"
                    [equationValues]="equationValues()"
                    (valueChange)="setStartOffsetFromFaceMagnitude($event)"
                    (expressionChange)="extrudeStartOffsetFromFaceExpression.set($event)" />
                  <button class="btn flip-square"
                          data-testid="extrude-start-offset-face-flip"
                          [matTooltip]="extrudeStartOffsetFromFaceFlipped() ? 'Reverse (currently against face normal)' : 'Along face normal'"
                          (click)="extrudeStartOffsetFromFaceFlipped.set(!extrudeStartOffsetFromFaceFlipped())">
                    <mat-icon>{{ extrudeStartOffsetFromFaceFlipped() ? 'south' : 'north' }}</mat-icon>
                  </button>
                </div>
              </div>
            </div>

            <!-- Group: Direction 1. End condition + flip + the
                 condition-specific value (distance, target vertex,
                 target face) all live here. -->
            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">north</mat-icon>
                <span class="field-label">Direction 1</span>
              </div>
              <div class="sub-row">
                <span class="sub-label">End condition</span>
                <div class="input-with-flip">
                  <select class="panel-input"
                          data-testid="extrude-end-condition"
                          [value]="extrudeEndKindDisplay()"
                          (change)="setExtrudeEndKind($any($event.target).value)">
                    <option value="blind">Blind</option>
                    <option value="midPlane">Mid Plane (Symmetric)</option>
                    <option value="throughAll">Through All</option>
                    <option value="throughAllBoth" *ngIf="ctx.mode === 'cutExtrude'">Through All — Both</option>
                    <option value="upToVertex">Up to Vertex</option>
                    <option value="upToSurface">Up to Surface</option>
                    <option value="offsetFromSurface">Offset from face</option>
                    <option value="upToBody">Up to Body</option>
                    <option value="upToNext">Up to Next</option>
                  </select>
                  <button class="btn flip-square"
                          *ngIf="extrudeEndKind() !== 'midPlane'"
                          data-testid="extrude-flip"
                          [matTooltip]="extrudeFlipped() ? 'Reverse (currently against normal)' : 'Along normal'"
                          (click)="extrudeFlipped.set(!extrudeFlipped())">
                    <mat-icon>{{ extrudeFlipped() ? 'south' : 'north' }}</mat-icon>
                  </button>
                </div>
              </div>
              <div class="sub-row"
                   *ngIf="extrudeEndKind() === 'blind' || extrudeEndKind() === 'midPlane'">
                <span class="sub-label">{{ extrudeEndKind() === 'midPlane' ? 'Total thickness' : 'Distance' }}</span>
                <app-dim-input
                  testid="extrude-input"
                  ariaLabel="Extrude distance"
                  [unit]="defaultUnit()"
                  [value]="extrudeDistance()"
                  [expression]="extrudeDistanceExpression()"
                  [equationValues]="equationValues()"
                  (valueChange)="extrudeDistance.set($event)"
                  (expressionChange)="extrudeDistanceExpression.set($event)" />
              </div>
              <cad-selection-list *ngIf="extrudeEndKind() === 'upToVertex'" style="cursor:pointer"
                  (click)="beginVertexPick()"
                  label="Target vertex" headerIcon="place" testid="extrude-pick-vertex"
                  [rows]="extrudeEndRows()" [showCount]="false"
                  [active]="vertexPickMode() && extrudePickTarget() === 'end'"
                  [emptyHint]="vertexPickMode() && extrudePickTarget() === 'end' ? 'Click a vertex in the viewer' : 'Click here, then a vertex'"
                  (remove)="clearExtrudeEndPick('end')" (clear)="clearExtrudeEndPick('end')">
              </cad-selection-list>
              <cad-selection-list *ngIf="extrudeEndKind() === 'upToSurface' || extrudeEndKind() === 'upToBody' || extrudeEndKind() === 'offsetFromSurface'" style="cursor:pointer"
                  (click)="beginFacePick()"
                  [label]="pickFaceLabel(extrudeEndKind())" [headerIcon]="extrudeEndKind() === 'upToBody' ? 'view_in_ar' : 'crop_square'"
                  [testid]="pickFaceTestid('extrude-pick', extrudeEndKind())"
                  [rows]="extrudeEndRows()" [showCount]="false"
                  [active]="facePickMode() && extrudePickTarget() === 'end'"
                  [emptyHint]="facePickMode() && extrudePickTarget() === 'end' ? (extrudeEndKind() === 'upToBody' ? 'Click a face of the target body' : 'Click a face in the viewer') : 'Click here, then a face'"
                  (remove)="clearExtrudeEndPick('end')" (clear)="clearExtrudeEndPick('end')">
              </cad-selection-list>
              <div class="sub-row" *ngIf="extrudeEndKind() === 'offsetFromSurface'">
                <span class="sub-label">Offset distance</span>
                <div class="input-with-flip">
                  <app-dim-input
                    testid="extrude-offset-face-distance"
                    ariaLabel="Extrude offset from face"
                    [unit]="defaultUnit()"
                    [value]="extrudeOffsetFromFaceDistance()"
                    [expression]="extrudeOffsetFromFaceExpression()"
                    [equationValues]="equationValues()"
                    (valueChange)="setOffsetFromFaceMagnitude($event)"
                    (expressionChange)="extrudeOffsetFromFaceExpression.set($event)" />
                  <button class="btn flip-square"
                          data-testid="extrude-offset-face-flip"
                          [matTooltip]="extrudeOffsetFromFaceFlipped() ? 'Reverse (currently against face normal)' : 'Along face normal'"
                          (click)="extrudeOffsetFromFaceFlipped.set(!extrudeOffsetFromFaceFlipped())">
                    <mat-icon>{{ extrudeOffsetFromFaceFlipped() ? 'south' : 'north' }}</mat-icon>
                  </button>
                </div>
              </div>
            </div>

            <!-- Group: Direction 2.
                 Disabled when direction 1 is Mid Plane (already symmetric).
                 When enabled, a parallel end-condition + distance pair
                 grows the OPPOSITE way from direction 1. -->
            <div class="panel-field active" *ngIf="extrudeEndKind() !== 'midPlane'">
              <div class="field-header">
                <mat-icon class="field-icon">unfold_more</mat-icon>
                <span class="field-label">Direction 2</span>
                <label class="loop-toggle">
                  <input type="checkbox"
                         data-testid="extrude-dir2-enable"
                         [checked]="extrudeDir2Enabled()"
                         (change)="extrudeDir2Enabled.set($any($event.target).checked)" />
                  <span>{{ extrudeDir2Enabled() ? 'On' : 'Off' }}</span>
                </label>
              </div>
              <div class="sub-row" *ngIf="extrudeDir2Enabled()">
                <span class="sub-label">End condition</span>
                <select class="panel-input"
                        data-testid="extrude-dir2-end-condition"
                        [value]="extrudeDir2EndKind()"
                        (change)="setExtrudeDir2EndKind($any($event.target).value)">
                  <option value="blind">Blind</option>
                  <option value="throughAll">Through All</option>
                  <option value="upToVertex">Up to Vertex</option>
                  <option value="upToSurface">Up to Surface</option>
                  <option value="offsetFromSurface">Offset from face</option>
                  <option value="upToBody">Up to Body</option>
                  <option value="upToNext">Up to Next</option>
                </select>
              </div>
              <div class="sub-row"
                   *ngIf="extrudeDir2Enabled() && extrudeDir2EndKind() === 'blind'">
                <span class="sub-label">Distance</span>
                <app-dim-input
                  testid="extrude-dir2-distance"
                  ariaLabel="Extrude direction-2 distance"
                  [unit]="defaultUnit()"
                  [value]="extrudeDir2Distance()"
                  [expression]="extrudeDir2DistanceExpression()"
                  [equationValues]="equationValues()"
                  (valueChange)="extrudeDir2Distance.set($event)"
                  (expressionChange)="extrudeDir2DistanceExpression.set($event)" />
              </div>
              <ng-container *ngIf="extrudeDir2Enabled()">
                <cad-selection-list *ngIf="extrudeDir2EndKind() === 'upToVertex'" style="cursor:pointer"
                    (click)="beginVertexPick('end2')"
                    label="Target vertex" headerIcon="place" testid="extrude-dir2-pick-vertex"
                    [rows]="extrudeDir2Rows()" [showCount]="false"
                    [active]="vertexPickMode() && extrudePickTarget() === 'end2'"
                    [emptyHint]="vertexPickMode() && extrudePickTarget() === 'end2' ? 'Click a vertex in the viewer' : 'Click here, then a vertex'"
                    (remove)="clearExtrudeEndPick('end2')" (clear)="clearExtrudeEndPick('end2')">
                </cad-selection-list>
                <cad-selection-list *ngIf="extrudeDir2EndKind() === 'upToSurface' || extrudeDir2EndKind() === 'upToBody' || extrudeDir2EndKind() === 'offsetFromSurface'" style="cursor:pointer"
                    (click)="beginFacePick('end2')"
                    [label]="pickFaceLabel(extrudeDir2EndKind())" [headerIcon]="extrudeDir2EndKind() === 'upToBody' ? 'view_in_ar' : 'crop_square'"
                    [testid]="pickFaceTestid('extrude-dir2-pick', extrudeDir2EndKind())"
                    [rows]="extrudeDir2Rows()" [showCount]="false"
                    [active]="facePickMode() && extrudePickTarget() === 'end2'"
                    [emptyHint]="facePickMode() && extrudePickTarget() === 'end2' ? (extrudeDir2EndKind() === 'upToBody' ? 'Click a face of the target body' : 'Click a face in the viewer') : 'Click here, then a face'"
                    (remove)="clearExtrudeEndPick('end2')" (clear)="clearExtrudeEndPick('end2')">
                </cad-selection-list>
              </ng-container>
              <div class="sub-row"
                   *ngIf="extrudeDir2Enabled() && extrudeDir2EndKind() === 'offsetFromSurface'">
                <span class="sub-label">Offset distance</span>
                <div class="input-with-flip">
                  <app-dim-input
                    testid="extrude-dir2-offset-face-distance"
                    ariaLabel="Direction-2 offset from face"
                    [unit]="defaultUnit()"
                    [value]="extrudeDir2OffsetFromFaceDistance()"
                    [expression]="extrudeDir2OffsetFromFaceExpression()"
                    [equationValues]="equationValues()"
                    (valueChange)="setDir2OffsetFromFaceMagnitude($event)"
                    (expressionChange)="extrudeDir2OffsetFromFaceExpression.set($event)" />
                  <button class="btn flip-square"
                          data-testid="extrude-dir2-offset-face-flip"
                          [matTooltip]="extrudeDir2OffsetFromFaceFlipped() ? 'Reverse (currently against face normal)' : 'Along face normal'"
                          (click)="extrudeDir2OffsetFromFaceFlipped.set(!extrudeDir2OffsetFromFaceFlipped())">
                    <mat-icon>{{ extrudeDir2OffsetFromFaceFlipped() ? 'south' : 'north' }}</mat-icon>
                  </button>
                </div>
              </div>
            </div>

            <!-- "Merge result" — hidden for Cut Extrude (cuts always
                 target an existing body, can't seed a new one). When
                 unchecked, the additive extrude creates a NEW body
                 instead of fusing into the most-recent existing one. -->
            <div class="panel-field active" *ngIf="ctx.mode !== 'cutExtrude'">
              <div class="field-header">
                <mat-icon class="field-icon">merge_type</mat-icon>
                <span class="field-label">Merge result</span>
              </div>
              <label class="loop-toggle">
                <input type="checkbox"
                       data-testid="extrude-merge"
                       [checked]="extrudeMerge()"
                       (change)="extrudeMerge.set($any($event.target).checked)" />
                <span>{{ extrudeMerge() ? 'Fuse into existing body' : 'Create a new body' }}</span>
              </label>
            </div>

            <!-- (Target vertex / face pickers were merged into the
                 Direction 1 group above; previously they lived as their
                 own panel-fields here.) -->

            <div class="panel-field active" *ngIf="ctx.regionCount > 1">
              <div class="field-header">
                <mat-icon class="field-icon">layers</mat-icon>
                <span class="field-label">Profile regions</span>
                <span class="field-count">{{ ctx.regionCount }}</span>
              </div>
              <ul class="entity-list">
                <li class="entity-row"
                    *ngFor="let i of extrudeRegionIndices(); trackBy: trackIndex"
                    [attr.data-testid]="'extrude-region-' + i">
                  <label class="loop-toggle">
                    <input type="checkbox"
                           [checked]="isExtrudeRegionSelected(i)"
                           (change)="toggleExtrudeRegion(i)" />
                    <span>Region {{ i + 1 }}</span>
                  </label>
                </li>
              </ul>
            </div>

            <ng-container *ngTemplateOutlet="bodyScopeTpl"></ng-container>
            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitExtrude()"
                      (click)="commitExtrudeSidebar()"
                      data-testid="extrude-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelExtrudeSidebar()"
                      data-testid="extrude-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Revolve sidebar (parallel to extrude). Lists every line in
             the host sketch as a candidate axis, construction lines on
             top because they're the natural pick. -->
        <ng-container *ngIf="revolveSidebar() as ctx">
          <div class="tool-panel" data-testid="revolve-sidebar"
               (keyup.enter)="onRevolveSidebarEnter()">
            <h3 class="panel-title">
              <mat-icon>{{ ctx.mode === 'cutRevolve' ? 'remove_circle_outline' : '360' }}</mat-icon>
              {{ ctx.editingFeatureId
                  ? (ctx.mode === 'cutRevolve' ? 'Edit Cut Revolve' : 'Edit Revolve')
                  : (ctx.mode === 'cutRevolve' ? 'Cut Revolve' : 'Revolve') }}
            </h3>
            <p class="panel-hint">
              Pick a sketched line as the rotation axis and set the sweep angle.
            </p>

            <div class="panel-field active" *ngIf="axisCandidates3D().length === 0">
              <div class="field-header">
                <mat-icon class="field-icon">timeline</mat-icon>
                <span class="field-label">Axis</span>
              </div>
              <div class="field-empty">
                This sketch has no lines to use as an axis. Edit the sketch and add a line — a construction line is the natural choice.
              </div>
            </div>
            <cad-selection-list *ngIf="axisCandidates3D().length > 0" style="cursor:pointer"
                (click)="beginAxisPick()"
                label="Axis" headerIcon="timeline" testid="revolve-pick-axis"
                [rows]="revolveAxisRows()" [showCount]="false"
                [active]="axisPickMode()"
                [emptyHint]="axisPickMode() ? 'Click an axis line in the viewer' : 'Click here, then a line'"
                (remove)="clearAxisPick()" (clear)="clearAxisPick()">
            </cad-selection-list>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">rotate_right</mat-icon>
                <span class="field-label">Angle (deg)</span>
              </div>
              <app-dim-input
                testid="revolve-angle"
                ariaLabel="Revolve angle"
                unit="deg"
                [value]="revolveAngle()"
                [expression]="revolveAngleExpression()"
                [equationValues]="equationValues()"
                (valueChange)="revolveAngle.set($event)"
                (expressionChange)="revolveAngleExpression.set($event)" />
            </div>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">swap_vert</mat-icon>
                <span class="field-label">Direction</span>
              </div>
              <button class="btn panel-flip"
                      data-testid="revolve-flip"
                      (click)="revolveFlipped.set(!revolveFlipped())">
                <mat-icon>{{ revolveFlipped() ? 'south' : 'north' }}</mat-icon>
                {{ revolveFlipped() ? 'Reverse' : 'Along axis' }}
              </button>
            </div>

            <div class="panel-field active" *ngIf="ctx.regionCount > 1">
              <div class="field-header">
                <mat-icon class="field-icon">layers</mat-icon>
                <span class="field-label">Profile regions</span>
                <span class="field-count">{{ ctx.regionCount }}</span>
              </div>
              <ul class="entity-list">
                <li class="entity-row"
                    *ngFor="let i of extrudeRegionIndices(); trackBy: trackIndex">
                  <label class="loop-toggle">
                    <input type="checkbox"
                           [checked]="isExtrudeRegionSelected(i)"
                           (change)="toggleExtrudeRegion(i)" />
                    <span>Region {{ i + 1 }}</span>
                  </label>
                </li>
              </ul>
            </div>

            <div class="panel-field active" *ngIf="ctx.mode !== 'cutRevolve'">
              <div class="field-header">
                <mat-icon class="field-icon">merge_type</mat-icon>
                <span class="field-label">Merge result</span>
              </div>
              <label class="loop-toggle">
                <input type="checkbox"
                       data-testid="revolve-merge"
                       [checked]="revolveMerge()"
                       (change)="revolveMerge.set($any($event.target).checked)" />
                <span>{{ revolveMerge() ? 'Fuse into existing body' : 'Create a new body' }}</span>
              </label>
            </div>
            <ng-container *ngTemplateOutlet="bodyScopeTpl"></ng-container>
            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitRevolve()"
                      (click)="commitRevolveSidebar()"
                      data-testid="revolve-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelRevolveSidebar()"
                      data-testid="revolve-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Sweep / Cut-Sweep sidebar. Profile + path are picked from the
             dropdowns below (every sketch in the doc is selectable); the
             two must be different sketches. Merge applies to additive only;
             cut sweep always subtracts. -->
        <ng-container *ngIf="sweepSidebar() as ctx">
          <div class="tool-panel" data-testid="sweep-sidebar"
               (keyup.enter)="onSweepSidebarEnter()">
            <h3 class="panel-title">
              <mat-icon>{{ ctx.mode === 'cutSweep' ? 'turn_right' : 'route' }}</mat-icon>
              {{ ctx.editingFeatureId
                  ? (ctx.mode === 'cutSweep' ? 'Edit Cut Sweep' : 'Edit Sweep')
                  : (ctx.mode === 'cutSweep' ? 'Cut Sweep' : 'Sweep') }}
            </h3>
            <p class="panel-hint">
              Pick the closed 2D profile to sweep and the path it travels along. Profile and path must be different sketches.
            </p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">crop_din</mat-icon>
                <span class="field-label">Profile sketch</span>
                <button class="icon-btn" data-testid="sweep-profile-pick"
                        [class.active]="sketchPickSlot() === 'sweepProfile'"
                        [matTooltip]="sketchPickSlot() === 'sweepProfile' ? 'Click a sketch in the feature tree' : 'Pick from the feature tree'"
                        (click)="toggleSketchPickSlot('sweepProfile')"><mat-icon>touch_app</mat-icon></button>
              </div>
              <select class="panel-input"
                      data-testid="sweep-profile"
                      [value]="sweepProfileSketchId() ?? ''"
                      (change)="setSweepProfile($any($event.target).value || null)">
                <option value="">— pick a sketch —</option>
                <option *ngFor="let s of sweepSketchOptions(); trackBy: trackSketchId"
                        [value]="s.id"
                        [disabled]="s.id === sweepPathSketchId()">
                  {{ s.label }}
                </option>
              </select>
            </div>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">timeline</mat-icon>
                <span class="field-label">Path sketch</span>
                <button class="icon-btn" data-testid="sweep-path-pick"
                        [class.active]="sketchPickSlot() === 'sweepPath'"
                        [matTooltip]="sketchPickSlot() === 'sweepPath' ? 'Click a sketch in the feature tree' : 'Pick from the feature tree'"
                        (click)="toggleSketchPickSlot('sweepPath')"><mat-icon>touch_app</mat-icon></button>
              </div>
              <select class="panel-input"
                      data-testid="sweep-path"
                      [value]="sweepPathSketchId() ?? ''"
                      (change)="setSweepPath($any($event.target).value || null)">
                <option value="">— pick a sketch —</option>
                <option *ngFor="let s of sweepSketchOptions(); trackBy: trackSketchId"
                        [value]="s.id"
                        [disabled]="s.id === sweepProfileSketchId()">
                  {{ s.label }}
                </option>
              </select>
            </div>

            <div class="panel-field active" *ngIf="ctx.mode === 'sweep'">
              <div class="field-header">
                <mat-icon class="field-icon">merge_type</mat-icon>
                <span class="field-label">Merge result</span>
              </div>
              <label class="loop-toggle">
                <input type="checkbox"
                       data-testid="sweep-merge"
                       [checked]="sweepMerge()"
                       (change)="sweepMerge.set($any($event.target).checked)" />
                <span>Fuse with existing body</span>
              </label>
            </div>

            <ng-container *ngTemplateOutlet="bodyScopeTpl"></ng-container>
            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitSweep()"
                      (click)="commitSweepSidebar()"
                      data-testid="sweep-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelSweepSidebar()"
                      data-testid="sweep-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Loft sidebar — pick 2+ profile sketches in order; the solid
             blends between consecutive sections. -->
        <ng-container *ngIf="loftSidebar() as ctx">
          <div class="tool-panel" data-testid="loft-sidebar">
            <h3 class="panel-title">
              <mat-icon>layers</mat-icon>
              {{ ctx.editingFeatureId ? 'Edit Loft' : 'Loft' }}
            </h3>
            <p class="panel-hint">
              Add 2 or more profile sketches in order — the solid blends from one to the next.
            </p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">format_list_numbered</mat-icon>
                <span class="field-label">Profile sections ({{ loftSketchIds().length }})</span>
                <button class="icon-btn" data-testid="loft-section-pick"
                        [class.active]="sketchPickSlot() === 'loft'"
                        [matTooltip]="sketchPickSlot() === 'loft' ? 'Click sketches in the feature tree, in section order' : 'Pick from the feature tree'"
                        (click)="toggleSketchPickSlot('loft')"><mat-icon>touch_app</mat-icon></button>
              </div>
              <div *ngFor="let sid of loftSketchIds(); let i = index; trackBy: trackLoftSection"
                   class="loop-toggle" style="justify-content: space-between;">
                <span>{{ i + 1 }}. {{ loftSketchLabel(sid) }}</span>
                <span style="display: flex; gap: 2px;">
                  <button class="icon-btn" matTooltip="Move up" [disabled]="i === 0"
                          (click)="moveLoftSection(i, -1)"><mat-icon>arrow_upward</mat-icon></button>
                  <button class="icon-btn" matTooltip="Move down" [disabled]="i === loftSketchIds().length - 1"
                          (click)="moveLoftSection(i, 1)"><mat-icon>arrow_downward</mat-icon></button>
                  <button class="icon-btn" matTooltip="Remove"
                          (click)="removeLoftSection(i)"><mat-icon>close</mat-icon></button>
                </span>
              </div>
              <select class="panel-input" data-testid="loft-add-section"
                      [value]="''"
                      (change)="addLoftSection($any($event.target).value); $any($event.target).value = ''">
                <option value="">— add a profile sketch —</option>
                <option *ngFor="let s of sweepSketchOptions(); trackBy: trackSketchId"
                        [value]="s.id" [disabled]="loftSketchIds().includes(s.id)">
                  {{ s.label }}
                </option>
              </select>
            </div>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">merge_type</mat-icon>
                <span class="field-label">Merge result</span>
              </div>
              <label class="loop-toggle">
                <input type="checkbox" data-testid="loft-merge"
                       [checked]="loftMerge()"
                       (change)="loftMerge.set($any($event.target).checked)" />
                <span>Fuse with existing body</span>
              </label>
            </div>

            <ng-container *ngTemplateOutlet="bodyScopeTpl"></ng-container>
            <div class="panel-actions">
              <button class="btn btn-primary" data-testid="loft-apply"
                      [disabled]="!canCommitLoft()"
                      (click)="commitLoftSidebar()">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn" data-testid="loft-cancel" (click)="cancelLoftSidebar()">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- 3D Fillet / Chamfer sidebar. Shared template: title +
             "kind" label flips by ctx.kind; the value input is
             radius for fillet and distance for chamfer. Edges are
             picked by clicking in the viewer while edgePickMode is on. -->
        <ng-container *ngIf="edgeBlendSidebar() as ctx">
          <div class="tool-panel" data-testid="edge-blend-sidebar"
               (keyup.enter)="onEdgeBlendSidebarEnter()">
            <h3 class="panel-title">
              <mat-icon>{{ ctx.kind === 'fillet' ? 'rounded_corner' : 'format_shapes' }}</mat-icon>
              {{ ctx.editingFeatureId
                  ? (ctx.kind === 'fillet' ? 'Edit Fillet' : 'Edit Chamfer')
                  : (ctx.kind === 'fillet' ? 'Fillet' : 'Chamfer') }}
            </h3>
            <p class="panel-hint">
              {{ ctx.kind === 'fillet' ? 'Round one or more edges with a constant radius.' : 'Bevel one or more edges with a constant 45° leg.' }}
            </p>
            <cad-selection-list
                label="Edges"
                headerIcon="timeline"
                testid="edge-blend"
                [rows]="edgeBlendSelectionRows()"
                [active]="true"
                (remove)="removeEdgeBlendRow($event)"
                (clear)="edgeBlendEdges.set([])">
              <button class="btn panel-flip"
                      data-testid="edge-blend-pick"
                      [class.active]="edgePickMode()"
                      (click)="beginEdgeBlendPick()">
                <mat-icon>{{ edgePickMode() ? 'touch_app' : 'add' }}</mat-icon>
                {{ edgePickMode() ? 'Click edges in the viewer (click again here to stop)' : 'Pick edges from viewer' }}
              </button>
              <button class="btn panel-flip"
                      data-testid="edge-blend-tangent-propagation"
                      [class.active]="edgeBlendTangentPropagation()"
                      matTooltip="When on, picking one edge auto-includes every tangent-continuous neighbor (e.g. all 4 arcs of a hole)."
                      (click)="edgeBlendTangentPropagation.set(!edgeBlendTangentPropagation())">
                <mat-icon>{{ edgeBlendTangentPropagation() ? 'check_box' : 'check_box_outline_blank' }}</mat-icon>
                Tangent propagation
              </button>
            </cad-selection-list>
            <div class="panel-field active" *ngIf="ctx.kind === 'chamfer'">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Mode</span>
              </div>
              <select class="panel-input"
                      data-testid="chamfer-mode-select"
                      aria-label="Chamfer mode"
                      [value]="edgeBlendChamferMode()"
                      (change)="edgeBlendChamferMode.set($any($event.target).value)">
                <option value="equal" data-testid="chamfer-mode-equal">Equal distance</option>
                <option value="twoDistance" data-testid="chamfer-mode-two-distance">Two distances</option>
                <option value="distanceAngle" data-testid="chamfer-mode-distance-angle">Distance and angle</option>
              </select>
            </div>
            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">straighten</mat-icon>
                <span class="field-label">{{
                  ctx.kind === 'fillet' ? 'Radius'
                    : (edgeBlendChamferMode() === 'twoDistance' ? 'Distance 1'
                    : 'Distance')
                }}</span>
              </div>
              <app-dim-input
                testid="edge-blend-value"
                [ariaLabel]="ctx.kind === 'fillet' ? 'Fillet radius' : 'Chamfer distance'"
                [unit]="defaultUnit()"
                [value]="edgeBlendValue()"
                [expression]="edgeBlendValueExpression()"
                [equationValues]="equationValues()"
                (valueChange)="edgeBlendValue.set($event)"
                (expressionChange)="edgeBlendValueExpression.set($event)" />
            </div>
            <div class="panel-field active"
                 *ngIf="ctx.kind === 'chamfer' && edgeBlendChamferMode() === 'twoDistance'">
              <div class="field-header">
                <mat-icon class="field-icon">straighten</mat-icon>
                <span class="field-label">Distance 2</span>
              </div>
              <app-dim-input
                testid="edge-blend-distance2"
                ariaLabel="Chamfer secondary distance"
                [unit]="defaultUnit()"
                [value]="edgeBlendDistance2()"
                [expression]="edgeBlendDistance2Expression()"
                [equationValues]="equationValues()"
                (valueChange)="edgeBlendDistance2.set($event)"
                (expressionChange)="edgeBlendDistance2Expression.set($event)" />
            </div>
            <div class="panel-field active"
                 *ngIf="ctx.kind === 'chamfer' && edgeBlendChamferMode() === 'distanceAngle'">
              <div class="field-header">
                <mat-icon class="field-icon">architecture</mat-icon>
                <span class="field-label">Angle</span>
              </div>
              <app-dim-input
                testid="edge-blend-angle"
                ariaLabel="Chamfer angle from reference face"
                unit="deg"
                [value]="edgeBlendAngle()"
                [expression]="edgeBlendAngleExpression()"
                [equationValues]="equationValues()"
                (valueChange)="edgeBlendAngle.set($event)"
                (expressionChange)="edgeBlendAngleExpression.set($event)" />
            </div>
            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitEdgeBlend()"
                      (click)="commitEdgeBlendSidebar()"
                      data-testid="edge-blend-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelEdgeBlendSidebar()"
                      data-testid="edge-blend-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Measure sidebar — distance / angle / length readouts for
             vertex / edge / face picks. REQ 652–654. -->
        <!-- Datum Plane sidebar — REQ 657. Method dropdown switches
             between eight SolidWorks-style construction methods; the
             rest of the sidebar (picks + scalars) shows the slots the
             current method needs. Pick values come from clicking
             entities in the viewer; the click handlers route via the
             addDatumPlane* helpers. -->
        <ng-container *ngIf="datumPlaneSidebar() as dpCtx">
          <div class="tool-panel" data-testid="datum-plane-sidebar">
            <h3 class="panel-title">
              <mat-icon>crop_din</mat-icon>
              {{ dpCtx.editingFeatureId ? 'Edit Plane' : 'New Plane' }}
            </h3>
            <p class="panel-hint">Pick the references the chosen method needs. Click again to deselect.</p>
            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Method</span>
              </div>
              <!-- REQ 912 — assembly skeleton planes support only the methods
                   whose references are assembly-owned datums (offset / mid-
                   plane); the edge/vertex/face methods need body topology. -->
              <select class="panel-input"
                      data-testid="datum-plane-method"
                      aria-label="Datum plane construction method"
                      [value]="dpCtx.method"
                      (change)="setDatumPlaneMethod($any($event.target).value)">
                <option value="offset">Offset from plane/face</option>
                <option value="midPlane">Mid-plane between two</option>
                <ng-container *ngIf="!assemblyMode()">
                  <option value="parallelThroughPoint">Parallel through point</option>
                  <option value="angleThroughEdge">At angle through edge</option>
                  <option value="threePoints">Through three points</option>
                  <option value="lineAndPerpFace">Through edge, perpendicular to face</option>
                  <option value="pointAndPerpEdge">Through point, perpendicular to edge</option>
                  <option value="tangentCylinder">Tangent to cylinder</option>
                </ng-container>
              </select>
            </div>

            <!-- Reference A: plane/face. Used by offset, parallel,
                 angle, midPlane (A), lineAndPerpFace, tangentCylinder. -->
            <cad-selection-list
                *ngIf="['offset','parallelThroughPoint','angleThroughEdge','midPlane','lineAndPerpFace','tangentCylinder'].includes(dpCtx.method)"
                [label]="dpCtx.method === 'tangentCylinder' ? 'Reference plane' : (dpCtx.method === 'midPlane' ? 'Plane / face A' : 'Reference plane / face')"
                headerIcon="crop_din"
                testid="datum-plane-refA"
                [rows]="datumPlaneRefARows()"
                [active]="true"
                [emptyHint]="'Click a datum plane or flat face in the viewer.'"
                (remove)="removeDatumPlaneRow($event)">
            </cad-selection-list>

            <!-- Reference B: midPlane only. -->
            <cad-selection-list
                *ngIf="dpCtx.method === 'midPlane'"
                label="Plane / face B"
                headerIcon="crop_din"
                testid="datum-plane-refB"
                [rows]="datumPlaneRefBRows()"
                [active]="true"
                [emptyHint]="'Click a second datum plane or flat face.'"
                (remove)="removeDatumPlaneRow($event)">
            </cad-selection-list>

            <!-- Cylindrical face: tangentCylinder. -->
            <cad-selection-list
                *ngIf="dpCtx.method === 'tangentCylinder'"
                label="Cylindrical face"
                headerIcon="rotate_right"
                testid="datum-plane-cylinder"
                [rows]="datumPlaneCylinderRows()"
                [active]="true"
                [emptyHint]="'Click a cylindrical face.'"
                (remove)="removeDatumPlaneRow($event)">
            </cad-selection-list>

            <!-- Edge: angleThroughEdge, lineAndPerpFace, pointAndPerpEdge. -->
            <cad-selection-list
                *ngIf="['angleThroughEdge','lineAndPerpFace','pointAndPerpEdge'].includes(dpCtx.method)"
                label="Edge"
                headerIcon="timeline"
                testid="datum-plane-edge"
                [rows]="datumPlaneEdgeRows()"
                [active]="true"
                [emptyHint]="'Click an edge.'"
                (remove)="removeDatumPlaneRow($event)">
            </cad-selection-list>

            <!-- Vertices: threePoints (3), parallelThroughPoint (1),
                 pointAndPerpEdge (1). -->
            <cad-selection-list
                *ngIf="['threePoints','parallelThroughPoint','pointAndPerpEdge'].includes(dpCtx.method)"
                [label]="dpCtx.method === 'threePoints' ? 'Vertices (3 needed)' : 'Vertex'"
                headerIcon="place"
                testid="datum-plane-vertices"
                [rows]="datumPlaneVertexRows()"
                [active]="true"
                [emptyHint]="'Click a vertex.'"
                (remove)="removeDatumPlaneRow($event)">
            </cad-selection-list>

            <!-- Distance: offset only. -->
            <div class="panel-field active" *ngIf="dpCtx.method === 'offset'">
              <div class="field-header">
                <mat-icon class="field-icon">straighten</mat-icon>
                <span class="field-label">Distance</span>
              </div>
              <app-dim-input
                testid="datum-plane-distance"
                ariaLabel="Plane offset distance"
                [unit]="defaultUnit()"
                [value]="datumPlaneDistance()"
                [expression]="datumPlaneDistanceExpression()"
                [equationValues]="equationValues()"
                (valueChange)="datumPlaneDistance.set($event)"
                (expressionChange)="datumPlaneDistanceExpression.set($event)" />
              <button class="btn panel-flip"
                      type="button"
                      data-testid="datum-plane-flip"
                      [class.active]="datumPlaneFlipped()"
                      (click)="datumPlaneFlipped.set(!datumPlaneFlipped())">
                <mat-icon>swap_vert</mat-icon>
                {{ datumPlaneFlipped() ? 'Flipped' : 'Flip direction' }}
              </button>
            </div>

            <!-- Flip side: tangentCylinder only — switches which side
                 of the cylinder the plane is tangent to. -->
            <div class="panel-field active" *ngIf="dpCtx.method === 'tangentCylinder'">
              <div class="field-header">
                <mat-icon class="field-icon">swap_horiz</mat-icon>
                <span class="field-label">Side</span>
              </div>
              <button class="btn panel-flip"
                      type="button"
                      data-testid="datum-plane-tangent-flip"
                      [class.active]="datumPlaneFlipped()"
                      (click)="datumPlaneFlipped.set(!datumPlaneFlipped())">
                <mat-icon>swap_horiz</mat-icon>
                {{ datumPlaneFlipped() ? 'Opposite side' : 'Near side' }}
              </button>
            </div>

            <!-- Angle: angleThroughEdge only. -->
            <div class="panel-field active" *ngIf="dpCtx.method === 'angleThroughEdge'">
              <div class="field-header">
                <mat-icon class="field-icon">architecture</mat-icon>
                <span class="field-label">Angle</span>
              </div>
              <app-dim-input
                testid="datum-plane-angle"
                ariaLabel="Rotation angle"
                unit="deg"
                [value]="datumPlaneAngle()"
                [expression]="datumPlaneAngleExpression()"
                [equationValues]="equationValues()"
                (valueChange)="datumPlaneAngle.set($event)"
                (expressionChange)="datumPlaneAngleExpression.set($event)" />
            </div>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitDatumPlane()"
                      (click)="commitDatumPlaneSidebar()"
                      data-testid="datum-plane-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelDatumPlaneSidebar()"
                      data-testid="datum-plane-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Datum Axis sidebar (REQ 660). Method dropdown swaps the
             picker rows; pick clicks from the viewer route here via
             onVertexPicked / onEdgePicked / onFacePicked. -->
        <ng-container *ngIf="datumAxisSidebar() as daCtx">
          <div class="tool-panel" data-testid="datum-axis-sidebar">
            <h3 class="panel-title">
              <mat-icon>show_chart</mat-icon>
              {{ daCtx.editingFeatureId ? 'Edit Axis' : 'New Axis' }}
            </h3>
            <p class="panel-hint">Define a reference axis from existing geometry.</p>
            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Method</span>
              </div>
              <select class="panel-input"
                      data-testid="datum-axis-method-select"
                      aria-label="Axis construction method"
                      [value]="daCtx.method"
                      (change)="setDatumAxisMethod($any($event.target).value)">
                <option value="twoPoints">Two Points</option>
                <option value="alongEdge">Along Edge</option>
                <option value="twoPlanesIntersection">Intersection of Two Planes</option>
                <option value="cylindricalFaceAxis">Cylindrical Face Axis</option>
                <option value="pointAndPerpFace">Point + Perpendicular Face</option>
              </select>
            </div>

            <!-- Two Points: two vertex picks. -->
            <ng-container *ngIf="daCtx.method === 'twoPoints'">
              <cad-selection-list label="Point A" headerIcon="place"
                  testid="datum-axis-vtx-a"
                  [rows]="datumAxisVertexARows()"
                  [active]="true"
                  (remove)="datumAxisVertexA.set(null)">
              </cad-selection-list>
              <cad-selection-list label="Point B" headerIcon="place"
                  testid="datum-axis-vtx-b"
                  [rows]="datumAxisVertexBRows()"
                  [active]="true"
                  (remove)="datumAxisVertexB.set(null)">
              </cad-selection-list>
            </ng-container>

            <!-- Along Edge: one edge pick (straight or circular). -->
            <ng-container *ngIf="daCtx.method === 'alongEdge'">
              <cad-selection-list label="Edge" headerIcon="timeline"
                  testid="datum-axis-edge"
                  [rows]="datumAxisEdgeRows()"
                  [active]="true"
                  (remove)="datumAxisEdge.set(null)">
              </cad-selection-list>
            </ng-container>

            <!-- Two-Planes Intersection: two plane picks. -->
            <ng-container *ngIf="daCtx.method === 'twoPlanesIntersection'">
              <cad-selection-list label="Plane A" headerIcon="crop_din"
                  testid="datum-axis-plane-a"
                  [rows]="datumAxisPlaneARows()"
                  [active]="true"
                  (remove)="datumAxisPlaneA.set(null)">
              </cad-selection-list>
              <cad-selection-list label="Plane B" headerIcon="crop_din"
                  testid="datum-axis-plane-b"
                  [rows]="datumAxisPlaneBRows()"
                  [active]="true"
                  (remove)="datumAxisPlaneB.set(null)">
              </cad-selection-list>
            </ng-container>

            <!-- Cylindrical Face Axis: one cylindrical face pick. -->
            <ng-container *ngIf="daCtx.method === 'cylindricalFaceAxis'">
              <cad-selection-list label="Cylindrical face" headerIcon="rotate_right"
                  testid="datum-axis-cyl"
                  [rows]="datumAxisCylinderRows()"
                  [active]="true"
                  (remove)="datumAxisCylinderFaceId.set(null); datumAxisCylinderFallback.set(null)">
              </cad-selection-list>
            </ng-container>

            <!-- Point + Perp Face: vertex + plane picks. -->
            <ng-container *ngIf="daCtx.method === 'pointAndPerpFace'">
              <cad-selection-list label="Point" headerIcon="place"
                  testid="datum-axis-vtx-a"
                  [rows]="datumAxisVertexARows()"
                  [active]="true"
                  (remove)="datumAxisVertexA.set(null)">
              </cad-selection-list>
              <cad-selection-list label="Perpendicular face" headerIcon="crop_din"
                  testid="datum-axis-plane-a"
                  [rows]="datumAxisPlaneARows()"
                  [active]="true"
                  (remove)="datumAxisPlaneA.set(null)">
              </cad-selection-list>
            </ng-container>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitDatumAxis()"
                      (click)="commitDatumAxisSidebar()"
                      data-testid="datum-axis-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelDatumAxisSidebar()"
                      data-testid="datum-axis-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Datum Point sidebar (REQ 661). -->
        <ng-container *ngIf="datumPointSidebar() as dpCtx2">
          <div class="tool-panel" data-testid="datum-point-sidebar">
            <h3 class="panel-title">
              <mat-icon>place</mat-icon>
              {{ dpCtx2.editingFeatureId ? 'Edit Point' : 'New Point' }}
            </h3>
            <p class="panel-hint">Define a reference point from existing geometry.</p>
            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Method</span>
              </div>
              <select class="panel-input"
                      data-testid="datum-point-method-select"
                      aria-label="Point construction method"
                      [value]="dpCtx2.method"
                      (change)="setDatumPointMethod($any($event.target).value)">
                <option value="onVertex">On Vertex</option>
                <option value="centerOfFace">Center of Face</option>
                <option value="centerOfCircularEdge">Center of Circular Edge</option>
                <option value="centerOfMass" *ngIf="!assemblyMode()">Center of Mass (Body)</option>
                <option value="alongEdge">Along Edge (parametric)</option>
                <option value="threePlanes" *ngIf="assemblyMode()">On 3 Planes</option>
              </select>
            </div>

            <ng-container *ngIf="dpCtx2.method === 'onVertex'">
              <cad-selection-list label="Vertex" headerIcon="place"
                  testid="datum-point-vtx"
                  [rows]="datumPointVertexRows()"
                  [active]="true"
                  (remove)="datumPointVertex.set(null)">
              </cad-selection-list>
            </ng-container>

            <ng-container *ngIf="dpCtx2.method === 'centerOfFace'">
              <cad-selection-list label="Face" headerIcon="crop_square"
                  testid="datum-point-face"
                  [rows]="datumPointFaceRows()"
                  [active]="true"
                  (remove)="datumPointFaceId.set(null); datumPointFaceFallback.set(null)">
              </cad-selection-list>
            </ng-container>

            <ng-container *ngIf="dpCtx2.method === 'centerOfCircularEdge'">
              <cad-selection-list label="Circular edge" headerIcon="timeline"
                  testid="datum-point-edge"
                  [rows]="datumPointEdgeRows()"
                  [active]="true"
                  (remove)="datumPointEdge.set(null)">
              </cad-selection-list>
            </ng-container>

            <ng-container *ngIf="dpCtx2.method === 'centerOfMass'">
              <cad-selection-list label="Body" headerIcon="view_in_ar"
                  testid="datum-point-body"
                  [rows]="datumPointBodyRows()"
                  [active]="true"
                  (remove)="datumPointBodyId.set(null); datumPointBodyFallback.set(null)">
                <!-- Body picking: click a face to pick its owning body. -->
                <button class="btn panel-flip"
                        [class.active]="facePickMode()"
                        (click)="facePickMode.set(!facePickMode())">
                  <mat-icon>{{ facePickMode() ? 'touch_app' : 'add' }}</mat-icon>
                  {{ facePickMode() ? 'Click a face to pick its body' : 'Pick body via face' }}
                </button>
              </cad-selection-list>
            </ng-container>

            <ng-container *ngIf="dpCtx2.method === 'alongEdge'">
              <cad-selection-list label="Edge" headerIcon="timeline"
                  testid="datum-point-edge"
                  [rows]="datumPointEdgeRows()"
                  [active]="true"
                  (remove)="datumPointEdge.set(null)">
              </cad-selection-list>
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">linear_scale</mat-icon>
                  <span class="field-label">Position (0 = start, 1 = end)</span>
                </div>
                <input class="panel-input" type="number" min="0" max="1" step="0.05"
                       data-testid="datum-point-t"
                       aria-label="Parametric position along edge"
                       [value]="datumPointT()"
                       (input)="datumPointT.set(_clamp01(+$any($event.target).value))" />
              </div>
            </ng-container>

            <ng-container *ngIf="dpCtx2.method === 'threePlanes'">
              <cad-selection-list label="Planes" headerIcon="crop_din"
                  testid="datum-point-planes"
                  [rows]="datumPointPlaneRows()"
                  [active]="datumPointPlanes().length < 3"
                  emptyHint="Click 3 planes or flat faces (viewer or tree)"
                  (remove)="datumPointPlanes.set(datumPointPlanes().filter((_, i) => i !== +$event))"
                  (clear)="datumPointPlanes.set([])">
              </cad-selection-list>
            </ng-container>

            <!-- REQ 1006 — coordinate-system axes (default: the owner's axes). -->
            <ng-container *ngIf="assemblyMode()">
              <cad-selection-list label="Z axis (optional)" headerIcon="north" style="cursor:pointer"
                  testid="datum-point-z"
                  [rows]="datumPointZRows()" [showCount]="false"
                  [active]="datumPointOrientSlot() === 'z'"
                  emptyHint="Default: component Z — click an axis to override"
                  (click)="datumPointOrientSlot.set('z')"
                  (remove)="datumPointOrient.set({ x: datumPointOrient().x, xFlip: datumPointOrient().xFlip })"
                  (clear)="datumPointOrient.set({ x: datumPointOrient().x, xFlip: datumPointOrient().xFlip })">
              </cad-selection-list>
              <label class="panel-checkbox" *ngIf="datumPointOrient().z">
                <input type="checkbox" [checked]="!!datumPointOrient().zFlip"
                       (change)="datumPointOrient.set({ ...datumPointOrient(), zFlip: $any($event.target).checked })" /> Reverse Z
              </label>
              <cad-selection-list label="X axis (optional)" headerIcon="east" style="cursor:pointer"
                  testid="datum-point-x"
                  [rows]="datumPointXRows()" [showCount]="false"
                  [active]="datumPointOrientSlot() === 'x'"
                  emptyHint="Default: component X — click an axis to override"
                  (click)="datumPointOrientSlot.set('x')"
                  (remove)="datumPointOrient.set({ z: datumPointOrient().z, zFlip: datumPointOrient().zFlip })"
                  (clear)="datumPointOrient.set({ z: datumPointOrient().z, zFlip: datumPointOrient().zFlip })">
              </cad-selection-list>
              <label class="panel-checkbox" *ngIf="datumPointOrient().x">
                <input type="checkbox" [checked]="!!datumPointOrient().xFlip"
                       (change)="datumPointOrient.set({ ...datumPointOrient(), xFlip: $any($event.target).checked })" /> Reverse X
              </label>
            </ng-container>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitDatumPoint()"
                      (click)="commitDatumPointSidebar()"
                      data-testid="datum-point-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelDatumPointSidebar()"
                      data-testid="datum-point-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Shell sidebar (REQ 659). Face picker + thickness +
             direction (inward / outward). Per-face thickness overrides
             are wired in the data model but the kernel currently uses
             a single thickness for every face — the per-face fields
             stay hidden until the FFI extension lands. -->
        <ng-container *ngIf="shellSidebar() as sCtx">
          <div class="tool-panel" data-testid="shell-sidebar">
            <h3 class="panel-title">
              <mat-icon>view_in_ar</mat-icon>
              {{ sCtx.editingFeatureId ? 'Edit Shell' : 'Shell' }}
            </h3>
            <p class="panel-hint">Hollow the body by removing one or more faces and offsetting the remainder.</p>

            <cad-selection-list
                label="Faces to remove"
                headerIcon="layers_clear"
                testid="shell-faces"
                [rows]="shellFaceRows()"
                [active]="true"
                (remove)="removeShellFace($event)"
                (clear)="shellFaces.set([])">
              <button class="btn panel-flip"
                      data-testid="shell-face-pick"
                      [class.active]="facePickMode()"
                      (click)="facePickMode.set(!facePickMode())">
                <mat-icon>{{ facePickMode() ? 'touch_app' : 'add' }}</mat-icon>
                {{ facePickMode() ? 'Click faces in the viewer (click here to stop)' : 'Pick faces from viewer' }}
              </button>
            </cad-selection-list>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">straighten</mat-icon>
                <span class="field-label">Wall thickness</span>
              </div>
              <app-dim-input
                testid="shell-thickness"
                ariaLabel="Wall thickness"
                [unit]="defaultUnit()"
                [value]="shellThickness()"
                [expression]="shellThicknessExpression()"
                [equationValues]="equationValues()"
                (valueChange)="shellThickness.set($event)"
                (expressionChange)="shellThicknessExpression.set($event)" />
            </div>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Direction</span>
              </div>
              <select class="panel-input"
                      data-testid="shell-direction"
                      aria-label="Shell direction"
                      [value]="shellDirection()"
                      (change)="shellDirection.set($any($event.target).value)">
                <option value="inward">Inward (hollow the body)</option>
                <option value="outward">Outward (thicken outside)</option>
              </select>
            </div>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitShell()"
                      (click)="commitShellSidebar()"
                      data-testid="shell-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelShellSidebar()"
                      data-testid="shell-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Combine sidebar (REQ 662). Operation dropdown +
             target body + tool body picker. Click a face in the
             viewer to pick its owning body; the active slot is
             chosen by the two "Pick target / Pick tools" buttons. -->
        <ng-container *ngIf="combineSidebar()">
          <div class="tool-panel" data-testid="combine-sidebar">
            <h3 class="panel-title">
              <mat-icon>merge_type</mat-icon>
              {{ combineSidebar()?.editingFeatureId ? 'Edit Combine' : 'Combine' }}
            </h3>
            <p class="panel-hint">Boolean operation between existing bodies. The target body keeps its id; tool bodies are consumed.</p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Operation</span>
              </div>
              <select class="panel-input"
                      data-testid="combine-op-select"
                      aria-label="Combine operation"
                      [value]="combineOperation()"
                      (change)="combineOperation.set($any($event.target).value)">
                <option value="add">Add (Target ∪ Tools)</option>
                <option value="subtract">Subtract (Target − Tools)</option>
                <option value="common">Common (Target ∩ Tools)</option>
              </select>
            </div>

            <cad-selection-list
                label="Target body"
                headerIcon="view_in_ar"
                testid="combine-target"
                [rows]="combineTargetRows()"
                [active]="true"
                (remove)="combineTargetBodyId.set(null)">
              <button class="btn panel-flip"
                      data-testid="combine-pick-target"
                      [class.active]="combinePickTarget() === 'target' && facePickMode()"
                      (click)="setCombinePickTarget('target')">
                <mat-icon>{{ combinePickTarget() === 'target' && facePickMode() ? 'touch_app' : 'add' }}</mat-icon>
                Pick target via face
              </button>
            </cad-selection-list>

            <cad-selection-list
                label="Tool bodies"
                headerIcon="view_in_ar"
                testid="combine-tools"
                [rows]="combineToolRows()"
                [active]="true"
                (remove)="removeCombineToolRow($event)"
                (clear)="combineToolBodyIds.set([])">
              <button class="btn panel-flip"
                      data-testid="combine-pick-tool"
                      [class.active]="combinePickTarget() === 'tool' && facePickMode()"
                      (click)="setCombinePickTarget('tool')">
                <mat-icon>{{ combinePickTarget() === 'tool' && facePickMode() ? 'touch_app' : 'add' }}</mat-icon>
                Pick tools via face
              </button>
            </cad-selection-list>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitCombine()"
                      (click)="commitCombineSidebar()"
                      data-testid="combine-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelCombineSidebar()"
                      data-testid="combine-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Hole Wizard sidebar — REQ 663. Click faces in the viewer
             to drop holes at the click point; the face normal becomes
             the hole axis. Numeric fields show the spec value as the
             placeholder; entering a number overrides it. -->
        <ng-container *ngIf="holeSidebar() as hCtx">
          <div class="tool-panel" data-testid="hole-sidebar">
            <h3 class="panel-title">
              <mat-icon>radio_button_unchecked</mat-icon>
              {{ hCtx.editingFeatureId ? 'Edit Hole' : 'Hole Wizard' }}
            </h3>
            <p class="panel-hint">Click a point (a body vertex) to place a hole there; the face under the cursor sets the hole axis (into the body). Use "New sketch" below to lay out points first.</p>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">category</mat-icon>
                <span class="field-label">Hole type</span>
              </div>
              <select class="panel-input"
                      data-testid="hole-type-select"
                      aria-label="Hole type"
                      [value]="holeType()"
                      (change)="onHoleTypeChange($any($event.target).value)">
                <option value="drill">Simple Drill</option>
                <option value="counterbore">Counterbore</option>
                <option value="countersink">Countersink</option>
                <option value="tapped">Tapped</option>
              </select>
            </div>

            <div class="panel-field">
              <div class="field-header">
                <mat-icon class="field-icon">straighten</mat-icon>
                <span class="field-label">Standard</span>
              </div>
              <select class="panel-input"
                      data-testid="hole-standard-select"
                      aria-label="Hole standard"
                      [value]="holeStandard()"
                      (change)="onHoleStandardChange($any($event.target).value)">
                <!-- REQ 1105 — Simple Drill: Metric (free Ø) / Imperial (drill sizes). -->
                <ng-container *ngIf="holeType() === 'drill'">
                  <option value="metric" [selected]="holeStandard() === 'metric'">Metric</option>
                  <option value="imperial" [selected]="holeStandard() === 'imperial'">Imperial</option>
                </ng-container>
                <ng-container *ngIf="holeType() !== 'drill'">
                  <option value="iso" [selected]="holeStandard() === 'iso'">ISO metric</option>
                  <option value="ansi" [selected]="holeStandard() === 'ansi'">ANSI inch</option>
                </ng-container>
              </select>
            </div>

            <div class="panel-field">
              <div class="field-header">
                <mat-icon class="field-icon">tag</mat-icon>
                <span class="field-label">{{ holeStandard() === 'metric' ? 'Diameter (mm)' : 'Size' }}</span>
              </div>
              <input *ngIf="holeStandard() === 'metric'"
                     type="number" min="0.01" step="0.1"
                     class="panel-input"
                     data-testid="hole-metric-diameter"
                     aria-label="Drill diameter (mm)"
                     [value]="holeSize()"
                     (input)="holeSize.set($any($event.target).value.trim())" />
              <select *ngIf="holeStandard() !== 'metric'" class="panel-input"
                      data-testid="hole-size-select"
                      aria-label="Hole size"
                      [value]="holeSize()"
                      (change)="holeSize.set($any($event.target).value)">
                <option *ngFor="let opt of holeSizeOptions()" [value]="opt.key" [selected]="opt.key === holeSize()">{{ opt.label }}</option>
              </select>
            </div>

            <div class="panel-field">
              <div class="field-header">
                <mat-icon class="field-icon">vertical_align_bottom</mat-icon>
                <span class="field-label">End condition</span>
              </div>
              <select class="panel-input"
                      data-testid="hole-end-select"
                      aria-label="Hole end condition"
                      [value]="holeEndKind()"
                      (change)="holeEndKind.set($any($event.target).value)">
                <option value="throughAll">Through all</option>
                <option value="blind">Blind</option>
              </select>
              <input *ngIf="holeEndKind() === 'blind'"
                     type="number" min="0.01" step="0.5"
                     class="panel-input"
                     data-testid="hole-depth-input"
                     aria-label="Blind depth (mm)"
                     [value]="holeDepth()"
                     (input)="holeDepth.set(+$any($event.target).value)" />
            </div>

            <!-- Per-dimension overrides. Empty input = use spec value
                 (shown as placeholder). Number = override. -->
            <div class="panel-field">
              <div class="field-header">
                <mat-icon class="field-icon">tune</mat-icon>
                <span class="field-label">Dimension overrides (mm)</span>
              </div>
              <label class="hole-override-row" *ngIf="holeStandard() !== 'metric'">
                <span>Drill Ø</span>
                <input type="number" min="0.01" step="0.1"
                       class="panel-input"
                       data-testid="hole-drill-d-override"
                       [placeholder]="holeSpecDrillDia().toFixed(2)"
                       [value]="holeDrillDiaOverride() ?? ''"
                       (input)="setOverride('drillDia', $any($event.target).value)" />
              </label>
              <ng-container *ngIf="holeType() === 'counterbore'">
                <label class="hole-override-row">
                  <span>CBORE Ø</span>
                  <input type="number" min="0.01" step="0.1"
                         class="panel-input"
                         data-testid="hole-cbore-d-override"
                         [placeholder]="holeSpec_().counterboreDiameter.toFixed(2)"
                         [value]="holeCboreDiaOverride() ?? ''"
                         (input)="setOverride('cboreDia', $any($event.target).value)" />
                </label>
                <label class="hole-override-row">
                  <span>CBORE depth</span>
                  <input type="number" min="0.01" step="0.1"
                         class="panel-input"
                         data-testid="hole-cbore-depth-override"
                         [placeholder]="holeSpec_().counterboreDepth.toFixed(2)"
                         [value]="holeCboreDepthOverride() ?? ''"
                         (input)="setOverride('cboreDepth', $any($event.target).value)" />
                </label>
              </ng-container>
              <ng-container *ngIf="holeType() === 'countersink'">
                <label class="hole-override-row">
                  <span>CSK Ø</span>
                  <input type="number" min="0.01" step="0.1"
                         class="panel-input"
                         data-testid="hole-csk-d-override"
                         [placeholder]="holeSpec_().countersinkDiameter.toFixed(2)"
                         [value]="holeCskDiaOverride() ?? ''"
                         (input)="setOverride('cskDia', $any($event.target).value)" />
                </label>
                <label class="hole-override-row">
                  <span>CSK angle°</span>
                  <input type="number" min="10" max="180" step="1"
                         class="panel-input"
                         data-testid="hole-csk-angle-override"
                         [placeholder]="holeSpec_().countersinkAngleDeg.toString()"
                         [value]="holeCskAngleOverride() ?? ''"
                         (input)="setOverride('cskAngle', $any($event.target).value)" />
                </label>
              </ng-container>
            </div>

            <cad-selection-list
                label="Placements"
                headerIcon="touch_app"
                testid="hole-placements"
                [rows]="holePlacementRows()"
                [active]="true"
                (remove)="removeHolePlacementRow($event)"
                (clear)="holePlacements.set([])">
              <p class="panel-hint" style="margin: 4px 0 0;">Click points (body vertices) in the viewer to add hole centers, or create a sketch of points below.</p>
            </cad-selection-list>

            <button class="btn"
                    style="width:100%; margin-top:6px;"
                    data-testid="hole-new-sketch"
                    [disabled]="readonly() || activeSketchId() !== null"
                    (click)="holeNewSketch()">
              <mat-icon>draw</mat-icon> New sketch (place points)
            </button>

            <div class="panel-field">
              <label class="panel-checkbox">
                <input type="checkbox"
                       data-testid="hole-flipped"
                       [checked]="holeFlipped()"
                       (change)="holeFlipped.set($any($event.target).checked)" />
                <span>Flip axis (point out of body)</span>
              </label>
            </div>

            <ng-container *ngTemplateOutlet="bodyScopeTpl"></ng-container>
            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitHole()"
                      (click)="commitHoleSidebar()"
                      data-testid="hole-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelHoleSidebar()"
                      data-testid="hole-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Move/Copy Body sidebar — REQ 667. Translate (XYZ) and/or
             rotate (axis + angle) the selected bodies; toggle Copy
             to keep originals + add transformed copies. -->
        <ng-container *ngIf="moveCopyBodySidebar() as mcCtx">
          <div class="tool-panel" data-testid="move-copy-body-sidebar">
            <h3 class="panel-title">
              <mat-icon>open_with</mat-icon>
              {{ mcCtx.editingFeatureId ? 'Edit Move/Copy' : 'Move/Copy Body' }}
            </h3>
            <p class="panel-hint">Translate is applied before rotation about the rotation-axis origin.</p>

            <cad-selection-list
                label="Bodies"
                headerIcon="view_in_ar"
                testid="move-copy-bodies"
                [rows]="moveCopyBodyRows()"
                [active]="true"
                (remove)="removeMoveCopyBodyRow($event)"
                (clear)="moveCopyBodyIds.set([])">
              <button class="btn panel-flip"
                      data-testid="move-copy-pick-body"
                      [class.active]="facePickMode() && !!moveCopyBodySidebar()"
                      (click)="facePickMode.set(!facePickMode())">
                <mat-icon>{{ facePickMode() ? 'touch_app' : 'add' }}</mat-icon>
                Pick body via face
              </button>
            </cad-selection-list>

            <div class="panel-field active">
              <div class="field-header">
                <mat-icon class="field-icon">north_east</mat-icon>
                <span class="field-label">Translate (mm)</span>
              </div>
              <div class="hole-override-row">
                <span>X</span>
                <input type="number" step="1" class="panel-input"
                       data-testid="move-copy-tx"
                       [value]="moveCopyTx()"
                       (input)="moveCopyTx.set(+$any($event.target).value || 0)" />
              </div>
              <div class="hole-override-row">
                <span>Y</span>
                <input type="number" step="1" class="panel-input"
                       data-testid="move-copy-ty"
                       [value]="moveCopyTy()"
                       (input)="moveCopyTy.set(+$any($event.target).value || 0)" />
              </div>
              <div class="hole-override-row">
                <span>Z</span>
                <input type="number" step="1" class="panel-input"
                       data-testid="move-copy-tz"
                       [value]="moveCopyTz()"
                       (input)="moveCopyTz.set(+$any($event.target).value || 0)" />
              </div>
            </div>

            <div class="panel-field">
              <label class="panel-checkbox">
                <input type="checkbox"
                       data-testid="move-copy-rotate-enabled"
                       [checked]="moveCopyRotateEnabled()"
                       (change)="moveCopyRotateEnabled.set($any($event.target).checked)" />
                <span>Rotate</span>
              </label>
              <ng-container *ngIf="moveCopyRotateEnabled()">
                <cad-selection-list
                    label="Rotation axis"
                    headerIcon="rotate_right"
                    testid="move-copy-axis"
                    emptyHint="Pick a straight edge or a datum axis"
                    [rows]="axisRows().moveCopy"
                    [active]="axisEdgePickSlot() === 'moveCopy'"
                    (remove)="clearAxis('moveCopy')">
                  <button class="btn panel-flip"
                          data-testid="move-copy-axis-pick"
                          [class.active]="axisEdgePickSlot() === 'moveCopy'"
                          (click)="toggleAxisPick('moveCopy')">
                    <mat-icon>{{ axisEdgePickSlot() === 'moveCopy' ? 'touch_app' : 'add' }}</mat-icon>
                    {{ axisEdgePickSlot() === 'moveCopy' ? 'Click an edge or axis (click here to stop)' : 'Pick edge or axis' }}
                  </button>
                </cad-selection-list>
                <div class="hole-override-row" style="margin-top: 6px;">
                  <span>Angle°</span>
                  <input type="number" step="1" class="panel-input"
                         data-testid="move-copy-angle"
                         [value]="moveCopyAngleDeg()"
                         (input)="moveCopyAngleDeg.set(+$any($event.target).value || 0)" />
                </div>
              </ng-container>
            </div>

            <div class="panel-field">
              <label class="panel-checkbox">
                <input type="checkbox"
                       data-testid="move-copy-copy"
                       [checked]="moveCopyCopy()"
                       (change)="moveCopyCopy.set($any($event.target).checked)" />
                <span>Copy (keep originals + add transformed copies)</span>
              </label>
            </div>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitMoveCopyBody()"
                      (click)="commitMoveCopyBodySidebar()"
                      data-testid="move-copy-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelMoveCopyBodySidebar()"
                      data-testid="move-copy-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <!-- Pattern sidebar — covers Mirror Feature, Linear Pattern,
             and Circular Pattern. The kind selector at top swaps the
             input fields without re-opening the sidebar. REQ 658. -->
        <ng-container *ngIf="patternSidebar() as pCtx">
          <div class="tool-panel" data-testid="pattern-sidebar">
            <h3 class="panel-title">
              <mat-icon>{{
                pCtx.kind === 'mirror' ? 'flip'
                  : pCtx.kind === 'linearPattern' ? 'grid_on'
                  : 'rotate_right'
              }}</mat-icon>
              {{ pCtx.editingFeatureId ? 'Edit ' : '' }}{{
                pCtx.kind === 'mirror' ? 'Mirror'
                  : pCtx.kind === 'linearPattern' ? 'Linear Pattern'
                  : 'Circular Pattern'
              }}
            </h3>
            <p class="panel-hint">
              {{
                pCtx.kind === 'mirror'
                  ? 'Reflect features or bodies across a plane.'
                  : pCtx.kind === 'linearPattern'
                  ? 'Translate copies of the current body along one or two directions.'
                  : 'Rotate copies of the current body around an axis.'
              }}
            </p>

            <!-- Mirror: plane first, then what to reflect (SolidWorks order). -->
            <ng-container *ngIf="pCtx.kind === 'mirror'">
              <cad-selection-list
                  style="cursor:pointer" (click)="setPatternPickTarget('plane')"
                  label="Mirror plane"
                  headerIcon="filter_none"
                  testid="pattern-plane"
                  [rows]="patternPlaneRows()"
                  [showCount]="false"
                  [active]="patternPickTarget() === 'plane'"
                  [emptyHint]="patternPickTarget() === 'plane' ? 'Click a face or datum plane, in the viewer or tree' : 'Not selected'"
                  (remove)="patternPlaneRef.set(null); setPatternPickTarget('plane')">
              </cad-selection-list>
            </ng-container>

            <!-- REQ 822 / 1031: repeat selected upstream features, or bodies -->
            <div class="panel-field active">
              <div class="sub-row">
                <span class="sub-label">{{ pCtx.kind === 'mirror' ? 'Mirror' : 'Pattern' }}</span>
                <div style="display: flex; gap: 4px;">
                  <button class="asm-chip" [class.on]="patternSeedKind() === 'features'"
                          data-testid="pattern-seed-features"
                          (click)="setPatternSeedKind('features')">Features</button>
                  <button class="asm-chip" [class.on]="patternSeedKind() === 'bodies'"
                          data-testid="pattern-seed-bodies"
                          (click)="setPatternSeedKind('bodies')">Bodies</button>
                </div>
              </div>
            </div>
            <ng-container *ngIf="patternSeedKind() === 'features'">
              <cad-selection-list
                  style="cursor:pointer" (click)="setPatternPickTarget('seeds')"
                  [label]="pCtx.kind === 'mirror' ? 'Features to mirror' : 'Features to pattern'"
                  headerIcon="account_tree"
                  testid="pattern-seeds"
                  [rows]="patternSeedRows()"
                  [active]="patternPickTarget() === 'seeds'"
                  [emptyHint]="patternPickTarget() === 'seeds' ? 'Click features in the tree, or a face in the viewer' : 'Click here, then a feature'"
                  (remove)="togglePatternSeed($event)"
                  (clear)="patternSeedFeatureIds.set([])">
              </cad-selection-list>
              <div class="panel-field">
                <button class="btn panel-flip"
                        data-testid="pattern-geometry"
                        [class.active]="patternGeometryPattern()"
                        (click)="patternGeometryPattern.set(!patternGeometryPattern())">
                  <mat-icon>{{ patternGeometryPattern() ? 'check_box' : 'check_box_outline_blank' }}</mat-icon>
                  Geometry pattern
                </button>
                <span class="panel-hint">
                  Copies the seed's finished geometry instead of re-running its
                  features per instance. Use when patterned instances overlap
                  (avoids duplicate faces); instances won't re-adapt to local geometry.
                </span>
              </div>
            </ng-container>
            <ng-container *ngIf="patternSeedKind() === 'bodies'">
              <ng-container *ngIf="pCtx.kind === 'mirror'; else patternBodyHint">
                <cad-selection-list
                    style="cursor:pointer" (click)="setPatternPickTarget('seeds')"
                    label="Bodies to mirror"
                    headerIcon="deployed_code"
                    testid="mirror-bodies"
                    [rows]="mirrorBodyRows()"
                    [active]="patternPickTarget() === 'seeds'"
                    [emptyHint]="patternPickTarget() === 'seeds' ? 'Click a face of a body, or a body in the tree' : 'Click here, then a body'"
                    (remove)="toggleMirrorBody($event)"
                    (clear)="mirrorBodyBodyIds.set([])">
                </cad-selection-list>
                <div class="panel-field">
                  <label class="panel-checkbox">
                    <input type="checkbox" data-testid="mirror-body-keep-originals"
                           [checked]="mirrorBodyKeepOriginals()"
                           (change)="mirrorBodyKeepOriginals.set($any($event.target).checked)" />
                    <span>Keep originals (uncheck to mirror in place)</span>
                  </label>
                  <label class="panel-checkbox" *ngIf="mirrorBodyKeepOriginals()">
                    <input type="checkbox" data-testid="mirror-body-merge"
                           [checked]="mirrorBodyMerge()"
                           (change)="mirrorBodyMerge.set($any($event.target).checked)" />
                    <span>Merge each mirror with its original</span>
                  </label>
                </div>
              </ng-container>
              <ng-template #patternBodyHint>
                <p class="panel-hint">Patterns the most recent body.</p>
              </ng-template>
            </ng-container>
            <!-- Linear: direction 1, optional direction 2 -->
            <ng-container *ngIf="pCtx.kind === 'linearPattern'">
              <cad-selection-list
                  label="Direction 1 axis"
                  headerIcon="north_east"
                  testid="pattern-dir1-axis"
                  emptyHint="Pick a straight edge or a datum axis"
                  [rows]="axisRows().dir1"
                  [active]="axisEdgePickSlot() === 'dir1'"
                  (remove)="clearAxis('dir1')">
                <button class="btn panel-flip"
                        data-testid="pattern-dir1-axis-pick"
                        [class.active]="axisEdgePickSlot() === 'dir1'"
                        (click)="toggleAxisPick('dir1')">
                  <mat-icon>{{ axisEdgePickSlot() === 'dir1' ? 'touch_app' : 'add' }}</mat-icon>
                  {{ axisEdgePickSlot() === 'dir1' ? 'Click an edge or axis (click here to stop)' : 'Pick edge or axis' }}
                </button>
              </cad-selection-list>
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">straighten</mat-icon>
                  <span class="field-label">Spacing</span>
                </div>
                <app-dim-input
                  testid="pattern-dir1-spacing"
                  ariaLabel="Direction 1 spacing"
                  [unit]="defaultUnit()"
                  [value]="patternDir1Spacing()"
                  [expression]="patternDir1SpacingExpression()"
                  [equationValues]="equationValues()"
                  (valueChange)="patternDir1Spacing.set($event)"
                  (expressionChange)="patternDir1SpacingExpression.set($event)" />
              </div>
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">tag</mat-icon>
                  <span class="field-label">Instances</span>
                </div>
                <app-dim-input
                  testid="pattern-dir1-count"
                  ariaLabel="Direction 1 instance count"
                  [value]="patternDir1Count()"
                  [expression]="patternDir1CountExpression()"
                  [equationValues]="equationValues()"
                  (valueChange)="patternDir1Count.set(_floorPositiveInt($event, 1))"
                  (expressionChange)="patternDir1CountExpression.set($event)" />
              </div>
              <div class="panel-field">
                <button class="btn panel-flip"
                        data-testid="pattern-dir1-flip"
                        [class.active]="patternDir1Flipped()"
                        (click)="patternDir1Flipped.set(!patternDir1Flipped())">
                  <mat-icon>swap_horiz</mat-icon>
                  {{ patternDir1Flipped() ? 'Direction 1: reversed' : 'Reverse direction 1' }}
                </button>
              </div>

              <div class="panel-field">
                <button class="btn panel-flip"
                        data-testid="pattern-dir2-enable"
                        [class.active]="patternDir2Enabled()"
                        (click)="patternDir2Enabled.set(!patternDir2Enabled())">
                  <mat-icon>{{ patternDir2Enabled() ? 'check_box' : 'check_box_outline_blank' }}</mat-icon>
                  Direction 2 (2D grid)
                </button>
              </div>
              <ng-container *ngIf="patternDir2Enabled()">
                <cad-selection-list
                    label="Direction 2 axis"
                    headerIcon="east"
                    testid="pattern-dir2-axis"
                    emptyHint="Pick a straight edge or a datum axis"
                    [rows]="axisRows().dir2"
                    [active]="axisEdgePickSlot() === 'dir2'"
                    (remove)="clearAxis('dir2')">
                  <button class="btn panel-flip"
                          data-testid="pattern-dir2-axis-pick"
                          [class.active]="axisEdgePickSlot() === 'dir2'"
                          (click)="toggleAxisPick('dir2')">
                    <mat-icon>{{ axisEdgePickSlot() === 'dir2' ? 'touch_app' : 'add' }}</mat-icon>
                    {{ axisEdgePickSlot() === 'dir2' ? 'Click an edge or axis (click here to stop)' : 'Pick edge or axis' }}
                  </button>
                </cad-selection-list>
                <div class="panel-field active">
                  <div class="field-header">
                    <mat-icon class="field-icon">straighten</mat-icon>
                    <span class="field-label">Spacing</span>
                  </div>
                  <app-dim-input
                    testid="pattern-dir2-spacing"
                    ariaLabel="Direction 2 spacing"
                    [unit]="defaultUnit()"
                    [value]="patternDir2Spacing()"
                    [expression]="patternDir2SpacingExpression()"
                    [equationValues]="equationValues()"
                    (valueChange)="patternDir2Spacing.set($event)"
                    (expressionChange)="patternDir2SpacingExpression.set($event)" />
                </div>
                <div class="panel-field active">
                  <div class="field-header">
                    <mat-icon class="field-icon">tag</mat-icon>
                    <span class="field-label">Instances</span>
                  </div>
                  <app-dim-input
                    testid="pattern-dir2-count"
                    ariaLabel="Direction 2 instance count"
                    [value]="patternDir2Count()"
                    [expression]="patternDir2CountExpression()"
                    [equationValues]="equationValues()"
                    (valueChange)="patternDir2Count.set(_floorPositiveInt($event, 1))"
                    (expressionChange)="patternDir2CountExpression.set($event)" />
                </div>
                <div class="panel-field">
                  <button class="btn panel-flip"
                          data-testid="pattern-dir2-flip"
                          [class.active]="patternDir2Flipped()"
                          (click)="patternDir2Flipped.set(!patternDir2Flipped())">
                    <mat-icon>swap_horiz</mat-icon>
                    {{ patternDir2Flipped() ? 'Direction 2: reversed' : 'Reverse direction 2' }}
                  </button>
                </div>
              </ng-container>
            </ng-container>

            <!-- Circular: axis + count + mode + angle -->
            <ng-container *ngIf="pCtx.kind === 'circularPattern'">
              <cad-selection-list
                  label="Rotation axis"
                  headerIcon="rotate_right"
                  testid="pattern-circ-axis"
                  emptyHint="Pick a straight edge or a datum axis"
                  [rows]="axisRows().circ"
                  [active]="axisEdgePickSlot() === 'circ'"
                  (remove)="clearAxis('circ')">
                <button class="btn panel-flip"
                        data-testid="pattern-circ-axis-pick"
                        [class.active]="axisEdgePickSlot() === 'circ'"
                        (click)="toggleAxisPick('circ')">
                  <mat-icon>{{ axisEdgePickSlot() === 'circ' ? 'touch_app' : 'add' }}</mat-icon>
                  {{ axisEdgePickSlot() === 'circ' ? 'Click an edge or axis (click here to stop)' : 'Pick edge or axis' }}
                </button>
              </cad-selection-list>
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">tune</mat-icon>
                  <span class="field-label">Spacing mode</span>
                </div>
                <select class="panel-input"
                        data-testid="pattern-circ-mode"
                        aria-label="Spacing mode"
                        [value]="patternCircMode()"
                        (change)="patternCircMode.set($any($event.target).value)">
                  <option value="equalSpacing">Equal spacing (divide total angle)</option>
                  <option value="specifiedAngle">Specified angle (between copies)</option>
                </select>
              </div>
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">architecture</mat-icon>
                  <span class="field-label">{{ patternCircMode() === 'equalSpacing' ? 'Total angle' : 'Step angle' }}</span>
                </div>
                <app-dim-input
                  testid="pattern-circ-angle"
                  ariaLabel="Circular pattern angle"
                  unit="deg"
                  [value]="patternCircAngleDeg()"
                  [expression]="patternCircAngleExpression()"
                  [equationValues]="equationValues()"
                  (valueChange)="patternCircAngleDeg.set($event)"
                  (expressionChange)="patternCircAngleExpression.set($event)" />
              </div>
              <div class="panel-field active">
                <div class="field-header">
                  <mat-icon class="field-icon">tag</mat-icon>
                  <span class="field-label">Instances (including source)</span>
                </div>
                <app-dim-input
                  testid="pattern-circ-count"
                  ariaLabel="Instance count"
                  [value]="patternCircCount()"
                  [expression]="patternCircCountExpression()"
                  [equationValues]="equationValues()"
                  (valueChange)="patternCircCount.set(_floorPositiveInt($event, 2))"
                  (expressionChange)="patternCircCountExpression.set($event)" />
              </div>
              <div class="panel-field">
                <button class="btn panel-flip"
                        data-testid="pattern-circ-flip"
                        [class.active]="patternCircFlipped()"
                        (click)="patternCircFlipped.set(!patternCircFlipped())">
                  <mat-icon>swap_horiz</mat-icon>
                  {{ patternCircFlipped() ? 'Reversed' : 'Reverse direction' }}
                </button>
              </div>
            </ng-container>

            <div class="panel-actions">
              <button class="btn btn-primary"
                      [disabled]="!canCommitPattern()"
                      (click)="commitPatternSidebar()"
                      data-testid="pattern-apply">
                <mat-icon>check</mat-icon> OK
              </button>
              <button class="btn"
                      (click)="cancelPatternSidebar()"
                      data-testid="pattern-cancel">
                <mat-icon>close</mat-icon> Cancel
              </button>
            </div>
          </div>
        </ng-container>

        <ng-container *ngIf="measureSidebar()">
          <div class="tool-panel" data-testid="measure-sidebar">
            <h3 class="panel-title">
              <mat-icon>straighten</mat-icon>
              Measure
            </h3>
            <p class="panel-hint">Click vertices, edges, or faces in the viewer. Click again to deselect.</p>
            <cad-selection-list
                label="Picks"
                headerIcon="ads_click"
                testid="measure"
                [rows]="measureSelectionRows()"
                [active]="true"
                (remove)="removeMeasureItem($event)"
                (clear)="measureItems.set([])">
            </cad-selection-list>
            <div class="panel-field active" *ngIf="measureResult().summary || measureResult().rows.length > 0">
              <div class="field-header">
                <mat-icon class="field-icon">calculate</mat-icon>
                <span class="field-label">Result</span>
              </div>
              <p class="panel-hint" *ngIf="measureResult().summary">{{ measureResult().summary }}</p>
              <div class="measure-rows" *ngIf="measureResult().rows.length > 0">
                <div class="measure-row" *ngFor="let row of measureResult().rows" data-testid="measure-result-row">
                  <span class="measure-row-label">{{ row.label }}</span>
                  <span class="measure-row-value">{{ row.value }}</span>
                </div>
              </div>
            </div>
            <div class="panel-actions">
              <button class="btn"
                      (click)="closeMeasureSidebar()"
                      data-testid="measure-close">
                <mat-icon>close</mat-icon> Close
              </button>
            </div>
          </div>
        </ng-container>

        <div class="viewport-wrap">
          <!-- Kernel offline: the kernel produces geometry, so with it down we
               render nothing (displayedGeometry → empty) and say so here. -->
          <div class="kernel-offline-overlay" *ngIf="!kernelOnline()" data-testid="kernel-offline-overlay">
            <mat-icon>cloud_off</mat-icon>
            <div class="koo-title">CAD kernel offline</div>
            <div class="koo-sub">Geometry can’t be generated. Reconnecting…</div>
          </div>
          <!-- Status banners — short label, the full hint in the tooltip. -->
          <div class="viewport-banners" data-fit-avoid
               *ngIf="activeSketchId() !== null || readonly() || showStaleDirtyBanner() || lockedByOther() || inContextAssemblyId()">
            <!-- Active-sketch banner with quick exit -->
            <span class="vp-banner tone-info" data-testid="sketch-mode-banner" *ngIf="activeSketchId() !== null"
                  matTooltip="Editing a sketch — right-drag orbits, middle-drag pans" matTooltipPosition="below">
              <mat-icon>draw</mat-icon>Sketch mode
              <button class="vp-banner-action" data-testid="exit-sketch" (click)="onExitSketch()"
                      matTooltip="Exit the sketch">Exit</button>
            </span>
            <span class="vp-banner tone-info" data-testid="in-context-banner" *ngIf="inContextAssemblyId()"
                  matTooltip="Editing this part inside its assembly — other components show as ghosts"
                  matTooltipPosition="below">
              <mat-icon>account_tree</mat-icon>In context
              <button class="vp-banner-action" data-testid="exit-in-context" (click)="exitInContext()"
                      matTooltip="Return to the assembly editor">Back</button>
              <button class="vp-banner-action" data-testid="toggle-context-visibility" (click)="toggleContextVisible()"
                      [matTooltip]="contextVisible() ? 'Hide the assembly context' : 'Show the assembly context'"
                      [attr.aria-label]="contextVisible() ? 'Hide context' : 'Show context'">
                <mat-icon>{{ contextVisible() ? 'visibility' : 'visibility_off' }}</mat-icon>
              </button>
              <button class="vp-banner-action" data-testid="leave-context" (click)="leaveContext()"
                      matTooltip="Drop the assembly ghosts and keep editing this part standalone">Leave</button>
            </span>
            <span class="vp-banner" data-testid="readonly-banner" *ngIf="readonly()"
                  [ngClass]="'tone-' + readonlyBanner().tone"
                  [matTooltip]="readonlyHint()" matTooltipPosition="below">
              <mat-icon>{{ readonlyBanner().icon }}</mat-icon>{{ readonlyBanner().label }}
              <button class="vp-banner-action" data-testid="exit-commit-view" *ngIf="viewingCommit()"
                      (click)="exitCommitView()" matTooltip="Return to the live working copy">Exit</button>
            </span>
            <!-- REQ 877 — stale uncommitted work: dirty + no content save for 4 h -->
            <span class="vp-banner tone-warn" data-testid="vcs-stale-dirty" *ngIf="showStaleDirtyBanner()"
                  [matTooltip]="'Uncommitted changes for ' + staleAgeLabel() + ' — check in to protect your work'"
                  matTooltipPosition="below">
              <mat-icon>schedule</mat-icon>Unchecked-in · {{ staleAgeLabel() }}
              <button class="vp-banner-action" (click)="onCheckin()">Check in</button>
              <button class="vp-banner-action" (click)="dismissStaleDirty()" matTooltip="Dismiss" aria-label="Dismiss">✕</button>
            </span>
            <span class="vp-banner tone-error" data-testid="vcs-lock-foreign"
                  *ngIf="lockedByOther() && readonlyBanner().label !== 'Checked out by other'"
                  matTooltip="Checked out by another user — read-only until they check in" matTooltipPosition="below">
              <mat-icon>lock_person</mat-icon>Checked out by other
            </span>
          </div>
          <ng-container *ngIf="!loading(); else loadingTpl">
            <app-cad-viewer
              *ngIf="!harnessMode()"
              #viewer
              [geometry]="displayedGeometry()"
              [faceColors]="faceColors()"
              [transparentFaces]="transparentFaces()"
              [referenceGeometry]="contextVisible() ? referenceOverlay() : null"
              [selected]="selected()"
              [normalToPlane]="normalToPlane()"
              [selectedFeatures]="viewerSelectedFeatures()"
              [selectedDatums]="selectedDatums()"
              [sectionPlane]="assemblyMode() ? asm.sectionPlane() : partSectionPlane()"
              [pickedFaceIds]="assemblyMode() ? asm.pickedFaceIds() : pickedFaceIdsForViewer()"
              [assemblyDrag]="assemblyMode() && !asm.explodeEnabled()"
              [draggableInstanceIds]="asm.draggableInstanceIds()"
              [pickedEdgeIds]="pickedEdgeIdsForViewer()"
              [pickedVertexIds]="pickedVertexIdsForViewer()"
              [loading]="regenLoading()"
              [loadProgress]="regenError() || regenProgressText()"
              [sketchDoc]="doc()"
              [activeSketchId]="activeSketchId()"
              [sketchPreview]="sketchPreview()"
              [selectedSketchEntities]="sketchEditorSelection()"
              [hoveredSketchEntityId]="sketchEditor.hoveredEntityId()"
              [debugVisible]="debugVisible()"
              [showInfluence]="showInfluence()"
              [frontendBuild]="buildMarker"
              [kernelBuild]="kernelBuild()"
              [sketchCandidates]="activeSketchCandidates()"
              [mirrorAxisId]="sketchEditor.mirrorAxisId()"
              [activeSketchDof]="activeSketchDof()"
              [determinedEntities]="determinedEntities()"
              [conflictEntityIds]="sketchConflictEntityIds()"
              [conflictConstraintIds]="sketchConflictConstraintIds()"
              [pendingDimDatumId]="sketchPendingDimDatumId()"
              [editingDimensionId]="editingDimensionId()"
              [drivenDimensions]="drivenSketchDimensions()"
              [selectedConstraintId]="selectedConstraintId()"
              [defaultUnit]="defaultUnit()"
              [defaultView]="model()?.defaultView ?? null"
              (saveDefaultView)="onSaveDefaultView($event)"
              [smartDimPreview]="smartDimPreview()"
              [displayMode]="displayMode()"
              [invertZoom]="invertZoom()"
              [profileFills]="profileFills()"
              [holePreviews]="holePreviews()"
              [cosmeticThreads]="cosmeticThreads()"
              [textVariables]="textVariables()"
              [profileFillsSelected]="extrudeSelectedRegions()"
              [profileFillsHovered]="extrudeHoveredRegion()"
              [vertexPickMode]="vertexPickMode() || mode() === 'pick-child-origin' || (assemblyMode() && asm.insertGhost() !== null && !asm.insertOriginMate())"
              [extraPickableVertices]="sketchPickableVertices()"
              [facePickMode]="assemblyMode() ? (asm.facePickActive() || asm.patternPick() !== null || mode() === 'pick-child-origin' || datumPlaneSidebar() !== null || datumPointSidebar() !== null) : facePickActive()"
              [planePickMode]="sketchPlanePickActive()"
              [facePickExcludeFeatureId]="extrudeSidebar()?.editingFeatureId ?? null"
              [axisPickMode]="axisPickMode()"
              [axisCandidates]="axisCandidates3D()"
              [selectedAxisId]="revolveAxisLineId()"
              [edgePickMode]="edgePickActive()"
              [preferSketchOverEdgePick]="sketchEntityClickWins()"
              [featurePreview]="featurePreview()"
              [edgeBlendPreview]="edgeBlendPreviewSig()"
              [datumPlanePreview]="datumPlanePreview()"
              [datumPointPreview]="datumPointPreview()"
              [patternPreview]="patternPreview()"
              [shellPreview]="shellPreview()"
              (profileFillClick)="toggleExtrudeRegion($event)"
              (profileFillHover)="extrudeHoveredRegion.set($event)"
              (vertexPicked)="onVertexPicked($event)"
              (vertexPickedAt)="onVertexPickedAt($event)"
              (facePicked)="onFacePicked($event)"
              (facePickedAt)="onFacePickedAt($event)"
              [placementGhost]="assemblyMode() ? asm.insertGhostView() : null"
              (placementGhostPlaced)="asm.placeInsertAt($event.point)"
              (axisPicked)="onAxisPicked($event)"
              (edgePicked)="onEdgePicked($event)"
              (crossPartEdgePicked)="onCrossPartEdgePicked($event)"
              (crossPartFacePicked)="onCrossPartFacePicked($event)"
              (crossPartVertexPicked)="onCrossPartVertexPicked($event)"
              (selectionChange)="onSelectionChange($event)"
              (featureClick)="onViewerFeatureClick($event)"
              (boxSelect)="onViewerBoxSelect($event)"
              (instanceDragEnd)="asm.dragMoveInstance($event.instanceId, $event.delta)"
              (featureContextMenu)="onViewerFeatureContextMenu($event)"
              (sketchClick)="onViewerSketchClick($event)"
              (sketchPointerDown)="onViewerSketchPointerDown($event)"
              (sketchPointerMove)="onViewerSketchPointerMove($event)"
              (sketchPointerUp)="onViewerSketchPointerUp($event)"
              (dimensionLabelClicked)="onDimensionLabelClicked($event)"
              (dimensionCommitted)="onDimensionCommitted($event)"
              (dimensionCanceled)="onDimensionCanceled()"
              (dimensionDragged)="onDimensionDragged($event)"
              (dimensionDeleteRequested)="onDimensionDeleteRequested($event)"
              (dimensionContextMenu)="onDimensionContextMenu($event)"
              (dimensionDoubleClicked)="onDimensionDoubleClicked($event)"
              (constraintIconClicked)="onConstraintIconClicked($event)">
            </app-cad-viewer>

            <!-- REQ 1067 — in harness mode the viewport is the 2D harness canvas. -->
            <app-harness-canvas
              *ngIf="harnessMode()"
              #harnessCanvas
              [harnessData]="hx.harnessData()"
              [activeTool]="hx.activeTool()"
              [gridEnabled]="hx.gridEnabled()"
              [gridSize]="20"
              [isLocked]="readonly()"
              [showSubHarnessBounds]="hx.showSubHarnessBounds()"
              (selectionChanged)="hx.onSelectionChanged($event)"
              (dataChanged)="hx.onDataChanged($event)"
              (connectorMoved)="hx.onConnectorMoved($event)"
              (cableMoved)="hx.onCableMoved($event)"
              (componentMoved)="hx.onComponentMoved($event)"
              (editConnector)="hx.onEditConnector($event)"
              (editCable)="hx.onEditCable($event)"
              (editComponent)="hx.onEditComponent($event)"
              (editChildConnector)="hx.onEditChildConnector($event)"
              (editChildCable)="hx.onEditChildCable($event)"
              (editChildComponent)="hx.onEditChildComponent($event)"
              (bringToFront)="hx.onBringToFront()"
              (moveForward)="hx.onMoveForward()"
              (moveBackward)="hx.onMoveBackward()"
              (sendToBack)="hx.onSendToBack()"
              (rotateSelected)="hx.rotateSelected(90)"
              (flipSelected)="hx.flipSelected()"
              (requestDelete)="hx.onDeleteSelected()"
              (requestToolChange)="hx.onCanvasToolChangeRequest($event)"
              (subHarnessDataChanged)="hx.onSubHarnessDataChanged($event)"
              (subHarnessEditModeChanged)="hx.onSubHarnessEditModeChanged($event)"
              (dragStart)="hx.onDragStart()"
              (dragEnd)="hx.onDragEnd()">
            </app-harness-canvas>

            <!-- REQ 623 — feature context menu, anchored at the cursor. -->
            <div class="ctx-anchor" #ctxAnchor
                 [style.left.px]="ctxMenuX()"
                 [style.top.px]="ctxMenuY()"
                 [matMenuTriggerFor]="featureCtxMenu"
                 [matMenuTriggerRestoreFocus]="false"></div>
            <mat-menu #featureCtxMenu="matMenu">
              <ng-container *ngIf="ctxMenuFeatureId() as fid">
                <button mat-menu-item data-testid="viewer-ctx-edit" (click)="onTreeAction({ action: 'edit-feature', featureId: fid })">
                  <mat-icon>edit</mat-icon> Edit…
                </button>
                <button mat-menu-item data-testid="viewer-ctx-rename" (click)="partTree()?.beginRenameFeature(fid)">
                  <mat-icon>drive_file_rename_outline</mat-icon> Rename
                </button>
                <!-- REQ 610/840: Suppress replaces Hide — hiding a solid
                     feature was regen-affecting and misread as render-only. -->
                <button mat-menu-item data-testid="viewer-ctx-suppress" (click)="onTreeAction({ action: 'toggle-feature-suppression', featureId: fid })">
                  <mat-icon>block</mat-icon> Suppress / Unsuppress
                </button>
                <button mat-menu-item data-testid="viewer-ctx-delete" (click)="onTreeAction({ action: 'delete-feature', featureId: fid })">
                  <mat-icon>delete</mat-icon> Delete
                </button>
              </ng-container>
            </mat-menu>

            <!-- REQ 872 — empty-space viewport menu: view actions at the cursor. -->
            <div class="ctx-anchor" #viewCtxAnchor
                 [style.left.px]="viewCtxMenuX()"
                 [style.top.px]="viewCtxMenuY()"
                 [matMenuTriggerFor]="viewCtxMenu"></div>
            <mat-menu #viewCtxMenu="matMenu">
              <button mat-menu-item data-testid="view-ctx-fit" (click)="viewerZoomToFit()">
                <mat-icon>fit_screen</mat-icon> Zoom to fit
              </button>
              <button mat-menu-item data-testid="view-ctx-normal-to" (click)="viewerNormalTo()">
                <mat-icon>crop_free</mat-icon> Normal to
              </button>
              <button mat-menu-item [matMenuTriggerFor]="displayModeMenu">
                <mat-icon>visibility</mat-icon> Display mode
              </button>
              <button mat-menu-item data-testid="view-ctx-invert-zoom" (click)="toggleInvertZoom()">
                <mat-icon>{{ invertZoom() ? 'check_box' : 'check_box_outline_blank' }}</mat-icon>
                Invert zoom
              </button>
            </mat-menu>
            <mat-menu #displayModeMenu="matMenu">
              <button *ngFor="let m of displayModes" mat-menu-item
                      [attr.data-testid]="'display-mode-' + m.mode"
                      (click)="displayMode.set(m.mode)">
                <mat-icon>{{ displayMode() === m.mode ? 'radio_button_checked' : 'radio_button_unchecked' }}</mat-icon>
                {{ m.label }}
              </button>
            </mat-menu>

            <!-- REQ 855 — dimension context menu, anchored at the cursor.
                 Right-click on a dim label opens this instead of deleting. -->
            <div class="ctx-anchor" #dimCtxAnchor
                 [style.left.px]="dimCtxMenuX()"
                 [style.top.px]="dimCtxMenuY()"
                 [matMenuTriggerFor]="dimCtxMenu"></div>
            <mat-menu #dimCtxMenu="matMenu">
              <ng-container *ngIf="dimCtxConstraintId() as cid">
                <button mat-menu-item data-testid="dim-ctx-edit" (click)="onDimensionDoubleClicked(cid)">
                  <mat-icon>edit</mat-icon> Edit value
                </button>
                <button mat-menu-item data-testid="dim-ctx-driven" (click)="onToggleDimensionDriven()">
                  <mat-icon>straighten</mat-icon> {{ dimCtxIsDriven() ? 'Make driving' : 'Make driven' }}
                </button>
                <button mat-menu-item data-testid="dim-ctx-delete" (click)="onDimensionDeleteRequested(cid)">
                  <mat-icon>delete</mat-icon> Delete
                </button>
              </ng-container>
            </mat-menu>

            <!-- Mode prompt at the top of the viewport -->
            <div class="mode-prompt" *ngIf="mode() !== 'idle' && activeSketchId() === null" data-testid="mode-prompt">
              <mat-icon>{{ promptIcon() }}</mat-icon>
              <span class="prompt-text">{{ promptText() }}</span>
              <button class="btn btn-text" (click)="setMode('idle')">Cancel</button>
            </div>


            <div class="quick-start" data-testid="quick-start" *ngIf="!quickStartDismissed() && partMode() && mode() === 'idle' && activeSketchId() === null && featureTree().features.length === 1 && sketchCount() === 0">
              <!-- REQ 988 — dismiss for this editor session. -->
              <button class="quick-start-close" data-testid="quick-start-close" aria-label="Close" matTooltip="Close" (click)="quickStartDismissed.set(true)">
                <mat-icon>close</mat-icon>
              </button>
              <h3>To get started</h3>
              <ol>
                <li>Click <strong>Sketch</strong> on the Features ribbon, then click a datum plane</li>
                <li>Switch to the <strong>Sketch</strong> ribbon and draw a closed shape</li>
                <li>Back on Features, click <strong>Extrude</strong> and pick that sketch</li>
              </ol>
              <p class="muted">Orbit: left-drag · Pan: shift-drag · Zoom: wheel · In sketch mode: left-click sketches, middle-drag orbits</p>
            </div>

            <!-- REQ 934 — empty-assembly call to action: prompt top-down modeling
                 when the assembly has no components yet. -->
            <div class="quick-start" data-testid="asm-empty-cta"
                 *ngIf="!quickStartDismissed() && assemblyMode() && mode() === 'idle' && activeSketchId() === null && asm.assembly() && asm.instances().length === 0">
              <button class="quick-start-close" data-testid="asm-empty-cta-close" aria-label="Close" matTooltip="Close" (click)="quickStartDismissed.set(true)">
                <mat-icon>close</mat-icon>
              </button>
              <h3>Start top-down modeling</h3>
              <p class="muted">Add a part positioned against your skeleton sketches or datums. Reference skeleton geometry with <strong>Convert Entities</strong> while modeling to link it to the assembly.</p>
              <div class="quick-start-actions">
                <button class="btn" data-testid="asm-empty-cta-add" (click)="onNewChildPartAction()">Add part</button>
                <button class="btn" data-testid="asm-empty-cta-insert" (click)="asm.togglePicker()">Insert part</button>
              </div>
            </div>

            <!-- Floating status overlay split into two translucent pill
                 groups (left + right) with a fully transparent gap between
                 them. Same HUD treatment as before — semi-transparent
                 plates sitting on the viewport rather than a strip
                 outside it. -->
            <div class="editor-footer" data-testid="cad-hud-ready" data-fit-avoid>
              <div class="footer-group footer-group-left">
                <app-category-badge data-testid="revision-badge" *ngIf="model()?.displayRevision"
                  [label]="'Rev ' + model()!.displayRevision + (model()?.released ? '' : '*')"
                  [matTooltip]="model()?.released ? 'Released revision (on main)' : 'Draft revision — releases as this number when approved'"
                  subtle />
                <span class="branch-badge" data-testid="cad-branch-badge" *ngIf="model()"
                  [matTooltip]="'On branch ' + currentBranch()">
                  <mat-icon svgIcon="cad-branch" class="branch-badge-ico"></mat-icon>{{ currentBranch() }}
                </span>
                <app-category-badge data-testid="workflow-badge" *ngIf="workflow()"
                  [label]="workflow()!.state"
                  [variant]="workflow()!.state==='approved' ? 'success' : workflow()!.state==='in_review' ? 'info' : 'warning'" />
                <!-- Verbose dev HUD — only shown in debug mode (bug_report toggle)
                     so the footer stays clean in normal use. -->
                <span class="footer-mode" data-testid="cad-hud-mode"
                      *ngIf="activeSketchId() === null && debugVisible()">
                  mode: {{ mode() }} · selected: {{ selected() || '(none)' }} · features: {{ featureTree().features.length }}
                </span>
                <span class="footer-mode footer-cursor"
                      data-testid="cad-hud-sketch-cursor"
                      *ngIf="activeSketchId() !== null && debugVisible()">
                  sketch · x: {{ formatCursorCoord(sketchCursor()?.x) }} · y: {{ formatCursorCoord(sketchCursor()?.y) }}
                </span>

                <!-- VCS status (actions live in the File ribbon tab) -->
                <span class="vcs-dirty" data-testid="vcs-dirty" *ngIf="isDirty()"
                      matTooltip="Uncommitted changes since the last check-in">● unsaved</span>
                <span class="footer-mode" data-testid="harness-saving" *ngIf="harnessMode() && hx.isSaving()">Saving…</span>
                <div class="vcs-commits-panel" data-testid="vcs-branches-panel" *ngIf="showBranches()">
                  <div class="vcs-commits-head">
                    <span>Branches</span>
                    <button class="vcs-commits-close" (click)="toggleBranches()">×</button>
                  </div>
                  <div class="vcs-commits-empty" *ngIf="!branches().length">No branches yet — check in first.</div>
                  <ul class="vcs-commits-list">
                    <li *ngFor="let b of branches()">
                      <span class="vcs-commit-msg">{{ b.name }}<span *ngIf="b.name===currentBranch()" class="vcs-cur"> · current</span></span>
                      <button class="vcs-mini" *ngIf="b.name!==currentBranch()" (click)="onSwitchBranch(b.name)">switch</button>
                      <button class="vcs-mini" *ngIf="b.name!=='main' && b.name!==currentBranch()" (click)="onArchiveBranch(b.name)">archive</button>
                    </li>
                  </ul>
                  <div class="vcs-branch-actions">
                    <button class="btn" (click)="onCreateBranch()">+ New branch</button>
                    <button class="btn" *ngIf="partMode()" (click)="onCherryPick()">Cherry-pick…</button>
                  </div>
                </div>
                <div class="vcs-commits-panel" data-testid="vcs-compare-panel" *ngIf="showCompare()">
                  <div class="vcs-commits-head">
                    <span>Compare commits</span>
                    <button class="vcs-commits-close" (click)="toggleCompare()">×</button>
                  </div>
                  <div class="vcs-compare-pickers">
                    <select [ngModel]="diffA()" (ngModelChange)="diffA.set($event)">
                      <option [ngValue]="null">— from —</option>
                      <option *ngFor="let c of commits()" [ngValue]="c.hash">{{ shortHash(c.hash) }} · {{ c.message }}</option>
                    </select>
                    <select [ngModel]="diffB()" (ngModelChange)="diffB.set($event)">
                      <option [ngValue]="null">— to —</option>
                      <option *ngFor="let c of commits()" [ngValue]="c.hash">{{ shortHash(c.hash) }} · {{ c.message }}</option>
                    </select>
                    <button class="btn" [disabled]="!diffA() || !diffB()" (click)="runDiff()">Diff</button>
                  </div>
                  <ul class="vcs-commits-list" *ngIf="diffResult()">
                    <li *ngFor="let e of diffResult()!.entries"
                        [class.diff-added]="e.status==='added'"
                        [class.diff-removed]="e.status==='removed'"
                        [class.diff-modified]="e.status==='modified'">
                      <span class="vcs-commit-msg">{{ e.name }}</span>
                      <span class="vcs-commit-hash">{{ e.status }}</span>
                      <button class="vcs-mini" *ngIf="!assemblyMode() && e.name.startsWith('feature:') && (e.status==='added' || e.status==='modified')"
                              (click)="cherryPickEntry(e.name)">cherry-pick</button>
                    </li>
                  </ul>
                </div>
                <span class="kernel-badge"
                      data-testid="kernel-badge"
                      *ngIf="regenLoading() || !kernelOnline()"
                      [class.streaming]="regenLoading() && kernelOnline()"
                      [class.disconnected]="!kernelOnline()"
                      [matTooltip]="kernelBadgeTooltip()">
                  <span class="kernel-dot"></span>
                  {{ kernelBadgeLabel() }}
                </span>
                @if (assemblyMode() && asm.constraintState(); as cs) {
                  <span class="cstate-badge" [class.under]="cs.state === 'under'" [class.fully]="cs.state === 'fully'" [class.over]="cs.state === 'over'">
                    {{ cs.state === 'fully' ? 'Fully constrained' : cs.state === 'over' ? 'Over-constrained' : ('Under-constrained · ' + cs.dof + ' DOF') }}
                  </span>
                }
              </div>

              <span class="footer-gap"></span>

              <button class="footer-volume"
                      type="button"
                      data-testid="footer-volume"
                      *ngIf="totalVolumeMm3() > 0"
                      matTooltip="Click to copy full-precision mm³ value to clipboard"
                      (click)="copyTotalVolume()">
                <mat-icon class="footer-volume-icon">view_in_ar</mat-icon>
                {{ totalVolumeLabel() }}
              </button>

              <div class="footer-group footer-group-right">
                <span class="footer-mode" data-testid="harness-footer-tool" *ngIf="harnessMode()">{{ harnessToolLabel() }} · {{ hx.zoomLevel() }}%</span>
                <ng-container *ngIf="!harnessMode()">
                <button class="icon-btn footer-icon-btn"
                        data-testid="debug-toggle"
                        [class.active-pick]="debugVisible()"
                        matTooltip="Toggle pick-debug overlay + build markers"
                        (click)="toggleDebug()">
                  <mat-icon>bug_report</mat-icon>
                </button>
                <button class="icon-btn footer-icon-btn"
                        data-testid="filter-face"
                        [class.active-pick]="facePickMode()"
                        matTooltip="Select faces only"
                        (click)="toggleSelectionFilter('face')">
                  <mat-icon>crop_din</mat-icon>
                </button>
                <button class="icon-btn footer-icon-btn"
                        data-testid="filter-edge"
                        [class.active-pick]="edgePickMode()"
                        matTooltip="Select edges only"
                        (click)="toggleSelectionFilter('edge')">
                  <mat-icon>polyline</mat-icon>
                </button>
                <button class="icon-btn footer-icon-btn"
                        data-testid="filter-vertex"
                        [class.active-pick]="vertexPickMode()"
                        matTooltip="Select vertices only"
                        (click)="toggleSelectionFilter('vertex')">
                  <mat-icon>fiber_manual_record</mat-icon>
                </button>
                </ng-container>
                <button class="icon-btn footer-icon-btn"
                        data-testid="fullscreen-toggle"
                        matTooltip="{{ fullscreen() ? 'Exit full screen' : 'Full screen' }}"
                        (click)="toggleFullscreen()">
                  <mat-icon>{{ fullscreen() ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon>
                </button>
                <mat-form-field *ngIf="!harnessMode()" appearance="outline" class="unit-field" subscriptSizing="dynamic">
                  <mat-select
                      data-testid="unit-select"
                      [value]="defaultUnit()"
                      (selectionChange)="setDefaultUnit($event.value)"
                      [disabled]="readonly()"
                      matTooltip="Default unit (type a unit suffix on any value to override per-dim)">
                    <mat-option value="mm">mm</mat-option>
                    <mat-option value="um">µm</mat-option>
                    <mat-option value="in">in</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>
            </div>
          </ng-container>

          <ng-template #loadingTpl>
            <div class="loading">
              <mat-spinner diameter="48"></mat-spinner>
              <p>Loading CAD model…</p>
            </div>
          </ng-template>
        </div>

        <!-- REQ 1073 — Part info sidebar, to the right of the viewport (all modes). -->
        @if (showPartInfo()) {
          <app-cad-part-info-panel [partID]="infoPartID()" (closed)="showPartInfo.set(false)" (partSaved)="onPartInfoSaved($event)" />
        }
      </div>
    </div>
  `,
  styles: [`
    /* Fill the parent (main.content inside the app nav, which is already
       100vh minus the toolbar). An explicit min-height of 100vh here
       overflows that container by the toolbar's height and pushes the
       feature-tree's bottom off the bottom of the screen. */
    .cad-editor { display: flex; flex-direction: column; height: 100%; min-height: 0; background: #1e1e2e; color: #ddd; }
    /* Force-landscape prompt — hidden except on touch devices in portrait. */
    .rotate-to-landscape { display: none; }
    @media (orientation: portrait) and (pointer: coarse) {
      .rotate-to-landscape {
        position: fixed; inset: 0; z-index: 10000; display: flex;
        flex-direction: column; align-items: center; justify-content: center;
        gap: 18px; padding: 24px; text-align: center;
        background: #1e1e2e; color: #ddd;
      }
      .rotate-to-landscape mat-icon {
        font-size: 72px; width: 72px; height: 72px; color: #42a5f5;
        animation: rotate-hint 2.2s ease-in-out infinite;
      }
      .rotate-to-landscape p { font-size: 16px; line-height: 1.4; max-width: 280px; margin: 0; }
    }
    @keyframes rotate-hint { 0%, 60%, 100% { transform: rotate(0deg); } 30% { transform: rotate(-90deg); } }
    .cad-editor.fullscreen { position: fixed; inset: 0; z-index: 9999; }
    /* Floating status overlay across the bottom of the viewport. The bar
       itself is fully transparent — only the left and right groups carry
       the HUD plate (rgba black), so the empty middle reveals whatever's
       in the cad viewport behind it. Pointer-events stay off the bar so
       clicks in the gap fall through to the viewport's orbit/pan/zoom. */
    /* Footer height scales with viewport height (clamped) so it stays small on
       short screens like landscape phones — large width, small height — that a
       width-only rule would miss. */
    .editor-footer { position: absolute; left: 8px; right: 8px; bottom: 8px; display: flex; align-items: center; gap: 8px; font-size: clamp(9px, 1.6vh, 12px); min-height: clamp(20px, 4vh, 28px); pointer-events: none; z-index: 5; }
    /* Short OR narrow screen: shrink the footer + hide the verbose dev HUD so it
       doesn't eat the viewport; the status group scrolls inside its capped
       width instead of overflowing; view buttons stay put. */
    @media (max-width: 768px), (max-height: 540px) {
      .editor-footer { left: 4px; right: 4px; bottom: 4px; gap: 4px; font-size: 11px; min-height: 24px; }
      .editor-footer .footer-group { padding: 3px 7px; gap: 6px; min-height: 24px; }
      .editor-footer .footer-gap { display: none; }
      .editor-footer .footer-group-right { margin-left: auto; }
      .editor-footer .footer-group-left { overflow-x: auto; max-width: 56vw; -webkit-overflow-scrolling: touch; }
      .editor-footer .footer-mode:not(.footer-cursor) { display: none; }
      .editor-footer .kernel-badge { display: none; }
      .editor-footer .unit-field { width: 72px; }
    }
    .footer-volume {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 3px 10px;
      background: rgba(30, 30, 40, 0.75);
      border: 1px solid #3a3a52;
      border-radius: 12px;
      color: #ddd;
      font-family: ui-monospace, monospace;
      font-size: 12px;
      cursor: pointer;
      pointer-events: auto;
      transition: background 0.1s, border-color 0.1s;
    }
    .footer-volume:hover { background: rgba(50, 50, 70, 0.85); border-color: #555; }
    .footer-volume:active { background: rgba(66, 165, 245, 0.25); border-color: #42a5f5; }
    .footer-volume-icon { font-size: 14px; width: 14px; height: 14px; opacity: 0.75; }
    .editor-footer .footer-group { display: flex; align-items: center; gap: 8px; padding: clamp(2px, 0.5vh, 4px) 10px; background: rgba(0,0,0,0.35); border-radius: 4px; min-height: clamp(20px, 4vh, 28px); pointer-events: auto; }
    .editor-footer .footer-gap { flex: 1; }
    .editor-footer .footer-mode { font-family: monospace; opacity: 0.8; }
    .editor-footer .footer-icon-btn { width: 26px; height: 26px; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
    .editor-footer .footer-icon-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .editor-footer .footer-icon-btn.active-pick { background: rgba(66, 165, 245, 0.35); color: #fff; }
    /* Edge-pick banner overlay — sits at the top of the viewport with the
       same translucent black plate the footer uses, monospace font for the
       numbers. */
    .edge-pick-banner { position: absolute; top: 8px; left: 8px; background: rgba(0,0,0,0.55); color: #ddd; padding: 8px 12px; border-radius: 4px; font-size: 12px; font-family: monospace; z-index: 5; max-width: 340px; }
    .edge-pick-banner .edge-pick-hint { display: flex; align-items: center; gap: 6px; color: #42a5f5; font-family: inherit; font-size: 12px; margin-bottom: 6px; }
    .edge-pick-banner .edge-pick-hint mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .edge-pick-banner .edge-pick-info > div { line-height: 1.5; }
    .edge-pick-banner .edge-pick-info strong { color: #ffb74d; font-weight: 500; }
    .editor-footer .unit-field { width: 96px; font-size: 12px; }
    .editor-footer .unit-field ::ng-deep .mat-mdc-form-field-infix { padding-top: 4px !important; padding-bottom: 4px !important; min-height: 0; }
    .editor-footer .unit-field ::ng-deep .mat-mdc-form-field-subscript-wrapper { display: none; }
    .spacer { flex: 1; }
    .revision-badge { padding: 4px 10px; background: #3a3a52; border-radius: 4px; font-weight: 600; }
    .state-badge { padding: 4px 10px; border-radius: 4px; font-size: 12px; text-transform: uppercase; font-weight: 600; white-space: nowrap; }
    .state-badge.draft { background: #fff3e0; color: #e65100; }
    .state-badge.review { background: #e3f2fd; color: #1565c0; }
    .state-badge.released { background: #e8f5e9; color: #2e7d32; }
    .viewport-banners { position: absolute; top: 8px; left: 8px; z-index: 6; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; max-width: 45%; }
    .vp-banner { --tone: #9e9e9e; display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 4px 0 8px; background: rgba(30,30,30,0.88); border-left: 3px solid var(--tone); border-radius: 4px; color: #eee; font-size: 12px; font-weight: 500; white-space: nowrap; cursor: default; }
    .vp-banner:not(:has(.vp-banner-action)) { padding-right: 10px; }
    .vp-banner mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--tone); }
    .vp-banner.tone-info { --tone: #42a5f5; }
    .vp-banner.tone-warn { --tone: #ffb74d; }
    .vp-banner.tone-error { --tone: #ef5350; }
    .vp-banner-action { background: none; border: none; color: var(--tone); font-size: 12px; font-weight: 600; padding: 2px 6px; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; }
    .vp-banner-action:hover { background: rgba(255,255,255,0.08); }
    .branch-badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; background: rgba(66,165,245,0.18); color: #8fc6f5; border-radius: 4px; font-size: 12px; font-weight: 500; }
    .branch-badge-ico { font-size: 14px; width: 14px; height: 14px; }
    .kernel-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: #1b3a1b; color: #b5e0b5; border-radius: 4px; font-size: 12px; font-weight: 500; }
    .kernel-badge.streaming { background: #1b2e3a; color: #9cc7e0; }
    .kernel-badge.disconnected { background: #3a1b1b; color: #ef9a9a; }
    .kernel-dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; animation: kernel-pulse 1.6s ease-in-out infinite; }
    .kernel-badge.disconnected .kernel-dot { animation: none; }
    @keyframes kernel-pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
    .tool-action.active { background: rgba(66, 165, 245, 0.22); border-color: #42a5f5; }
    .ctx-anchor { position: fixed; width: 0; height: 0; }
    /* REQ 869/862 — inline ribbon parameter controls. */
    .tool-param { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; align-self: center; padding: 0 6px; white-space: nowrap; color: #ccc; }
    .tool-param select, .tool-param input[type="range"] { width: auto; margin: 0; }
    .display-mode-field { width: 220px; font-size: 12px; }
    .display-mode-field .mat-mdc-form-field-subscript-wrapper { display: none; }
    .unit-field { width: 80px; font-size: 12px; }
    .unit-field .mat-mdc-form-field-subscript-wrapper { display: none; }
    .display-mode-field ::ng-deep .mat-mdc-form-field-infix { padding-top: 6px !important; padding-bottom: 6px !important; min-height: 0; }
    .ribbon { background: #25253a; border-bottom: 1px solid #444; flex-shrink: 0; }
    /* Bottom padding reserves room for the horizontal scrollbar, which is drawn
       inside the strip — without it the bar covers the group labels. Panes are
       a fixed height pinned to the top: the scrollbar shrinks the strip's inner
       box, and a stretched/centred pane would shift the buttons when it appears. */
    .ribbon-content { height: 76px; padding: 4px 12px 12px; display: flex; align-items: flex-start; overflow-x: auto; overflow-y: hidden; border-bottom: 1px solid #333; scrollbar-width: thin; scrollbar-color: #444 transparent; }
    .ribbon-content::-webkit-scrollbar { height: 6px; }
    .ribbon-content::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
    .ribbon-pane { display: flex; align-items: center; gap: 4px; width: 100%; min-width: max-content; height: 76px; flex-shrink: 0; }
    .ribbon-pane[hidden] { display: none !important; }
    .ribbon-hint { font-size: 12px; opacity: 0.7; margin-left: 12px; align-self: center; }
    .ribbon-button {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 64px;
      padding: 4px 2px;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 4px;
      color: #ddd;
      cursor: pointer;
      gap: 2px;
      font-family: inherit;
      flex-shrink: 0;
    }
    .ribbon-button mat-icon { font-size: 24px; width: 24px; height: 24px; }
    .ribbon-button .ribbon-label { font-size: 10px; line-height: 1.1; text-align: center; opacity: 0.9; }
    .ribbon-button:hover:not([disabled]) { background: rgba(255,255,255,0.08); }
    .ribbon-button.active { background: rgba(66, 165, 245, 0.22); border-color: #42a5f5; }
    .ribbon-button[disabled] { opacity: 0.35; cursor: not-allowed; }
    .ribbon-divider { width: 1px; align-self: stretch; background: #444; margin: 8px 6px; flex-shrink: 0; }
    .ribbon-group { display: flex; flex-direction: column; align-items: center; padding: 0 4px; flex-shrink: 0; }
    .ribbon-group-row { display: flex; gap: 2px; align-items: stretch; }
    .ribbon-group-label { font-size: 9px; line-height: 1.2; text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.5; margin-top: 2px; user-select: none; }
    /* Split-button: main action on the left, small chevron on the right
       that opens the Boss/Cut menu. Two distinct click targets sharing
       one visual frame. Mirrors SolidWorks' Extrude split-button. */
    .ribbon-split { display: inline-flex; align-items: stretch; gap: 0; }
    .ribbon-split .ribbon-button { border-top-right-radius: 0; border-bottom-right-radius: 0; }
    .ribbon-split-chevron {
      display: inline-flex; align-items: center; justify-content: center;
      width: 18px; height: 64px;
      background: transparent; border: 1px solid transparent;
      border-left: none;
      border-top-right-radius: 4px; border-bottom-right-radius: 4px;
      color: #ddd; cursor: pointer; padding: 0;
    }
    .ribbon-split-chevron:hover { background: rgba(255,255,255,0.08); }
    .ribbon-split-chevron mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .tab-strip { display: flex; gap: 0; padding: 0 16px; height: 28px; }
    .tab { background: none; border: none; color: #aaa; padding: 0 14px; font-size: 12px; cursor: pointer; border-top: 2px solid transparent; font-weight: 500; height: 100%; text-transform: uppercase; letter-spacing: 0.4px; }
    .tab:hover { color: #fff; }
    .tab.active { color: #fff; border-top-color: #42a5f5; background: rgba(66,165,245,0.08); }
    /* Tabs now sit ABOVE the ribbon content — point the active indicator down. */
    .tab-strip-top { border-bottom: 1px solid #333; }
    .tab-strip-top .tab { border-top: none; border-bottom: 2px solid transparent; }
    .tab-strip-top .tab.active { border-bottom-color: #42a5f5; }
    .editor-body { display: flex; flex: 1; min-height: 0; }
    .feature-tree { width: 240px; background: #25253a; border-right: 1px solid #444; flex: 0 0 auto; overflow: hidden; }
    .feature-tree.collapsed { width: 0 !important; border-right: none; }
    /* REQ 1067 — harness mode: properties in the rail, the 2D canvas in the viewport. */
    .harness-rail { display: flex; }
    .harness-rail app-harness-property-panel { flex: 1; min-width: 0; height: 100%; overflow: hidden; }
    .viewport-wrap app-harness-canvas { position: absolute; inset: 0; display: block; }
    /* REQ 995 — minimized assembly panel: only the tree panels, as icons. */
    .asm-panel.mini { width: 44px; overflow-x: hidden; }
    .asm-panel.mini > :not(app-cad-feature-tree-panel) { display: none; }
    .sidebar-resize.no-resize { cursor: default; }
    /* Resize handle + collapse toggle for the feature-tree sidebar. */
    .sidebar-resize { position: relative; flex: 0 0 6px; width: 6px; background: #2a2a3e; border-right: 1px solid #444; cursor: col-resize; }
    .sidebar-resize:hover { background: #3a4a6a; }
    .sidebar-toggle { position: absolute; top: 50%; transform: translateY(-50%); left: -7px; width: 18px; height: 24px; display: flex; align-items: center; justify-content: center; padding: 0; background: #3a3a52; color: #ccc; border: 1px solid #444; border-radius: 3px; cursor: pointer; z-index: 6; }
    .sidebar-toggle:hover { background: #4a4a6a; color: #fff; }
    .sidebar-toggle mat-icon { font-size: 16px; width: 16px; height: 16px; }
    /* Sketch properties rail — one 220px column holding the Sketch Plane
       selection on top and the constraint list filling the rest. */
    .sketch-rail { width: 220px; border-right: 1px solid #444; background: #2a2a3e; display: flex; flex-direction: column; min-height: 0; }
    .sketch-rail .sketch-plane-list { flex: 0 0 auto; min-height: 0; overflow-y: auto; }
    .sketch-rail .sketch-plane-list .panel-flip { width: calc(100% - 12px); margin: 6px 6px 0; }
    .sketch-rail .sketch-plane-list .panel-flip:last-of-type { margin-bottom: 6px; }
    .sketch-rail .dim-props { flex: 0 0 auto; min-height: 0; overflow: hidden; }
    /* Tool-options rail section (Trim, …) — same header chrome as the
       Constraints / Dimension sections. */
    /* Cap so the sections below (Dimension / Constraints headers) stay
       reachable when the tool content is tall — the body scrolls instead. */
    .rail-tool-options { flex: 0 0 auto; max-height: calc(100% - 180px); min-height: 0; display: flex; flex-direction: column; background: #2a2a3e; color: #e0e0e0; font-size: 12px; border-bottom: 1px solid #444; }
    .rail-tool-options header { flex: 0 0 auto; }
    .rail-tool-options header { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid #444; font-weight: 600; cursor: pointer; user-select: none; }
    .rail-tool-options header mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .rail-tool-options .section-chevron { opacity: 0.7; flex-shrink: 0; }
    .rail-tool-options .rail-title { flex: 1; }
    .rail-tool-body { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; overflow-y: auto; min-height: 0; }
    /* [hidden] loses to the explicit display:flex above without this. */
    .rail-tool-body[hidden] { display: none; }
    .rail-tool-body .panel-toggle { margin: 0; }
    .rail-tool-hint { margin: 0; font-size: 11px; color: #999; line-height: 1.35; }
    .rail-tool-actions { display: flex; gap: 6px; }
    .rail-tool-actions .btn { flex: 1; justify-content: center; }
    .sketch-rail .rail-divider { flex: 0 0 6px; height: 6px; background: #2a2a3e; cursor: row-resize; border-top: 1px solid #555; border-bottom: 1px solid #555; }
    .sketch-rail .rail-divider:hover { background: #3a4a6a; }
    .sketch-rail .constraint-list { flex: 1 1 auto; min-height: 0; width: auto; border-right: none; }
    /* Fixed-height like the other rail sections — Constraints (1 1 auto)
       remains the one that yields when the rail runs short. */
    .sketch-rail .projected-list { flex: 0 0 auto; min-height: 0; overflow-y: auto; }
    .viewport-wrap { flex: 1; position: relative; overflow: hidden; }

    /* Tool panel — same column dimensions as .constraint-list so swapping
       between them doesn't reflow the viewer. Used by the Mirror tool
       today; same shell will accept Pattern, Linear/Circular pattern, etc. */
    /* REQ 1040 — a feature panel opened on a read-only part is for viewing:
       its controls ignore the pointer and OK is gone (Enter can't reach a
       hidden button). Measure stays usable. */
    :host(.cad-view-only) .tool-panel:not([data-testid="measure-sidebar"]) > :not(.panel-title):not(.panel-actions) {
      pointer-events: none;
    }
    :host(.cad-view-only) .tool-panel .panel-actions .btn-primary { display: none; }
    :host(.cad-view-only) .tool-panel:not([data-testid="measure-sidebar"]) .panel-actions::before {
      content: 'View only';
      align-self: center;
      margin-right: auto;
      color: #9a9ab0;
      font-size: 12px;
    }
    .tool-panel {
      width: 220px;
      border-right: 1px solid #444;
      background: #25253a;
      padding: 12px;
      box-sizing: border-box;
      overflow-y: auto;
      font-size: 13px;
    }
    .panel-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 14px;
      font-weight: 600;
      margin: 0 0 8px 0;
      padding-bottom: 8px;
      border-bottom: 1px solid #444;
      color: #ddd;
    }
    .panel-title mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .mode-toggle { display: flex; gap: 0; margin: 4px 0 8px; border: 1px solid #3a3a4a; border-radius: 6px; overflow: hidden; }
    .mode-toggle .mt-btn { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 8px; background: #26263340; color: #c9c9d6; border: none; cursor: pointer; font-size: 13px; font-weight: 600; }
    .mode-toggle .mt-btn + .mt-btn { border-left: 1px solid #3a3a4a; }
    .mode-toggle .mt-btn mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .mode-toggle .mt-btn.on { background: #1976d2; color: #fff; }
    .mode-toggle .mt-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .panel-hint {
      font-size: 11px;
      color: #aaa;
      line-height: 1.4;
      margin: 0 0 12px 0;
    }
    .panel-field {
      padding: 8px;
      margin-bottom: 8px;
      border: 1px solid #444;
      border-radius: 4px;
      cursor: pointer;
      transition: border-color 0.1s, background 0.1s;
    }
    .panel-field:hover { background: rgba(255,255,255,0.04); }
    .panel-field.active {
      border-color: #42a5f5;
      background: rgba(66, 165, 245, 0.12);
    }
    .field-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
    }
    .field-icon { font-size: 16px; width: 16px; height: 16px; opacity: 0.7; }
    .field-label { font-size: 11px; color: #aaa; text-transform: uppercase; letter-spacing: 0.5px; flex: 1; }
    .field-header .icon-btn.active { background: rgba(66, 165, 245, 0.35); color: #fff; border-radius: 4px; }
    .field-count {
      font-size: 11px;
      color: #ddd;
      background: rgba(66, 165, 245, 0.18);
      border: 1px solid #42a5f5;
      padding: 1px 8px;
      border-radius: 8px;
      min-width: 18px;
      text-align: center;
    }
    .field-value { font-size: 13px; color: #ddd; }
    /* Inputs / selects / buttons all span the field's inner width with
       consistent height and padding so the sidebar reads as a vertical
       stack of equally-shaped controls — no left-indent quirks. */
    .panel-input {
      box-sizing: border-box;
      width: 100%;
      height: 30px;
      padding: 4px 8px;
      font-size: 13px;
      font-family: ui-monospace, monospace;
      background: #1f1f30;
      border: 1px solid #444;
      border-radius: 3px;
      color: #ddd;
    }
    .panel-input:focus { outline: none; border-color: #42a5f5; }
    /* Native <select> renders with the OS chrome by default; keep it
       but make sure the box geometry matches .panel-input. */
    select.panel-input {
      appearance: none;
      -webkit-appearance: none;
      padding-right: 28px;
      background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23aaa'><path d='M7 10l5 5 5-5z'/></svg>");
      background-repeat: no-repeat;
      background-position: right 6px center;
      background-size: 16px;
    }
    select.panel-input option { background: #1f1f30; color: #ddd; }
    .panel-toggle {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 4px;
      margin: 8px 0 4px 0;
      font-size: 12px;
      color: #ccc;
      cursor: pointer;
      user-select: none;
    }
    .panel-toggle input[type="checkbox"] {
      accent-color: #42a5f5;
      cursor: pointer;
    }
    /* Wide button modifier used by Direction (Reverse / Along normal)
       + Up to Vertex/Surface pickers + Cut Extrude affordances. Just
       spans the field's full width; the rest of the geometry comes
       from .btn (in styles.css). */
    .panel-flip { width: 100%; }
    /* Group container holds related sub-rows under one header (e.g.
       "Direction 1" with its end-condition + distance + targets all
       stacked together). Each sub-row gets its own small label.
       Reuses .panel-field's visual shell so the look stays consistent. */
    .sub-row { display: flex; flex-direction: column; gap: 3px; margin-top: 8px; }
    .sub-row:first-child { margin-top: 0; }
    .sub-label { font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 0.4px; }
    /* Inline flip button next to a value input. The input expands to
       fill the row; the square button matches the input's 30px height
       so they line up. Icon-only, tooltip carries the direction label. */
    .input-with-flip { display: flex; gap: 4px; align-items: stretch; }
    .input-with-flip .panel-input { flex: 1; min-width: 0; }
    .flip-square {
      width: 30px; height: 30px; padding: 0; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      background: #2a2a3a; border: 1px solid #444; border-radius: 3px;
      color: #ddd; cursor: pointer;
    }
    .flip-square:hover { background: #34344a; border-color: #555; }
    .flip-square mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .field-empty { font-size: 12px; color: #888; font-style: italic; }
    /* Measure sidebar result rows — label/value pairs in a compact column. */
    .measure-rows { display: flex; flex-direction: column; gap: 3px; margin-top: 4px; }
    .measure-row {
      display: flex; align-items: baseline; gap: 8px;
      padding: 2px 0; border-bottom: 1px dotted #3a3a52;
    }
    .measure-row:last-child { border-bottom: none; }
    .measure-row-label { font-size: 11px; color: #aaa; text-transform: uppercase; letter-spacing: 0.4px; min-width: 56px; }
    .measure-row-value { flex: 1; font-size: 13px; color: #fff; font-family: ui-monospace, monospace; }
    /* Inline checkbox label used by Merge result + Profile regions. */
    .loop-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 0;
      font-size: 13px;
      color: #ddd;
      cursor: pointer;
      user-select: none;
    }
    .loop-toggle input[type="checkbox"] {
      accent-color: #42a5f5;
      cursor: pointer;
      width: 14px;
      height: 14px;
      margin: 0;
      flex-shrink: 0;
    }

    /* List of selected entities (Mirror "Entities to mirror" field) and
       the single-row axis. Each row shows kind + coord hint + X button. */
    .entity-list { list-style: none; margin: 6px 0 0 0; padding: 0; }
    .entity-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 4px 4px 6px;
      margin-top: 4px;
      background: rgba(255,255,255,0.04);
      border: 1px solid #3a3a52;
      border-radius: 3px;
    }
    .panel-actions {
      display: flex;
      gap: 8px;
      margin-top: 12px;
    }
    /* OK / Cancel stay pinned to the bottom of the tool panel; the fields
       above scroll under them. Extends over the panel's padding so nothing
       shows through below the buttons. */
    .tool-panel > .panel-actions {
      position: sticky;
      bottom: -12px;
      z-index: 1;
      margin: 12px -12px -12px;
      padding: 8px 12px 12px;
      background: #25253a;
      border-top: 1px solid #3a3a52;
    }
    .panel-actions button { flex: 1; }
    .kernel-offline-overlay { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: rgba(10, 10, 20, 0.82); color: #ef9a9a; text-align: center; pointer-events: none; }
    .kernel-offline-overlay mat-icon { font-size: 48px; width: 48px; height: 48px; }
    .kernel-offline-overlay .koo-title { font-size: 17px; font-weight: 700; }
    .kernel-offline-overlay .koo-sub { font-size: 13px; color: #c9c9d6; }
    .mode-prompt { position: absolute; bottom: 56px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 8px 14px; background: rgba(66, 165, 245, 0.92); color: #0a0a14; border-radius: 8px; font-weight: 500; box-shadow: 0 4px 12px rgba(0,0,0,0.4); }
    .mode-prompt .prompt-text { font-size: 13px; }
    .quick-start { position: absolute; top: 160px; right: 16px; max-width: 320px; padding: 16px 18px; background: rgba(0,0,0,0.55); border-radius: 8px; font-size: 13px; }
    .quick-start h3 { margin: 0 0 8px; padding-right: 20px; font-size: 14px; }
    .quick-start-close { position: absolute; top: 6px; right: 6px; width: 24px; height: 24px; padding: 0; border: none; border-radius: 4px; background: transparent; color: inherit; opacity: 0.7; cursor: pointer; display: flex; align-items: center; justify-content: center; }
    .quick-start-close:hover { opacity: 1; background: rgba(255,255,255,0.12); }
    .quick-start-close mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .quick-start ol { margin: 0; padding-left: 18px; }
    .quick-start li { margin-bottom: 4px; }
    .quick-start .muted { margin: 10px 0 0; font-size: 11px; opacity: 0.6; }
    .quick-start button.btn { margin-top: 12px; }
    .quick-start-actions { display: flex; gap: 8px; }
    .loading { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 12px; }
    /* VCS lock / check-in / history (Phase 1) */
    .vcs-dirty { color: #ffb74d; font-size: 12px; }
    /* REQ 877 — stale uncommitted-work warning chip */
    .vcs-lock { color: #e57373; font-size: 12px; }
    .vcs-commits-panel { position: absolute; top: 112px; left: 16px; width: 360px; max-height: 320px; overflow: auto;
      background: rgba(0,0,0,0.82); border: 1px solid rgba(255,255,255,0.14); border-radius: 8px; padding: 10px 12px; font-size: 12px; z-index: 30; }
    .vcs-commits-head { display: flex; justify-content: space-between; align-items: center; font-weight: 600; margin-bottom: 8px; }
    .vcs-commits-close { background: none; border: none; color: #ccc; font-size: 16px; cursor: pointer; line-height: 1; }
    .vcs-commits-empty { opacity: 0.6; }
    .vcs-commits-list { list-style: none; margin: 0; padding: 0; }
    .vcs-commits-list li { display: flex; gap: 8px; align-items: baseline; padding: 4px 0; border-top: 1px solid rgba(255,255,255,0.08); }
    .vcs-commit-msg { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vcs-commit-hash { font-family: ui-monospace, monospace; opacity: 0.7; }
    .vcs-commit-time { opacity: 0.55; white-space: nowrap; }
    .vcs-cur { opacity: 0.6; font-style: italic; }
    .vcs-mini { background: rgba(255,255,255,0.1); border: none; color: #ddd; font-size: 11px; padding: 1px 7px; border-radius: 4px; cursor: pointer; }
    .vcs-branch-actions { display: flex; gap: 8px; margin-top: 8px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 8px; }
    .vcs-compare-pickers { display: flex; gap: 6px; align-items: center; margin-bottom: 8px; }
    .vcs-compare-pickers select { flex: 1; min-width: 0; background: rgba(255,255,255,0.08); color: #ddd; border: 1px solid rgba(255,255,255,0.15); border-radius: 4px; font-size: 11px; padding: 2px; }
    .vcs-commits-list li.diff-added .vcs-commit-hash { color: #81c784; }
    .vcs-commits-list li.diff-removed .vcs-commit-hash { color: #e57373; }
    .vcs-commits-list li.diff-modified .vcs-commit-hash { color: #ffb74d; }
    /* ── Assembly panel ── */
    .asm-panel { overflow-y: auto; padding: 0; color: #ddd; font-size: 12px; }
    /* Non-tree assembly sections keep a little breathing room. */
    .asm-panel > .asm-section, .asm-panel > .asm-head, .asm-panel > .asm-hint, .asm-panel > .asm-err { margin-left: 8px; margin-right: 8px; }
    .asm-loading, .asm-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 24px 8px; color: #aaa; }
    .cstate-badge { font-size: 11px; padding: 2px 8px; border-radius: 10px; font-weight: 600; white-space: nowrap; }
    .cstate-badge.under { background: rgba(230,81,0,0.18); color: #ffb74d; }
    .cstate-badge.fully { background: rgba(46,125,50,0.22); color: #81c784; }
    .cstate-badge.over { background: rgba(183,28,28,0.22); color: #e57373; }
    .asm-head { font-size: 9px; text-transform: uppercase; letter-spacing: .06em; opacity: .55; margin: 10px 0 4px; display: flex; align-items: center; justify-content: space-between; }
    .asm-section { border-top: 1px solid #3a3a52; padding-top: 6px; margin-top: 6px; }
    .asm-x { background: none; border: none; color: #aaa; cursor: pointer; font-size: 14px; }
    .asm-input, .asm-section select.asm-input { width: 100%; background: rgba(255,255,255,0.08); color: #ddd; border: 1px solid rgba(255,255,255,0.15); border-radius: 4px; padding: 3px 6px; font-size: 12px; margin-bottom: 4px; }
    .asm-picker-list { max-height: 55vh; overflow-y: auto; display: flex; flex-direction: column; margin-bottom: 8px; }
    .asm-row { display: flex; flex-direction: column; align-items: stretch; gap: 4px; background: none; border: none; color: #ddd; padding: 4px; cursor: pointer; text-align: left; font-size: 12px; width: 100%; }
    .asm-row:hover { background: rgba(255,255,255,0.07); }
    .asm-row.sel { background: rgba(255,183,77,0.18); }
    .asm-row-line { display: flex; align-items: center; gap: 6px; }
    /* Part image preview, revealed on hover of the insert-picker row. */
    .asm-part-thumb { display: none; max-width: 100%; max-height: 120px; object-fit: contain; margin-top: 2px; border-radius: 3px; background: #1b1b1b; border: 1px solid #3a3a3a; }
    .asm-row:hover .asm-part-thumb { display: block; }
    .asm-row mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .asm-mi { font-size: 18px; width: 18px; height: 18px; }
    /* Assembly tree — matches the CAD feature-tree sidebar (cad-feature-tree-panel). */
    .asm-tree { list-style: none; margin: 0; padding: 0; user-select: none; }
    .asm-tree li { display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-bottom: 1px solid #2a2a3a; font-size: 13px; line-height: 1.2; cursor: pointer; }
    .asm-tree li:hover { background: rgba(255,255,255,0.06); }
    .asm-tree li.sel { background: rgba(255,183,77,0.18); }
    /* Trailing show/hide eye, projected into cad-tree-row's action slot. */
    .asm-eye { border: none; background: none; cursor: pointer; opacity: 0.55; padding: 2px; display: inline-flex; align-items: center; justify-content: center; color: inherit; }
    .asm-eye:hover { opacity: 1; }
    .asm-eye mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .asm-lbl { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .asm-mi { color: #42a5f5; }
    .asm-mi.warn { color: #ffb74d; }
    .asm-chips { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; }
    .asm-chip { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); color: #ddd; border-radius: 4px; padding: 3px 8px; font-size: 11px; cursor: pointer; }
    .asm-chip.on { background: rgba(66,165,245,0.22); border-color: #42a5f5; }
    .asm-chip:disabled { opacity: 0.35; cursor: default; }
    .asm-grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; }
    .asm-grid3 label, .asm-field { display: flex; flex-direction: column; font-size: 10px; color: #aaa; gap: 2px; margin-top: 4px; }
    .asm-grid3 input, .asm-field input, .asm-field select { background: rgba(255,255,255,0.08); color: #ddd; border: 1px solid rgba(255,255,255,0.15); border-radius: 4px; font-size: 11px; padding: 2px 4px; }
    .asm-check { display: flex; align-items: center; gap: 6px; font-size: 11px; margin: 6px 0; }
    .asm-apply { width: 100%; background: #1976d2; color: #fff; border: none; border-radius: 4px; padding: 5px; font-size: 12px; cursor: pointer; margin-top: 6px; }
    .asm-hint { font-size: 11px; color: #999; padding: 2px; }
    .asm-hint.pick { color: #42a5f5; }
    .asm-hint.ok { color: #81c784; }
    .asm-err { color: #e57373; font-size: 11px; margin-top: 6px; }
  `],
})
export class CadEditorComponent implements OnInit, OnDestroy {
  /** Build marker shown in the debug overlay/footer so the user can confirm
   * which build is loaded. THIS is the constant the UI displays — bump it on
   * every frontend change ready for browser testing (the sketch-editor's
   * addTextBoxByCorners 'text-NN' string is a separate legacy marker; keep
   * the two in sync). */
  readonly buildMarker = 'text-478';

  // ── Feature-tree sidebar resize / collapse ──────────────────────────────────
  /** Sidebar width in px (drag the divider to change); persisted. */
  readonly sidebarWidth = signal<number>(Number(localStorage.getItem('cadSidebarWidth')) || 240);
  /** REQ 995 — full / minimized (icon column) / hidden (width 0); the
   * divider's toggle cycles them in that order; persisted. A pre-existing
   * collapsed preference reads as hidden. */
  readonly SIDEBAR_MINI_WIDTH = 44;
  readonly sidebarMode = signal<'full' | 'mini' | 'hidden'>((() => {
    const m = localStorage.getItem('cadSidebarMode');
    if (m === 'full' || m === 'mini' || m === 'hidden') return m;
    return localStorage.getItem('cadSidebarCollapsed') === '1' ? 'hidden' : 'full';
  })());
  toggleSidebar(): void {
    const next = ({ full: 'mini', mini: 'hidden', hidden: 'full' } as const)[this.sidebarMode()];
    this.setSidebarMode(next);
  }
  private setSidebarMode(m: 'full' | 'mini' | 'hidden'): void {
    this.sidebarMode.set(m);
    localStorage.setItem('cadSidebarMode', m);
  }
  startSidebarResize(e: MouseEvent): void {
    e.preventDefault();
    if (this.sidebarMode() !== 'full') this.setSidebarMode('full');  // dragging a minimized/hidden bar re-opens it
    const startX = e.clientX, startW = this.sidebarWidth();
    const move = (ev: MouseEvent) => {
      const w = Math.max(160, Math.min(560, startW + (ev.clientX - startX)));
      this.sidebarWidth.set(w);
    };
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      localStorage.setItem('cadSidebarWidth', String(this.sidebarWidth()));
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  }
  /** Whether the pick-debug overlay (+ build markers) is shown. Toggled from
   * the footer bug button; persisted so the choice survives reloads. */
  readonly debugVisible = signal<boolean>(localStorage.getItem('cadDebugVisible') === '1');
  toggleDebug(): void {
    const next = !this.debugVisible();
    this.debugVisible.set(next);
    localStorage.setItem('cadDebugVisible', next ? '1' : '0');
  }
  /** Sub-toggle (in the debug window) for the pick "area of influence" overlay
   * — sketch-element / projected-edge outlines + face fills. Persisted. */
  readonly showInfluence = signal<boolean>(localStorage.getItem('cadShowInfluence') === '1');
  toggleInfluence(): void {
    const next = !this.showInfluence();
    this.showInfluence.set(next);
    localStorage.setItem('cadShowInfluence', next ? '1' : '0');
  }
  /** Sketch ids whose host face the kernel reports as missing (deleted, not
   * re-tagged). Drives the warning indicator on sketch rows in the tree. */
  readonly danglingSketchIds = signal<Set<string>>(new Set());
  /** sketchId → current geometry faceId its host face resolves to. Lets the
   * editor highlight the host face in 3D when a sketch is selected. */
  readonly sketchHostFaces = signal<Record<string, string>>({});
  /** Running cad-kernel build marker (from the regen `ping`). Shown in the
   * footer next to the frontend marker so a kernel rebuild can be confirmed. */
  readonly kernelBuild = signal<string | null>(null);
  // CAD-790 — in-context editing: editing this part with the rest of an
  // assembly ghosted around it.
  inContextAssemblyId = signal<number | null>(null);
  inContextHostInstance = signal<string | null>(null);
  inContextAssemblyPart = signal<number | null>(null);
  referenceOverlay = signal<InContextOverlay | null>(null);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private hostEl = inject(ElementRef) as ElementRef<HTMLElement>;
  private cadApi = inject(CadModelService);
  private inventory = inject(InventoryService);
  private cadTabs = inject(CadTabsService);
  private auth = inject(AuthService);
  private errors = inject(ErrorNotificationService);
  private cadClipboard = inject(CadClipboardService);
  private dialog = inject(MatDialog);
  /** REQ Batch 6 — owning Part (number / revision / etc.) fetched
   * when partID is set. Used to expose `partNumber`, `partRevision`,
   * `partName` to text equations + future scalar equations. */
  part = signal<Part | null>(null);
  // Public so the template can read the connection state for the kernel-
  // status badge. The stream is otherwise an internal concern.
  stream = inject(CadStreamService);
  private uiState = inject(CadUiStateService);
  private streamSub: { unsubscribe: () => void } | null = null;

  // ── ASSEMBLY MODE ──────────────────────────────────────────────────────────
  // When this part is an assembly, the editor runs in assembly mode: the ribbon
  // shows the Assembly tab + tools, the left panel shows the component tree, and
  // the viewer renders the composed assembly geometry. All assembly state/ops
  // live in the injected controller.
  asm = inject(AssemblyEditController);
  private assemblyApi = inject(AssemblyService);
  assemblyMode = signal<boolean>(false);
  private _asmVcsLoaded = false;

  // ── HARNESS MODE (REQ 1067) ────────────────────────────────────────────────
  // A wire harness opens in this same editor: the viewport hosts the 2D harness
  // canvas, the left rail the harness properties, and a Harness ribbon tab the
  // drawing tools. Harness state/ops live in the injected controller; the
  // harness backend is separate, so the shared File tab talks to it through
  // `vcsApi` (HarnessService mirrors the CadModelService verbs).
  hx = inject(HarnessEditController);
  private harnessApi = inject(HarnessService);
  harnessMode = signal<boolean>(false);
  private _harnessVcsLoaded = false;
  private harnessCanvasRef = viewChild<HarnessCanvas>('harnessCanvas');
  // REQ 1073 — Part info sidebar.
  showPartInfo = signal(false);
  /** The part of the open document (a harness may have none). */
  infoPartID = computed(() => this.harnessMode() ? (this.hx.harness()?.partID ?? null) : this.partID());
  onPartInfoSaved(part: Part) {
    if (!this.harnessMode() && part.id === this.partID()) this.part.set(part);
  }
  /** Plain part-CAD mode — neither an assembly nor a harness. */
  partMode = computed(() => !this.assemblyMode() && !this.harnessMode());
  harnessRailWidth = computed(() => this.sidebarMode() === 'full' ? Math.max(300, this.sidebarWidth()) : 0);
  harnessElementSelected = computed(() => {
    const type = this.hx.currentSelection()?.type;
    return type === 'connector' || type === 'cable' || type === 'component' || type === 'subHarness';
  });
  harnessToolLabel = computed(() => ({
    select: 'Select', pan: 'Pan', wire: 'Draw wire', connector: 'Connector', nodeEdit: 'Edit nodes',
  })[this.hx.activeTool()]);
  /** Keep the address in the CAD form and in step with the working copy:
   * `/parts/<part>/harness/editor?revisionID=<harness>&branch=<branch>`.
   * A harness opened through its own address moves to its part's address. */
  private syncHarnessUrl(h: WireHarness) {
    const branch = h.branchName || 'main';
    if (h.partID && !this.route.snapshot.data['harnessByPart']) {
      this.router.navigate(['/parts', h.partID, 'harness', 'editor'], { queryParams: { revisionID: h.id, branch }, replaceUrl: true });
      return;
    }
    const qp = this.route.snapshot.queryParamMap;
    const wantsRevision = !!h.partID && Number(qp.get('revisionID')) !== h.id;
    if (!wantsRevision && (qp.get('branch') || '') === branch) return;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: wantsRevision ? { revisionID: h.id, branch } : { branch },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  /** Version-control API for the open document: the harness backend in
   * harness mode, the CAD model backend otherwise. */
  private get vcsApi(): Pick<CadModelService, 'getById' | 'checkout' | 'renewLock' | 'checkin' | 'undoCheckout' | 'getCommits'
    | 'listBranches' | 'createBranch' | 'switchBranch' | 'archiveBranch' | 'commitDiff' | 'getWorkflow' | 'transitionWorkflow' | 'release'> {
    return this.harnessMode() ? this.harnessApi : this.cadApi;
  }
  /** REQ 911 — last adopted skeleton source (id:branch:baseCommit); see the
   * mirror effect in the constructor. */
  private _skeletonSyncKey: string | null = null;

  // Apply an updated model coming back from a (unified) VCS call. In assembly
  // mode the assembly signal is the source of truth — the constructor's mirror
  // effect syncs `model()` from it — and the composed geometry is re-fetched.
  // In part-CAD mode, `bootstrap` reloads the whole editor doc (branch switch,
  // undo checkout, release) while `set` just refreshes the model row.
  private applyModelUpdate(m: CadModel, mode: 'set' | 'bootstrap' = 'set'): void {
    if (this.harnessMode()) {
      // The harness controller is the source of truth; `model()` mirrors it.
      this.hx.adopt(m as unknown as WireHarness, mode === 'bootstrap');
      if (mode === 'bootstrap') { this.loadCommits(); this.loadBranches(); this.loadWorkflow(); }
      return;
    }
    if (this.assemblyMode()) {
      this.asm.assembly.set(m as unknown as Assembly);
      this.asm.regenerate();
      return;
    }
    if (mode === 'bootstrap') this.bootstrap(m);
    else this.model.set(m);
  }

  model = signal<CadModel | null>(null);
  loading = signal<boolean>(true);
  featureTree = signal<FeatureTree>(emptyFeatureTree());
  doc = signal<SketchDocument>(emptyDocument());
  // Equations document (REQ 634/635). Persisted alongside featureTree
  // and sketchDoc; the editor's save path includes it in the PATCH
  // payload and backend regen resolves it before dispatching features.
  // `equationValues` is the resolved Record<name, number> used by
  // dim-input components for live `=expr` preview.
  equations = signal<EquationDoc>({ entries: {} });
  /** Resolved equation values — WITH the active configuration's variable
   * overrides applied (REQ: configurations), so every dim-input Σ display
   * shows the value the active configuration actually regenerates with. */
  equationValues = computed<Record<string, number>>(() => {
    const doc = this.equations();
    const cfg = this.activeConfiguration();
    if (!cfg?.values || Object.keys(cfg.values).length === 0) return resolveEquations(doc).values;
    const entries = { ...doc.entries };
    for (const [k, v] of Object.entries(cfg.values)) {
      if (typeof v === 'number' && isFinite(v)) entries[k] = { expression: String(v) };
    }
    return resolveEquations({ entries }).values;
  });

  /** The active configuration object, or null for the implicit Default. */
  activeConfiguration = computed<import('../../../cad/lib/types').CadConfiguration | null>(() => {
    const tree = this.featureTree();
    const id = tree.activeConfigurationId;
    if (!id) return null;
    return (tree.configurations ?? []).find(c => c.id === id) ?? null;
  });
  /** Ribbon label: the active configuration's name (null = Default → the
   * button shows its generic "Configurations" label instead). */
  activeConfigName = computed<string | null>(() => this.activeConfiguration()?.name ?? null);

  /** REQ Batch 6 — string variable map for text-equation expansion.
   * Combines the active Part's identity fields with the resolved
   * numeric equations (formatted to a sensible precision). Consumed
   * by the viewer's text renderer to substitute `#{varName}` tokens
   * in the displayed text. */
  textVariables = computed<Record<string, string>>(() => {
    const p = this.part();
    const out: Record<string, string> = {};
    if (p) {
      out['partName'] = p.name ?? '';
      out['partNumber'] = p.sku ?? p.manufacturerPN ?? p.name ?? '';
      // The rev being worked on: the draft branch's displayed revision (highest
      // released + 1) on a draft, or the released revision on main — NOT the
      // underlying part row's revision, which lags until release.
      out['partRevision'] = this.model()?.displayRevision ?? p.revision ?? '';
      out['manufacturerPN'] = p.manufacturerPN ?? '';
    }
    for (const [k, v] of Object.entries(this.equationValues())) {
      if (k.includes('.')) continue;  // skip target-path entries (only globals)
      out[k] = Number.isFinite(v) ? formatEquationNumber(v) : '';
    }
    return out;
  });
  /** Resolver for `#{var}` placeholders, built from `textVariables`. Shared by
   * the sidebar preview and the extrude preview so both resolve identically. */
  textResolver = computed<TextResolver>(() => makeVarResolver(this.textVariables()));
  /** Sketch dimension equations indexed by the constraint id for the
   * CURRENTLY ACTIVE sketch only. Empty Record when no sketch is open.
   * Feeds the viewer's drivenDimensions input so the dim labels get a
   * Σ badge and the inline editor pre-fills with `=expression`. */
  drivenSketchDimensions = computed<Record<string, string>>(() => {
    const sid = this.activeSketchId();
    if (!sid) return {};
    const out: Record<string, string> = {};
    const prefix = `sketch.${sid}.constraint.`;
    for (const [key, entry] of Object.entries(this.equations().entries)) {
      if (key.startsWith(prefix)) {
        out[key.substring(prefix.length)] = entry.expression;
      }
    }
    return out;
  });
  activeSketchId = signal<SketchId | null>(null);
  /** Live implicit-reference snap targets for the active sketch: every model
   * vertex / straight edge projected onto the sketch plane. Recomputed from
   * the current topology so snapping references live geometry (the stored
   * `sketch.candidates` snapshot is created null and never refreshed). Fed to
   * the sketch editor so a placed point can reference model geometry without
   * Convert Entities. */
  activeSketchCandidates = computed<ReferenceCandidate[]>(() => {
    const sid = this.activeSketchId();
    if (!sid) return [];
    const sketch = this.doc().sketches[sid];
    if (!sketch) return [];
    const topo = this.geometry()?.topology ?? null;
    const local = topo ? projectTopologyToCandidates(sketch.plane, topo) : [];
    // In-context: also offer OTHER components' straight edges as cross-part
    // snap targets, projected into this sketch's plane.
    const cross = this._crossPartCandidates(sketch.plane);
    // REQ 907 — datum planes (as their intersection with the sketch plane)
    // and datum axes (projected) join the candidate set, so they render as
    // reference lines and can be snapped/dimensioned to DIRECTLY — no
    // construction geometry.
    const datums = this._datumCandidates(sketch.plane);
    return [...local, ...cross, ...datums];
  });

  /** REQ 907 — the datum armed as the pending Smart-Dim reference (the
   * sketch editor's selected external edge when it's a `datum:` key).
   * Drives the viewer's highlight: 3D visual when visible, projected
   * line when hidden. */
  sketchPendingDimDatumId = computed<string | null>(() => {
    const key = this.sketchEditorRef()?.selectedExternalEdgeId() ?? null;
    return key && key.startsWith('datum:') ? key.substring('datum:'.length) : null;
  });

  /** REQ 907 — datum planes/axes as edge reference candidates on `plane`.
   * Candidate id `cand-e-datum:<datumId>` flows through the existing
   * external-ref machinery (externalRefForCandidate → edgeId
   * `datum:<datumId>`, onEdgeLookupKey resolves it back to the live
   * projected line for the solver). Planes parallel to — and axes
   * perpendicular to — the sketch plane are skipped. */
  private _datumCandidates(plane: import('../../../cad/lib/types').Plane3): ReferenceCandidate[] {
    const out: ReferenceCandidate[] = [];
    const HALF = 100; // reference-line half-extent (sketch units)
    // Datums missing from the render list are hidden — tree-pickable only.
    const shown = new Set(((this.assemblyMode() ? this.asm.geometry() : this.geometry())?.datums ?? []).map(d => d.id));
    const add = (datumId: string, hit: { point: { x: number; y: number }; dir: { x: number; y: number } } | null) => {
      if (!hit) return;
      out.push({
        id: `cand-e-datum:${datumId}`,
        kind: 'edge',
        ...(shown.has(datumId) ? {} : { hidden: true }),
        points: [
          { x: hit.point.x - hit.dir.x * HALF, y: hit.point.y - hit.dir.y * HALF },
          { x: hit.point.x + hit.dir.x * HALF, y: hit.point.y + hit.dir.y * HALF },
        ],
      });
    };
    // Built-in origin datums are ALWAYS candidates — `geometry().datums` is
    // the RENDER list and drops hidden datums (a model with the origin eyes
    // toggled off would otherwise have nothing to dimension against, even
    // via the feature tree). User datum features overlay by id.
    const byId = new Map<string, { id: string; kind: string }>();
    for (const d of buildOriginDatums()) byId.set(d.id, d);
    // REQ 911 — skeleton sketches dimension against ASSEMBLY datums.
    for (const d of this.hostDatums()) byId.set(d.id, d);
    for (const d of byId.values()) {
      // Component datums move with mate solves — not skeleton references.
      if (this.assemblyMode() && d.id.startsWith('inst:')) continue;
      if (d.kind === 'plane') {
        const p = this._resolveDatumPlane(`datum:${d.id}`);
        if (p) add(d.id, planeSketchIntersection(p, plane));
      } else if (d.kind === 'axis') {
        const ax = this._resolveDatumAxis(d.id);
        if (ax) add(d.id, lineSketchProjection(ax.origin, ax.direction, plane));
      }
    }
    return out;
  }

  /** Cross-part snap candidates: every straight edge of every OTHER component
   * (the in-context overlay) projected onto the sketch plane, carrying the
   * descriptor needed to build a cross-part on-edge ExternalRef. Empty when
   * not editing in-context. */
  private _crossPartCandidates(plane: Plane3): ReferenceCandidate[] {
    const overlay = this.referenceOverlay();
    const aid = this.inContextAssemblyId();
    if (!overlay || !aid) return [];
    const repoId = String(aid);
    const out: ReferenceCandidate[] = [];
    for (const e of overlay.edges) {
      if (!e.isStraight || e.polyline.length < 2) continue;
      const a = projectFrom3D(plane, e.polyline[0]);
      const b = projectFrom3D(plane, e.polyline[e.polyline.length - 1]);
      if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-9) continue;  // perpendicular to plane → skip
      out.push({
        id: `cand-cpe-${e.stableId}`, kind: 'edge', points: [a, b],
        ...(this.contextVisible() ? {} : { hidden: true }),
        crossPart: {
          definingAssemblyId: aid, definingAssemblyRepoId: repoId,
          sourceInstanceId: e.instanceId, sourcePartId: e.partID,
          sourceStart: e.sourceStart, sourceEnd: e.sourceEnd, stableId: e.stableId,
          // REQ 916 — skeleton refs snapshot their host-local geometry at
          // pick time so STANDALONE regen resolves without the assembly.
          ...(e.instanceId === SKELETON_INSTANCE_ID
            ? { hostLocalPolyline: [e.polyline[0], e.polyline[e.polyline.length - 1]] }
            : {}),
        },
      });
    }
    return out;
  }
  selected = signal<string | null>(null);
  /** Plane targeted by the viewer's "Normal to" view button: the selected flat
   * face's or datum plane's plane, else null (button disabled). */
  normalToPlane = computed<Plane3 | null>(() => {
    const sel = this.selected();
    if (!sel) return null;
    if (sel.startsWith('datum:')) return this._resolveDatumPlane(sel);
    return this.faceToPlane(sel);
  });
  fullscreen = signal<boolean>(false);
  partID = signal<number | null>(null);
  geometry = signal<ModelGeometry | null>(null);
  // What the viewer actually renders. When the kernel is offline we feed it an
  // EMPTY geometry (not null) so the viewer's syncGeometry clears every mesh —
  // the kernel produces geometry, so with it down nothing should be shown. The
  // underlying `geometry` signal is left intact so recovery repaints instantly.
  displayedGeometry = computed<ModelGeometry | null>(() => {
    if (this.assemblyMode()) return this.kernelOnline() ? this.asm.geometry() : EMPTY_GEOMETRY;
    return this.kernelOnline() ? this.geometry() : EMPTY_GEOMETRY;
  });
  // Multi-body state. Each entry is one body in the part; faces are kept
  // per-body so a hidden body just drops out of the union. The body
  // roster (id + name) is what the Bodies panel renders. Visibility is
  // transient — a hidden body's faces are excluded from the rendered
  // geometry but the body itself stays in the roster.
  bodies = signal<Array<{ id: string; name: string | null; volume?: number }>>([]);
  /** Every body the last regen produced, before the rollback filter. A
   * cache-only rollback repaint filters `bodies` from this, so rolling
   * forward again brings back bodies an earlier rollback dropped. */
  private _regenBodyRoster: Array<{ id: string; name: string | null }> = [];
  /** REQ 857: body roster with user-assigned names overlaid from the
   * featureTree's bodyNames map (backend always emits name: null). */
  bodiesForTree = computed(() => {
    const names = this.featureTree().bodyNames ?? {};
    const colors = this.featureTree().bodyColors ?? {};
    return this.bodies().map(b => ({ ...b, name: names[b.id] ?? b.name, color: colors[b.id] }));
  });
  hiddenBodies = signal<Set<string>>(new Set());
  /** Per-body { faces, topology } populated as regen events arrive.
   * geometry() is derived by merging visible bodies' contents. */
  private perBodyGeometry = signal<Map<string, { faces: any[]; topology: ModelTopology }>>(new Map());

  /** Resolve the owning BODY id for a given face id by scanning the
   * per-body slots. Don't use `face.featureId` for this — that field
   * is the LATEST feature that touched the body (e.g. a pattern,
   * combine, or move/copy), which diverges from `body.id` whenever
   * a downstream feature has run since the additive root. */
  bodyIdForFaceId(faceId: string): string | null {
    const perBody = this.perBodyGeometry();
    for (const [bodyId, slot] of perBody.entries()) {
      if (slot.faces.some(f => f.faceId === faceId)) return bodyId;
    }
    return null;
  }

  stepExporting = signal<boolean>(false);

  /** Visible bodies as { id, label } for the export dialog. Unnamed bodies
   * fall back to "Body N" (1-indexed in body order). */
  private _exportBodies(): Array<{ id: string; label: string }> {
    return this.bodiesForTree().map((b, i) => ({ id: b.id, label: (b.name && b.name.trim()) ? b.name.trim() : `Body ${i + 1}` }));
  }

  /** Export dialog for multi-body parts (visible bodies pre-ticked); a single
   * body skips it. Returns the choice through `run`. */
  private _chooseExportBodies(format: 'STL' | 'STEP' | '3MF', run: (res: ExportDialogResult, bodies: Array<{ id: string; label: string }>) => void): void {
    const bodies = this._exportBodies();
    if (bodies.length === 0) {
      this.errors.showError('Nothing to export — the model has no bodies.');
      return;
    }
    if (bodies.length === 1) {
      run({ bodyIds: [bodies[0].id], separate: false, zip: false, nameTemplate: DEFAULT_EXPORT_NAME_TEMPLATE }, bodies);
      return;
    }
    const hidden = this.hiddenBodies();
    const selected = bodies.filter(b => !hidden.has(b.id)).map(b => b.id);
    this.dialog.open(CadExportDialogComponent, {
      data: { format, bodies, vars: this._exportVars(), selected: selected.length ? selected : undefined },
      width: '380px',
    }).afterClosed().subscribe((res: ExportDialogResult | null) => { if (res) run(res, bodies); });
  }

  /** Filename variables for export name templates (#{partNumber} etc.).
   * `bodyName` is added per body at export time. */
  private _exportVars(): Record<string, string> {
    const p = this.part();
    // The rev being exported: the draft's displayed rev, not the part row's.
    const rev = String(this.model()?.displayRevision ?? p?.revision ?? '');
    return {
      partNumber: String(p?.sku || p?.name || ''),
      rev,
      partRevision: rev,
      partName: String(p?.name || ''),
      manufacturerPN: String(p?.manufacturerPN || ''),
    };
  }

  private async _downloadZip(files: Array<{ name: string; data: ArrayBuffer | Uint8Array | string }>, filename: string): Promise<void> {
    const zip = new JSZip();
    for (const f of files) zip.file(f.name, f.data);
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    this._downloadBlob(blob, filename);
  }

  /** STL export — opens the body-selection dialog, then serializes on the
   * client (no kernel round-trip). */
  exportStl(): void {
    if (this.model()?.released && this._exportBodies().length === 1) { this.downloadReleaseStl(); return; }
    this._chooseExportBodies('STL', (res, bodies) => this._runStlExport(res, bodies));
  }

  private _runStlExport(res: ExportDialogResult, bodies: Array<{ id: string; label: string }>): void {
    const perBody = this.perBodyGeometry();
    const vars = this._exportVars();
    const labelOf = (id: string) => bodies.find(b => b.id === id)?.label ?? id;
    const nameFor = (bodyName: string) => resolveExportName(res.nameTemplate, { ...vars, bodyName });
    const meshesFor = (id: string): Array<{ positions: ArrayLike<number>; indices: ArrayLike<number> }> => {
      const slot = perBody.get(id);
      if (!slot) return [];
      return slot.faces
        .filter(f => f.positions && f.indices && f.indices.length >= 3)
        .map(f => ({ positions: f.positions, indices: f.indices }));
    };
    if (res.separate) {
      const files: Array<{ name: string; data: ArrayBuffer }> = [];
      for (const id of res.bodyIds) {
        const meshes = meshesFor(id);
        if (meshes.length === 0) continue;
        files.push({ name: `${nameFor(labelOf(id))}.stl`, data: buildBinaryStl(meshes) });
      }
      if (files.length === 0) { this.errors.showError('Nothing to export.'); return; }
      if (res.zip) {
        void this._downloadZip(files, `${nameFor('')}.zip`);
      } else {
        for (const f of files) this._downloadBlob(new Blob([f.data], { type: 'model/stl' }), f.name);
      }
    } else {
      const meshes = res.bodyIds.flatMap(meshesFor);
      if (meshes.length === 0) { this.errors.showError('Nothing to export.'); return; }
      const buf = buildBinaryStl(meshes);
      this._downloadBlob(new Blob([buf], { type: 'model/stl' }), `${nameFor('')}.stl`);
    }
  }

  threeMfExporting = signal<boolean>(false);

  /** REQ 1042 — 3MF export, written here from the viewer meshes: one object
   * per body group, one per ungrouped body. */
  export3mf(): void {
    if (this.threeMfExporting()) return;
    this._chooseExportBodies('3MF', (res, bodies) => {
      const perBody = this.perBodyGeometry();
      const colors = this.featureTree().bodyColors ?? {};
      const toBody = (id: string): ThreeMfBody => ({
        id,
        name: bodies.find(b => b.id === id)?.label ?? id,
        color: colors[id] ?? null,
        meshes: (perBody.get(id)?.faces ?? [])
          .filter(f => f.positions && f.indices && f.indices.length >= 3)
          .map(f => ({ positions: f.positions, indices: f.indices })),
      });
      // REQ 1042/1045 — one object per body group, one per ungrouped body.
      const { objects, names } = groupObjects(res.bodyIds, this.featureTree().bodyGroups ?? []);
      const kept = objects.map((g, i) => ({ bodies: g.map(toBody).filter(b => b.meshes.length > 0), name: names[i] }))
        .filter(o => o.bodies.length > 0);
      if (kept.length === 0) { this.errors.showError('Nothing to export.'); return; }
      this.threeMfExporting.set(true);
      void build3mf(kept.map(o => o.bodies), kept.map(o => o.name)).then(blob => {
        this.threeMfExporting.set(false);
        this._downloadBlob(blob, `${resolveExportName(res.nameTemplate, { ...this._exportVars(), bodyName: '' })}.3mf`);
      });
    });
  }

  /** REQ 1076 — the composed assembly as 3MF: one object per shown component. */
  exportAssembly3mf(): void {
    if (this.threeMfExporting()) return;
    const { groups, names } = assemblyThreeMfObjects({
      bodies: this.asm.regen()?.bodies ?? [],
      hiddenInstanceIds: new Set(this.asm.instances().filter(i => i.visible === false).map(i => i.instanceId)),
      hiddenBodyIds: this.asm.hiddenComponentBodies(),
      nameOf: b => this.asm.instName(b.instanceId.split('#')[0]),
    });
    if (groups.length === 0) { this.errors.showError('Nothing to export.'); return; }
    this.threeMfExporting.set(true);
    void build3mf(groups, names).then(blob => {
      this.threeMfExporting.set(false);
      this._downloadBlob(blob, `${this.asm.assembly()?.part?.name || 'assembly'}.3mf`);
    });
  }

  /** REQ 1041 — face id → body color for the viewer (colored bodies only). */
  faceColors = computed(() => {
    const colors = this.featureTree().bodyColors ?? {};
    const out = new Map<string, string>();
    for (const [bodyId, slot] of this.perBodyGeometry()) {
      const c = colors[bodyId];
      if (c) for (const f of slot.faces) out.set(f.faceId, c);
    }
    return out;
  });

  /** REQ 1098 — see-through bodies (part) / component bodies (assembly). */
  transparentBodies = signal<Set<string>>(new Set());
  transparentFaces = computed(() => {
    const out = new Set<string>();
    if (this.assemblyMode()) {
      const t = this.asm.transparentComponentBodies();
      for (const b of this.asm.regen()?.bodies ?? []) {
        if (t.has(b.id)) for (const f of b.faces) out.add(f.faceId || f.persistentName);
      }
      return out;
    }
    const t = this.transparentBodies();
    for (const [bodyId, slot] of this.perBodyGeometry()) {
      if (t.has(bodyId)) for (const f of slot.faces) out.add(f.faceId);
    }
    return out;
  });

  /** Persisted with the working copy when it is checked out; otherwise a
   * transient view setting, like body visibility. */
  setBodiesTransparent(bodyIds: string[], transparent: boolean): void {
    const next = new Set(this.transparentBodies());
    for (const id of bodyIds) { if (transparent) next.add(id); else next.delete(id); }
    this.transparentBodies.set(next);
    if (this.readonly()) return;
    let tree = this.featureTree();
    for (const id of bodyIds) tree = setBodyTransparent(tree, id, transparent);
    this.featureTree.set(tree);
    this.save({ skipRegen: true });
  }

  onBodyColor(bodyIds: string[], color: string | null): void {
    if (this.readonly()) return;
    let tree = this.featureTree();
    for (const id of bodyIds) tree = setBodyColor(tree, id, color);
    this.featureTree.set(tree);
    this.save({ skipRegen: true });
  }

  /** REQ 1046 — folder edits from the part or assembly tree (display only:
   * saved without regen). */
  onFolderAction(a:
    | { action: 'create'; keys: string[] }
    | { action: 'add'; folderId: string; keys: string[] }
    | { action: 'remove'; keys: string[] }
    | { action: 'rename'; folderId: string; name?: string }
    | { action: 'delete'; folderId: string }): void {
    if (this.readonly()) return;
    const tree = this.featureTree();
    const folders = tree.treeFolders ?? [];
    let next = folders;
    if (a.action === 'create') {
      const name = window.prompt('Folder name:', `Folder ${folders.length + 1}`);
      if (name === null || !name.trim()) return;
      next = foldersAdd(folders, { id: `fd${Date.now().toString(36)}`, name: name.trim(), memberKeys: a.keys });
    } else if (a.action === 'add') {
      next = foldersAddTo(folders, a.folderId, a.keys);
    } else if (a.action === 'remove') {
      next = foldersRemove(folders, a.keys);
    } else if (a.action === 'rename') {
      // Part tree renames inline (REQ 1106) and passes the name; the assembly tree still prompts.
      const name = a.name ?? window.prompt('Rename folder:', folders.find(f => f.id === a.folderId)?.name ?? '');
      if (name === null) return;
      next = foldersRename(folders, a.folderId, name);
    } else {
      next = foldersDelete(folders, a.folderId);
    }
    if (next === folders) return;
    const t: FeatureTree = { ...tree, treeFolders: next };
    if (next.length === 0) delete t.treeFolders;
    this.featureTree.set(t);
    this.save({ skipRegen: true });
  }

  /** REQ 1045 — body group edits from the bodies section (metadata only). */
  onBodyGroupAction(a: BodyGroupAction): void {
    if (this.readonly()) return;
    const tree = this.featureTree();
    let next = tree;
    if (a.action === 'group') {
      const name = window.prompt('Group name:', `Group ${(tree.bodyGroups?.length ?? 0) + 1}`);
      if (name === null || !name.trim()) return;
      next = addBodyGroup(tree, { id: `g${Date.now().toString(36)}`, name: name.trim(), bodyIds: a.bodyIds });
    } else if (a.action === 'rename') {
      const current = tree.bodyGroups?.find(g => g.id === a.groupId)?.name ?? '';
      const name = window.prompt('Rename group:', current);
      if (name === null) return;
      next = renameBodyGroup(tree, a.groupId, name);
    } else if (a.action === 'add') {
      next = addBodiesToGroup(tree, a.groupId, a.bodyIds);
    } else if (a.action === 'remove') {
      for (const id of a.bodyIds) next = removeBodyFromGroup(next, id);
    } else {
      next = ungroupBodies(tree, a.groupId);
    }
    if (next === tree) return;
    this.featureTree.set(next);
    this.save({ skipRegen: true });
  }

  /** STEP export — opens the body-selection dialog, then round-trips through
   * the backend (the kernel serializes the real BRep). */
  exportStep(): void {
    if (this.stepExporting()) return;
    if (this.model()?.released && this._exportBodies().length === 1) { this.downloadReleaseStep(); return; }
    this._chooseExportBodies('STEP', (res, bodies) => this._runStepExport(res, bodies));
  }

  private _runStepExport(res: ExportDialogResult, bodies: Array<{ id: string; label: string }>): void {
    const m = this.model();
    if (!m) return;
    const vars = this._exportVars();
    const labelOf = (id: string) => bodies.find(b => b.id === id)?.label ?? id;
    const nameFor = (bodyName: string) => resolveExportName(res.nameTemplate, { ...vars, bodyName });
    this.stepExporting.set(true);
    if (res.separate) {
      // One backend call per body (each STEP file holds a single body).
      const files: Array<{ name: string; data: string }> = [];
      const exportAt = (i: number): void => {
        if (i >= res.bodyIds.length) {
          this.stepExporting.set(false);
          if (files.length === 0) { this.errors.showError('STEP export returned no geometry.'); return; }
          if (res.zip) {
            void this._downloadZip(files, `${nameFor('')}.zip`);
          } else {
            for (const f of files) this._downloadBlob(new Blob([f.data], { type: 'application/step' }), f.name);
          }
          return;
        }
        const id = res.bodyIds[i];
        this.cadApi.exportStep(m.id, [id]).subscribe({
          next: (step) => {
            if (step && step.trim()) {
              files.push({ name: `${nameFor(labelOf(id))}.step`, data: step });
            }
            exportAt(i + 1);
          },
          error: (err) => { this.stepExporting.set(false); this.errors.showError(err?.error?.error || 'STEP export failed.'); },
        });
      };
      exportAt(0);
    } else {
      this.cadApi.exportStep(m.id, res.bodyIds).subscribe({
        next: (step) => {
          this.stepExporting.set(false);
          if (!step || !step.trim()) { this.errors.showError('STEP export returned no geometry.'); return; }
          this._downloadBlob(new Blob([step], { type: 'application/step' }), `${nameFor('')}.step`);
        },
        error: (err) => { this.stepExporting.set(false); this.errors.showError(err?.error?.error || 'STEP export failed.'); },
      });
    }
  }

  /** REQ 1012 — whole-part bundle of the current working state. */
  private _partBundle(): ClipboardBundle | null {
    const m = this.model();
    if (!m) return null;
    return buildPartBundle(
      { ...m, featureTree: this.featureTree(), sketchDoc: this.doc(), equations: this.equations() },
      { origin: location.origin, namingVersion: this.cadClipboard.namingVersion, rev: m.displayRevision ?? m.part?.revision ?? '' },
    );
  }

  /** REQ 1078 — an assembly's bundle is built by the server (it carries every
   * component's design); the page origin and the shown revision are ours. */
  bundleBusy = signal(false);
  private _assemblyBundle(then: (b: ClipboardBundle) => void): void {
    const a = this.asm.assembly();
    if (!a || this.bundleBusy()) return;
    this.bundleBusy.set(true);
    this.assemblyApi.getBundle(a.id).subscribe({
      next: (b) => {
        this.bundleBusy.set(false);
        b.source.origin = location.origin;
        b.source.partRev = a.displayRevision ?? b.source.partRev;
        then(b);
      },
      error: (e) => { this.bundleBusy.set(false); this.errors.showError(e?.error?.error || 'Failed to copy the assembly'); },
    });
  }

  onCopyPart(): void {
    if (this.assemblyMode()) {
      this._assemblyBundle(b => void this.cadClipboard.copyAsync(b).then(ok => {
        if (ok) this.errors.showSuccess(`Copied ${partFileName(b).replace(/\.lwcad$/, '')} and its ${b.components?.length ?? 0} component part(s) — press Ctrl+V on the CAD landing page to paste them as new parts`);
        else this.errors.showError('The browser blocked clipboard access — use Export .lwcad instead');
      }));
      return;
    }
    const b = this._partBundle();
    if (!b) return;
    if (this.cadClipboard.copy(b)) this.errors.showSuccess(`Copied ${partFileName(b).replace(/\.lwcad$/, '')} — press Ctrl+V on the CAD landing page to paste it as a new part`);
    else this.errors.showError('The browser blocked clipboard access — use Export .lwcad instead');
  }

  onExportPart(): void {
    if (this.assemblyMode()) {
      this._assemblyBundle(b => this._downloadBlob(new Blob([serializeBundle(b)], { type: 'application/json' }), partFileName(b)));
      return;
    }
    const b = this._partBundle();
    if (b) this._downloadBlob(new Blob([serializeBundle(b)], { type: 'application/json' }), partFileName(b));
  }

  /** REQ 1013 — a copied PART pasted in the editor offers a new part. */
  @HostListener('document:paste', ['$event'])
  onDocumentPaste(e: ClipboardEvent): void {
    if (this.harnessMode()) return;
    if (this.cadClipboard.isFieldPaste(e) || this.dialog.openDialogs.length) return;
    const r = this.cadClipboard.parse(e.clipboardData?.getData('text/plain') ?? '');
    if (!r) return;
    e.preventDefault();
    if (r.bundle.scope === 'items') { this.pasteItems(r.bundle, r.warning); return; }
    const name = partFileName(r.bundle).replace(/\.lwcad$/, '');
    const what = r.bundle.scope === 'assembly' ? 'assembly' : 'part';
    if (confirm(`The clipboard holds a copied ${what} (${name}). Create a new ${what} from it?`)) void this.cadClipboard.openPasteDialog(r.bundle);
  }

  // ── REQ 1100–1103 — copy / paste of sketches and features ────────────────

  /** Bundle of the given tree items (features pull in their sketches). */
  private _itemsBundle(sketchIds: string[], featureIds: string[]): ClipboardBundle | null {
    const m = this.model();
    if (!m) return null;
    return buildItemsBundle(this.doc(), this.featureTree(), this.equations(), { sketchIds, featureIds }, {
      origin: location.origin, modelId: m.id, partName: m.part?.name ?? '',
      partRev: m.displayRevision ?? m.part?.revision ?? '', description: m.part?.description ?? null,
    }, this.cadClipboard.namingVersion);
  }

  /** Tree items a copy acts on: the whole selection when the clicked row is
   * part of it, otherwise just that row. */
  private copyTreeItems(a: { featureId?: string; sketchId?: string }): void {
    const inSel = (a.featureId && this.selectedFeatures().has(a.featureId)) || (a.sketchId && this.selectedSketches().has(a.sketchId));
    const b = inSel
      ? this._itemsBundle([...this.selectedSketches()], [...this.selectedFeatures()])
      : this._itemsBundle(a.sketchId ? [a.sketchId] : [], a.featureId ? [a.featureId] : []);
    if (!b) return;
    if (this.cadClipboard.copy(b)) this.errors.showSuccess(`${this._itemsSummary(b)} copied`);
    else this.errors.showError('The browser blocked clipboard access');
  }

  private _itemsSummary(b: ClipboardBundle): string {
    const f = b.features?.length ?? 0, s = b.sketches?.length ?? 0;
    const parts = [f ? `${f} feature${f === 1 ? '' : 's'}` : '', s ? `${s} sketch${s === 1 ? '' : 'es'}` : ''].filter(Boolean);
    return parts.join(' and ');
  }

  /** Ctrl+C with tree items selected (outside sketch mode and text fields). */
  @HostListener('document:copy', ['$event'])
  onDocumentCopy(e: ClipboardEvent): void {
    if (this.cadClipboard.copying || this.harnessMode() || this.assemblyMode() || this.activeSketchId()) return;
    if (this.cadClipboard.isFieldPaste(e) || this.dialog.openDialogs.length || window.getSelection()?.toString()) return;
    const b = this._itemsBundle([...this.selectedSketches()], [...this.selectedFeatures()]);
    if (!b) return;
    e.clipboardData?.setData('text/plain', serializeBundle(b));
    e.preventDefault();
    this.errors.showSuccess(`${this._itemsSummary(b)} copied`);
  }

  /** Context-menu Paste: a menu click carries no paste event, so the clipboard
   * can only be read where the browser allows it (secure origins). */
  private pasteFromMenu(): void {
    const read = navigator.clipboard?.readText?.bind(navigator.clipboard);
    if (!read) { this.errors.showInfo('Press Ctrl+V to paste'); return; }
    read().then(text => {
      const r = this.cadClipboard.parse(text);
      if (!r || r.bundle.scope !== 'items') { this.errors.showError('Nothing copied'); return; }
      this.pasteItems(r.bundle, r.warning);
    }, () => this.errors.showInfo('Press Ctrl+V to paste'));
  }

  /** The selected datum plane or flat face to paste onto. `undefined` = a
   * selection that is not a plane. */
  private _pasteTarget(): PasteTarget | null | undefined {
    const sel = this.selected();
    const datums = this.selectedDatums();
    const id = sel ?? (datums.size === 1 ? `datum:${[...datums][0]}` : null);
    if (id === null) return null;
    if (id.startsWith('datum:')) {
      const plane = this._resolveDatumPlane(id);
      return plane ? { hostId: id, plane } : undefined;
    }
    const plane = this.faceToPlane(id);
    return plane ? { hostId: `face:${id}`, plane } : undefined;
  }

  private pasteItems(bundle: ClipboardBundle, warning?: string): void {
    const m = this.model();
    if (!m) return;
    if (this.assemblyMode()) { this.errors.showError('Open a part to paste sketches and features'); return; }
    if (this.readonly()) { this.errors.showError('Check out the part first'); return; }
    if (this.activeSketchId()) { this.errors.showError('Exit the sketch to paste'); return; }
    const same = sameModel(bundle, location.origin, m.id);
    const target = this._pasteTarget();
    const first = bundle.sketches?.[0];
    const onOriginPlane = !!first && /^datum:(xy|yz|xz)_plane$/.test(first.hostId);
    if (target === undefined || (first && !target && !same && !onOriginPlane)) {
      this.errors.showError('Select a plane or flat face to paste onto');
      return;
    }
    if (warning) this.errors.showInfo(warning, 8000);
    const pasted = pasteBundle(this.doc(), this.featureTree(), this.equations(), bundle, { target, sameModel: same });
    if (!pasted.unresolved.length && !pasted.clashes.length) { this._commitPaste(pasted); return; }
    this.dialog.open<CadPasteConfirmDialogComponent, PasteConfirmData, PasteConfirmResult>(CadPasteConfirmDialogComponent, {
      data: { unresolved: pasted.unresolved, clashes: pasted.clashes }, autoFocus: false, width: '640px',
    }).afterClosed().subscribe(choice => {
      if (choice) this._commitPaste(applyPasteChoices(pasted, bundle, choice));
    });
  }

  /** One edit: the pasted sketches (with snapping candidates for their new
   * plane), features and equations, then the normal save + regenerate. */
  private _commitPaste(r: ReturnType<typeof pasteBundle>): void {
    const topology = this.geometry()?.topology ?? null;
    const sketches = { ...r.doc.sketches };
    for (const id of r.newSketchIds) sketches[id] = { ...sketches[id], candidates: projectTopologyToCandidates(sketches[id].plane, topology) };
    this.doc.set({ ...r.doc, sketches });
    this.featureTree.set(r.tree);
    this.equations.set(r.equations);
    this.selected.set(null);
    this.selectedDatums.set(new Set());
    this.selectedSketches.set(new Set(r.newFeatureIds.length ? [] : r.newSketchIds));
    this.selectedFeatures.set(new Set(r.newFeatureIds));
    this.save();
    const n = r.newFeatureIds.length + r.newSketchIds.length;
    this.errors.showSuccess(`Pasted ${n} item${n === 1 ? '' : 's'}`);
  }

  private _downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Sum of the EXACT OCCT volumes (mm³) for every VISIBLE body. The
   * backend computes each body's volume from its analytic BRep (bodyVolume
   * op) — NOT from the tessellated mesh, whose chord-approximated curved
   * faces under-count the true volume. Per the OCCT-only rule there is no
   * mesh fallback: a body without an exact volume simply doesn't contribute
   * (it would only be missing if the kernel volume call failed). */
  totalVolumeMm3 = computed<number>(() => {
    const hidden = this.hiddenBodies();
    let total = 0;
    for (const body of this.bodies()) {
      if (hidden.has(body.id)) continue;
      if (typeof body.volume === 'number' && Number.isFinite(body.volume)) {
        total += body.volume;
      }
    }
    return total;
  });

  /** Human-readable volume for the footer: switch units when the
   * number gets unwieldy (≥ 1 cm³ → cm³, ≥ 1 m³ → m³). */
  totalVolumeLabel = computed<string>(() => {
    const v = this.totalVolumeMm3();
    if (!isFinite(v) || v <= 0) return '0 mm³';
    if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(3)} m³`;
    if (v >= 1_000) return `${(v / 1_000).toFixed(3)} cm³`;
    return `${v.toFixed(2)} mm³`;
  });

  /** Copy the full-precision mm³ value to the clipboard. The footer
   * label rounds to 2–3 decimals to stay legible; this lets the user
   * grab the underlying number for paste-into-spreadsheet workflows. */
  copyTotalVolume(): void {
    const v = this.totalVolumeMm3();
    if (!isFinite(v) || v <= 0) return;
    const text = `${v} mm³`;
    const showCopied = () => this.errors.showError(`Copied ${text}`);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(showCopied, () => {
        this.errors.showError('Could not copy to clipboard (browser denied access).');
      });
    } else {
      // Older browsers without async clipboard — fall back to a
      // temporary textarea + execCommand. Still works on http://
      // contexts where the secure-context API isn't available.
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); showCopied(); }
      finally { document.body.removeChild(ta); }
    }
  }

  /** Copy the currently-visible pick-debug overlay's text to the clipboard.
   * Bound to Alt+C while the debug overlay is shown — saves manually
   * transcribing the overlay's pick/hover diagnostics. Grabs whichever
   * `.pick-debug` element is on screen (the sketch editor's in sketch mode, the
   * viewer's in 3D). */
  copyDebugOverlay(): void {
    const nodes = this.hostEl.nativeElement.querySelectorAll<HTMLElement>('.pick-debug');
    const el = Array.from(nodes).find(n => n.offsetParent !== null) ?? nodes[0] ?? null;
    const text = el ? (el.innerText || el.textContent || '').replace(/[ \t]+\n/g, '\n').trim() : '';
    if (!text) return;
    const ok = () => this.errors.showError('Copied debug overlay to clipboard');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(ok, () => this.errors.showError('Could not copy to clipboard (browser denied access).'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } finally { document.body.removeChild(ta); }
    }
  }

  /** SolidWorks-style rollback bar position. Index into
   * featureTree.features — the bar sits BEFORE this index, so features
   * with index >= rollbackBeforeIndex are "rolled back" (excluded from
   * the rendered model). null means the bar is at the end (no rollback).
   * Transient — not persisted with the model. */
  rollbackBeforeIndex = signal<number | null>(null);
  /** When the bar was rolled back to a SKETCH (which has no feature-array
   * index), this holds that sketch's createdAt so the tree can place the bar
   * right before it. null for a feature rollback / no rollback. The feature
   * regen cutoff (rollbackBeforeIndex) is derived from it. */
  private _rollbackSketchAnchorCa = signal<number | null>(null);
  /** The createdAt the rollback bar sits before — a sketch's when rolled back
   * to a sketch, otherwise the gated feature's. Drives the tree's bar position
   * and the rolled-back greying for both features and sketches. */
  rollbackBeforeCreatedAt = computed<number | null>(() => {
    const skCa = this._rollbackSketchAnchorCa();
    if (skCa !== null) return skCa;
    const idx = this.rollbackBeforeIndex();
    if (idx === null) return null;
    const f = this.featureTree().features[idx];
    return f ? (f.createdAt ?? (idx + 1)) : null;
  });
  /** Raw last-regen feature list, kept so dragging the rollback bar can
   * re-derive perBodyGeometry locally without re-running regen. */
  private latestRegenFeatures = signal<Array<{
    featureId: string; bodyId: string | null;
    faces: any[]; topology: ModelTopology;
    error?: string; cached: boolean;
  }>>([]);
  // Phase 1: server-side regen is in flight. The viewer's loading overlay
  // reads this. Old kernelLoading + kernelLoadStatus signals were tied to
  // the deleted client-side OCCT loader.
  /** Cached features past the rollback bar built before an upstream change
   * — they need a rebuild, so the cache no longer covers them. */
  private _staleFeatureIds = new Set<string>();
  regenLoading = signal<boolean>(false);
  regenError = signal<string | null>(null);
  // Per-feature failures from the last regenerate pass. Cleared on regen
  // start, updated as feature-result events arrive (or the HTTP response
  // finalizes for clients without an active WS).
  featureErrors = signal<Map<string, string>>(new Map());
  // Per-feature compute errors for user datum planes (REQ 657). The
  // kernel never touches these features, so kernel-side feature errors
  // miss them. This map is populated by the geometry effect and
  // merged into `featureErrors` via a computed signal so the existing
  // feature-tree error indicator works.
  userDatumErrors = signal<Map<string, string>>(new Map());
  /** Union of kernel-emitted feature errors + frontend-computed user
   * datum errors. The feature-tree panel reads this. */
  mergedFeatureErrors = computed<Map<string, string>>(() => {
    const out = new Map(this.featureErrors());
    for (const [id, err] of this.userDatumErrors()) out.set(id, err);
    return out;
  });
  // Per-feature streaming progress: how many features the WS has confirmed
  // since the last regenerate-started event, vs how many we expect from the
  // current featureTree. Resets to 0/0 between regen passes.
  regenStreamedCount = signal<number>(0);
  regenExpectedCount = signal<number>(0);
  regenProgressText = computed<string>(() => {
    if (!this.regenLoading()) return '';
    const total = this.regenExpectedCount();
    const done = this.regenStreamedCount();
    if (total === 0) return '';
    return `feature ${Math.min(done + 1, total)} of ${total}`;
  });
  // Active-sketch projections for the constraint list panel. Returning the
  // empty arrays when no sketch is active keeps consumers from re-binding
  // on every doc() change.
  activeSketchConstraints = computed(() => {
    const sid = this.activeSketchId();
    if (!sid) return [];
    return this.doc().sketches[sid]?.state.constraints ?? [];
  });
  activeSketchEntities = computed(() => {
    const sid = this.activeSketchId();
    if (!sid) return [];
    return this.doc().sketches[sid]?.state.entities ?? [];
  });

  /** REQ Batch 6 — return the single selected entity if its kind is
   * one of the new editable-property types, else null. Drives the
   * sketch entity properties panel. */
  sketchEntityProps = computed<
    | import('../../../cad/lib/types').TextEntity
    | import('../../../cad/lib/types').PictureEntity
    | import('../../../cad/lib/types').EquationCurveEntity
    | null
  >(() => {
    const sketchRef = this.sketchEditorRef();
    if (!sketchRef) return null;
    const sel = sketchRef.selected();
    if (sel.size !== 1) return null;
    const sid = this.activeSketchId();
    if (!sid) return null;
    const id = Array.from(sel)[0];
    const e = this.doc().sketches[sid]?.state.entities.find(x => x.id === id);
    if (!e) return null;
    if (e.kind === 'text' || e.kind === 'picture' || e.kind === 'equation') return e;
    return null;
  });
  kernelBadgeLabel = computed<string>(() => {
    if (!this.kernelOnline()) return 'Kernel offline';
    if (this.regenLoading()) {
      const txt = this.regenProgressText();
      return txt ? `Regenerating · ${txt}` : 'Regenerating';
    }
    return 'Idle';
  });
  kernelBadgeTooltip = computed<string>(() => {
    if (!this.kernelOnline()) {
      return 'The CAD kernel is not responding — geometry can’t be generated.';
    }
    return this.regenLoading() ? 'Kernel is regenerating geometry' : 'Kernel idle';
  });
  mode = signal<EditorMode>('idle');
  /** Sketch whose reference plane/face is being re-picked (pick-sketch-host
   * mode). Null when not re-hosting. */
  private _sketchHostTarget = signal<string | null>(null);
  pendingExtrude = signal<boolean>(false);
  // REQ 616 — ribbon tab. Auto-switches to 'sketch' when activeSketchId becomes
  // non-null and back to 'features' when it clears; user can manually override.
  activeTab = signal<'file' | 'features' | 'tools' | 'sketch' | 'assembly' | 'harness' | 'visualize' | 'analyze'>('features');
  // REQ 619 — display mode for the 3D viewer (session state, not persisted).
  displayMode = signal<DisplayMode>('visible-edges');
  /** REQ 872 — display modes exposed in the viewport context menu. */
  readonly displayModes: Array<{ mode: DisplayMode; label: string }> = [
    { mode: 'visible-edges', label: 'Shaded with edges' },
    { mode: 'all-edges', label: 'Shaded, all edges' },
    { mode: 'hidden-dashed', label: 'Shaded, hidden edges dashed' },
    { mode: 'wireframe', label: 'Wireframe' },
    { mode: 'wireframe-no-hidden', label: 'Wireframe, hidden removed' },
    { mode: 'wireframe-hidden-dashed', label: 'Wireframe, hidden dashed' },
  ];
  // REQ 869 — part-mode section view (render-only clipping; mirrors the
  // assembly controller's section signals).
  partSectionEnabled = signal(false);
  partSectionAxis = signal<'X' | 'Y' | 'Z'>('X');
  partSectionPos = signal(0);
  partSectionPlane = computed<{ normal: [number, number, number]; point: [number, number, number] } | null>(() => {
    if (!this.partSectionEnabled()) return null;
    const ax = this.partSectionAxis();
    const normal: [number, number, number] = ax === 'X' ? [1, 0, 0] : ax === 'Y' ? [0, 1, 0] : [0, 0, 1];
    const p = this.partSectionPos();
    return { normal, point: [normal[0] * p, normal[1] * p, normal[2] * p] };
  });
  /** REQ 873 — per-user wheel-direction preference (localStorage). */
  invertZoom = signal<boolean>(typeof localStorage !== 'undefined' && localStorage.getItem('cadInvertZoom') === 'on');
  toggleInvertZoom() {
    const next = !this.invertZoom();
    this.invertZoom.set(next);
    try { localStorage.setItem('cadInvertZoom', next ? 'on' : 'off'); } catch { /* private mode */ }
  }
  // REQ 872 — empty-space viewport context menu (view actions).
  viewCtxMenuX = signal(0);
  viewCtxMenuY = signal(0);
  @ViewChild('viewCtxAnchor', { read: MatMenuTrigger }) private viewCtxMenuTrigger?: MatMenuTrigger;
  viewerZoomToFit() { this.viewerRef()?.zoomToFit(); }
  viewerNormalTo() { this.viewerRef()?.onNormalToClick(); }
  // REQ 623 — feature multi-select. Updated by viewer's featureClick event.
  selectedFeatures = signal<Set<string>>(new Set());
  /** What the viewer highlights via its feature-selection coloring. In part
   * mode that's the selected features; in ASSEMBLY mode, composed faces are
   * keyed by instanceId (face.userData.featureId === instanceId), so feeding
   * the selected component's instanceId highlights the whole part in 3D when
   * it's clicked in the assembly tree. */
  viewerSelectedFeatures = computed<Set<string>>(() => {
    if (!this.assemblyMode()) return this.selectedFeatures();
    const id = this.asm.selectedId();
    return id ? new Set([id]) : new Set<string>();
  });
  selectedSketches = signal<Set<string>>(new Set());
  /** Selected origin-datum ids (point / axes / planes) — parallel to the
   * feature/sketch selection sets so origin components are selectable too. */
  selectedDatums = signal<Set<string>>(new Set());
  /** Anchor for shift-range selection in the feature tree (the last feature
   * picked with a plain or ctrl click). Shift-click selects every feature
   * between this anchor and the clicked one, in display order. */
  // Shift-range-select anchor — unified across features AND sketches in the
  // feature tree (kind + id), so a range spans both kinds in display order.
  private _selAnchor: { kind: TreeSelKind; id: string } | null = null;

  /** Feature ids in the tree's DISPLAY order (createdAt-sorted, origin
   * excluded), so shift-range selection matches what the user sees. Mirrors
   * the ordering in cad-feature-tree-panel's nodes(). */
  private _displayedFeatureIds(): string[] {
    return this.featureTree().features
      .map((f, idx) => ({ f, ca: f.createdAt ?? (f.type === 'origin' ? 0 : idx + 1) }))
      .filter(x => x.f.type !== 'origin')
      .sort((a, b) => a.ca - b.ca)
      .map(x => x.f.id);
  }

  // Extrude PropertyManager — replaces the previous MatDialog so the
  // workflow matches the sketch-side tool sidebars (Fillet / Chamfer /
  // Mirror). `extrudeSidebar` carries the sketch the user is extruding
  // and how many closed loops are available; the distance / flipped /
  // loop-selection inputs are separate signals so the OK button reads
  // them directly on commit.
  /** Split-button mode for Extrude / Revolve / Sweep — picks which variant
   * (Boss / Cut) fires when the user clicks the main button; the dropdown
   * chevron switches + remembers the default. Boss/Cut can also be flipped in
   * the Extrude sidebar after it opens. */
  extrudeMode = signal<'boss' | 'cut'>('boss');
  revolveMode = signal<'boss' | 'cut'>('boss');
  sweepMode = signal<'boss' | 'cut'>('boss');

  /** Dispatch the active mode for each split-button. */
  invokeExtrude(): void { this.extrudeMode() === 'cut' ? this.onCutExtrudeAction() : this.onExtrudeAction(); }
  invokeRevolve(): void { this.revolveMode() === 'cut' ? this.onCutRevolveAction() : this.onRevolveAction(); }
  invokeSweep(): void { this.sweepMode() === 'cut' ? this.onCutSweepAction() : this.onSweepAction(); }

  extrudeSidebar = signal<{
    sketchId: string;
    regionCount: number;
    /** Which feature kind to emit on commit — 'extrude' (additive) or
     * 'cutExtrude' (subtractive). Drives the sidebar title/icon + which
     * factory call _applyExtrude routes to. */
    mode: 'extrude' | 'cutExtrude';
    /** When set, OK updates that existing feature instead of creating a
     * new one. The "Edit feature" tree action opens this mode. */
    editingFeatureId?: string;
  } | null>(null);
  extrudeDistance = signal<number>(10);
  // Pending expression signals (REQ 641). Non-null when the dim-input
  // is currently bound to an `=expr` value. On commit, written into
  // equations.entries[`feature.<id>.distance`] (and friends). On edit
  // load, populated from the existing entry.
  extrudeDistanceExpression = signal<string | null>(null);
  extrudeDir2DistanceExpression = signal<string | null>(null);
  extrudeStartOffsetExpression = signal<string | null>(null);
  revolveAngleExpression = signal<string | null>(null);
  extrudeFlipped = signal<boolean>(false);
  /** "Merge result" checkbox in the Extrude sidebar. Default true: the
   * new prism fuses into the most-recent existing body. False creates
   * a new disjoint body. Cut Extrude ignores this field. */
  extrudeMerge = signal<boolean>(true);
  /** SolidWorks-style end condition. Drives the sidebar UI (which fields
   * to show + which picker affordance to surface) and translates into a
   * resolved kernel call in the backend. */
  extrudeEndKind = signal<ExtrudeEndCondition['kind']>('blind');
  /** Vertex id picked for the Up to Vertex condition. Cleared when the
   * user switches to a different end kind. Populated by the vertex
   * picker overlay. */
  extrudeUpToVertexId = signal<string | null>(null);
  /** When true, the viewer renders vertex markers and restricts click
   * hit-testing to those markers (face/datum/region picks are
   * suppressed). Driven by the "Pick a vertex" button in the Extrude
   * sidebar; cleared after a vertex is picked or the panel closes. */
  vertexPickMode = signal<boolean>(false);
  /** Face id picked for Up to Surface. Cleared when the user switches
   * end-condition kind. Populated by the face picker overlay. */
  extrudeUpToFaceId = signal<string | null>(null);
  /** Face-pick mode flag (mutually exclusive with vertexPickMode). */
  facePickMode = signal<boolean>(false);
  /** Distance + flip for the end-condition "Offset from face" option.
   * Reuses extrudeUpToFaceId for the picked face (the picker is the
   * same — only the resolution adds an offset along the face normal). */
  extrudeOffsetFromFaceDistance = signal<number>(10);
  extrudeOffsetFromFaceFlipped = signal<boolean>(false);
  extrudeOffsetFromFaceExpression = signal<string | null>(null);

  // Start condition + Direction 2 ─────────────────────────────────────
  /** Where the extrude profile begins along the plane normal. Default
   * 'sketchPlane' matches the historical behaviour. */
  extrudeStartKind = signal<'sketchPlane' | 'offset' | 'upToVertex' | 'upToSurface' | 'offsetFromSurface'>('sketchPlane');
  /** Always non-negative — the SW-style "magnitude" of the offset. Sign
   * comes from `extrudeStartOffsetFlipped`. Persisted on the feature as
   * a signed distance (flip baked into the sign). */
  extrudeStartOffset = signal<number>(0);
  extrudeStartOffsetFlipped = signal<boolean>(false);
  /** Start condition's Up-to-Vertex / Up-to-Surface targets. Parallel
   * to the direction-1 versions; reset on kind switch + sidebar open. */
  extrudeStartUpToVertexId = signal<string | null>(null);
  extrudeStartUpToFaceId = signal<string | null>(null);
  extrudeStartUpToFaceFallback = signal<{ origin: [number, number, number]; normal: [number, number, number] } | null>(null);
  /** Distance + flip for the start-condition "Offset from face" option. */
  extrudeStartOffsetFromFaceDistance = signal<number>(0);
  extrudeStartOffsetFromFaceFlipped = signal<boolean>(false);
  extrudeStartOffsetFromFaceExpression = signal<string | null>(null);
  /** Which target the next pick result feeds — 'start' or 'end'. Lets
   * the START and DIRECTION-1 sections share `vertexPickMode` /
   * `facePickMode` without confusing which signal to write to. */
  extrudePickTarget = signal<'start' | 'end' | 'end2'>('end');
  /** When true, the sidebar exposes a Direction 2 row whose own distance
   * + end condition combine with Direction 1 to grow a single feature in
   * both directions from the start plane. SolidWorks-style. */
  extrudeDir2Enabled = signal<boolean>(false);
  extrudeDir2Distance = signal<number>(10);
  extrudeDir2EndKind = signal<ExtrudeEndCondition['kind']>('blind');
  /** Direction-2 mirrors of the direction-1 picker / offset signals so
   * dir 2 can use the full set of end conditions (sans midPlane). */
  extrudeDir2UpToVertexId = signal<string | null>(null);
  extrudeDir2UpToFaceId = signal<string | null>(null);
  extrudeDir2UpToFaceFallback = signal<{ origin: [number, number, number]; normal: [number, number, number] } | null>(null);
  extrudeDir2OffsetFromFaceDistance = signal<number>(10);
  extrudeDir2OffsetFromFaceFlipped = signal<boolean>(false);
  extrudeDir2OffsetFromFaceExpression = signal<string | null>(null);

  // ── Revolve sidebar ───────────────────────────────────────────────────
  // Parallel to extrudeSidebar but for RevolveFeature. Carries the host
  // sketch and edit-mode flag; angle / axis / flipped live in their own
  // signals so commit reads them at OK time. profileFills computed
  // listens to both sidebars so the canvas region overlay works for
  // either flow.
  revolveSidebar = signal<{
    sketchId: string;
    regionCount: number;
    /** 'revolve' (additive, default) or 'cutRevolve' (subtractive). Drives
     * the sidebar title/icon + which factory call _applyRevolve routes to. */
    mode: 'revolve' | 'cutRevolve';
    editingFeatureId?: string;
  } | null>(null);
  revolveAngle = signal<number>(360);
  revolveFlipped = signal<boolean>(false);
  /** "Merge result" for additive revolve (cut revolve ignores it). */
  revolveMerge = signal<boolean>(true);

  // ── Feature scope (REQ 1029) ───────────────────────────────────────
  /** Bodies the open feature merges with (additive) or cuts (cut / hole). */
  scopeBodyIds = signal<string[]>([]);
  /** Cuts and holes: true = every body (the default), false = scopeBodyIds. */
  scopeAllBodies = signal<boolean>(true);
  /** Face clicks pick bodies into the scope while true. */
  scopePicking = signal<boolean>(false);
  private _scopeKey: string | null = null;
  /** The open sidebar that takes a body scope, if any. */
  private _scopeContext = computed<{ key: string; kind: 'additive' | 'cut'; editingFeatureId?: string } | null>(() => {
    const e = this.extrudeSidebar();
    if (e) return { key: `extrude:${e.editingFeatureId ?? e.sketchId}`, kind: e.mode === 'cutExtrude' ? 'cut' : 'additive', editingFeatureId: e.editingFeatureId };
    const r = this.revolveSidebar();
    if (r) return { key: `revolve:${r.editingFeatureId ?? r.sketchId}`, kind: r.mode === 'cutRevolve' ? 'cut' : 'additive', editingFeatureId: r.editingFeatureId };
    const sw = this.sweepSidebar();
    if (sw) return { key: `sweep:${sw.editingFeatureId ?? sw.mode}`, kind: sw.mode === 'cutSweep' ? 'cut' : 'additive', editingFeatureId: sw.editingFeatureId };
    const l = this.loftSidebar();
    if (l) return { key: `loft:${l.editingFeatureId ?? ''}`, kind: 'additive', editingFeatureId: l.editingFeatureId };
    const h = this.holeSidebar();
    if (h) return { key: `hole:${h.editingFeatureId ?? ''}`, kind: 'cut', editingFeatureId: h.editingFeatureId };
    return null;
  });
  scopeKind = computed(() => this._scopeContext()?.kind ?? null);
  /** Bodies that exist before the feature (its own and later bodies can't be targets). */
  scopeCandidates = computed(() => {
    const ctx = this._scopeContext();
    if (!ctx) return [];
    const feats = this.featureTree().features;
    const index = new Map(feats.map((f, i) => [f.id, i]));
    const limit = ctx.editingFeatureId ? (index.get(ctx.editingFeatureId) ?? feats.length) : feats.length;
    return this.bodiesForTree()
      .map((b, i) => ({ id: b.id, label: b.name?.trim() ? b.name : `Body ${i + 1}` }))
      .filter(b => (index.get(b.id.split('#')[0]) ?? -1) < limit);
  });
  /** The scope only matters once there's more than one body to choose from. */
  showScope = computed(() => this.scopeCandidates().length > 1);
  scopeMergeOn = computed(() => {
    if (this.extrudeSidebar()) return this.extrudeMerge();
    if (this.revolveSidebar()) return this.revolveMerge();
    if (this.sweepSidebar()) return this.sweepMerge();
    if (this.loftSidebar()) return this.loftMerge();
    return false;
  });
  scopeRows = computed<SelectionRow[]>(() => {
    const labels = new Map(this.bodiesForTree().map((b, i) => [b.id, b.name?.trim() ? b.name : `Body ${i + 1}`]));
    return this.scopeBodyIds().map(id => ({ id, label: labels.get(id) ?? id, icon: 'deployed_code' }));
  });
  /** False when the scope is shown but names no body to work on. */
  scopeValid = computed(() => {
    if (!this.showScope() || this.scopeBodyIds().length > 0) return true;
    return this.scopeKind() === 'cut' ? this.scopeAllBodies() : !this.scopeMergeOn();
  });
  /** Load the scope when a sidebar opens (or switches feature). */
  private _scopeInit = effect(() => {
    const ctx = this._scopeContext();
    untracked(() => {
      const key = ctx ? `${ctx.kind}:${ctx.key}` : null;
      if (key === this._scopeKey) return;
      this._scopeKey = key;
      if (this.scopePicking()) { this.scopePicking.set(false); this.facePickMode.set(false); }
      if (!ctx) return;
      const feature = ctx.editingFeatureId
        ? this.featureTree().features.find(f => f.id === ctx.editingFeatureId) as { bodyIds?: string[] } | undefined
        : undefined;
      const ids = feature?.bodyIds ?? [];
      if (ctx.kind === 'cut') {
        this.scopeAllBodies.set(ids.length === 0);
        this.scopeBodyIds.set(ids);
      } else {
        // Default merge target = the most recent body, as before scopes existed.
        const last = this.scopeCandidates().at(-1);
        this.scopeBodyIds.set(ids.length ? ids : last ? [last.id] : []);
      }
    });
  });

  /** Tree body row click: feeds the open feature's body scope. */
  onTreeBodyClicked(bodyId: string): void {
    if (this.patternSidebar()?.kind === 'mirror' && this.patternSeedKind() === 'bodies') { this.toggleMirrorBody(bodyId); return; }
    if (!this.showScope()) return;
    if (this.scopeKind() === 'cut' && this.scopeAllBodies()) this.scopeAllBodies.set(false);
    else if (this.scopeKind() === 'additive' && !this.scopeMergeOn()) return;
    this.toggleScopeBody(bodyId);
  }

  setScopeAllBodies(all: boolean): void {
    this.scopeAllBodies.set(all);
    if (all) this.scopePicking.set(false);
    else if (this.scopeBodyIds().length === 0) this.beginScopePick();
  }
  beginScopePick(): void {
    this.scopePicking.set(true);
    this.facePickMode.set(true);
  }
  removeScopeBody(id: string): void {
    this.scopeBodyIds.set(this.scopeBodyIds().filter(b => b !== id));
  }
  /** Add (or remove, if already there) a body picked in the viewer or tree. */
  toggleScopeBody(bodyId: string): void {
    if (!this.scopeCandidates().some(b => b.id === bodyId)) {
      this.errors.showError('That body is created by this feature or a later one, so it can\'t be in its scope.');
      return;
    }
    const cur = this.scopeBodyIds();
    this.scopeBodyIds.set(cur.includes(bodyId) ? cur.filter(b => b !== bodyId) : [...cur, bodyId]);
  }
  /** The scope to store on the committed feature (undefined = default). */
  private _scopeBodyIds(): string[] | undefined {
    if (!this.showScope()) return undefined;
    if (this.scopeKind() === 'cut') return this.scopeAllBodies() ? undefined : [...this.scopeBodyIds()];
    return this.scopeMergeOn() ? [...this.scopeBodyIds()] : undefined;
  }
  /** Sketched line id picked as the rotation axis. */
  revolveAxisLineId = signal<string | null>(null);

  // ── 3D Fillet / Chamfer sidebar ────────────────────────────────────────
  // Shared sidebar handles both kinds (toggled by `kind`). Edges are
  // accumulated into `edgeBlendEdges` as the user picks them in the
  // viewer while `edgePickMode` is true.
  edgeBlendSidebar = signal<{
    kind: 'fillet' | 'chamfer';
    editingFeatureId?: string;
  } | null>(null);
  edgeBlendValue = signal<number>(2);
  edgeBlendValueExpression = signal<string | null>(null);
  // Each picked edge can be tagged with `faceId` to mark it as having
  // come from a face-expansion pick (SolidWorks-style "click face → all
  // boundary edges"). The UI groups all entries sharing a `faceId` into
  // a single "Face N" row so the user sees the face as one item rather
  // than N separate edges. Items without `faceId` are individually-
  // picked edges and render one per row.
  edgeBlendEdges = signal<Array<{ edgeId: string; start: [number, number, number]; end: [number, number, number]; value?: number; faceId?: string; edgeGroupId?: string; faces?: string[] }>>([]);
  // SolidWorks-style tangent propagation toggle. When ON (default),
  // picking one edge auto-picks every tangent-continuous neighbor — so
  // one click on a hole rim selects all four arcs of the circumference.
  edgeBlendTangentPropagation = signal<boolean>(true);
  // ── Datum Plane sidebar — REQ 657 ──────────────────────────────────
  // Eight construction methods. The sidebar's required picks + scalars
  // vary by method; each pick slot is its own signal. Pick handlers
  // (vertex / edge / face) route to whichever slot the active method
  // needs next.
  datumPlaneSidebar = signal<{
    method:
      | 'offset'
      | 'parallelThroughPoint'
      | 'angleThroughEdge'
      | 'threePoints'
      | 'midPlane'
      | 'lineAndPerpFace'
      | 'pointAndPerpEdge'
      | 'tangentCylinder';
    editingFeatureId?: string;
  } | null>(null);
  /** First plane/face reference slot. Used by methods: offset,
   * parallelThroughPoint, angleThroughEdge, midPlane (A),
   * lineAndPerpFace, tangentCylinder. */
  datumPlaneRefA = signal<PlaneRef | null>(null);
  /** Second plane/face reference slot — midPlane (B) only. */
  datumPlaneRefB = signal<PlaneRef | null>(null);
  /** Edge ref slot — angleThroughEdge, lineAndPerpFace, pointAndPerpEdge. */
  datumPlaneEdge = signal<EdgeRef3D | null>(null);
  /** Vertex slots (0–3) — threePoints uses all three, parallelThroughPoint
   * + pointAndPerpEdge use the first slot. */
  datumPlaneVertices = signal<VertexRef[]>([]);
  /** Cylindrical-face id for tangentCylinder. */
  datumPlaneCylinderFaceId = signal<string | null>(null);
  /** Scalar inputs — distance (offset, mm), angle (angleThroughEdge, deg). */
  datumPlaneDistance = signal<number>(10);
  datumPlaneDistanceExpression = signal<string | null>(null);
  datumPlaneAngle = signal<number>(45);
  datumPlaneAngleExpression = signal<string | null>(null);
  /** Flip direction for offset / tangentCylinder. */
  datumPlaneFlipped = signal<boolean>(false);

  // ── Combine sidebar — REQ 662 ──────────────────────────────────────
  /** Combine boolean-op feature between bodies. The user picks one
   * target body + one or more tool bodies; the operation drops the
   * tool bodies and replaces the target with the resulting solid
   * (or multiple solids if the operation splits the target). */
  combineSidebar = signal<{ editingFeatureId?: string } | null>(null);
  combineOperation = signal<'add' | 'subtract' | 'common'>('add');
  combineTargetBodyId = signal<string | null>(null);
  combineToolBodyIds = signal<string[]>([]);
  /** Which slot the next face-click sets: 'target' or 'tool'. */
  combinePickTarget = signal<'target' | 'tool'>('target');

  combineTargetRows = computed<SelectionRow[]>(() => {
    const id = this.combineTargetBodyId();
    return id ? [{ id: 'target', label: `Body ${id}`, icon: 'view_in_ar' }] : [];
  });
  combineToolRows = computed<SelectionRow[]>(() =>
    this.combineToolBodyIds().map((id, i) => ({ id: `tool:${i}`, label: `Body ${id}`, icon: 'view_in_ar' })));

  // ── Mirror, Bodies mode (REQ 666 / 1031) ───────────────────────────
  // The Mirror sidebar's Bodies mode saves a Mirror Body feature.
  mirrorBodyBodyIds = signal<string[]>([]);
  mirrorBodyKeepOriginals = signal<boolean>(true);
  /** With Keep originals: fuse each mirror into its original (one body). */
  mirrorBodyMerge = signal<boolean>(false);
  mirrorBodyRows = computed<SelectionRow[]>(() => {
    const labels = new Map(this.bodiesForTree().map((b, i) => [b.id, b.name?.trim() ? b.name : `Body ${i + 1}`]));
    return this.mirrorBodyBodyIds().map(id => ({ id, label: labels.get(id) ?? id, icon: 'deployed_code' }));
  });

  // ── Move/Copy Body sidebar — REQ 667 ───────────────────────────────
  moveCopyBodySidebar = signal<{ editingFeatureId?: string } | null>(null);
  moveCopyBodyIds = signal<string[]>([]);
  moveCopyTx = signal<number>(0);
  moveCopyTy = signal<number>(0);
  moveCopyTz = signal<number>(0);
  moveCopyRotateEnabled = signal<boolean>(false);
  moveCopyAxisId = signal<AxisChoice>('z_axis');
  moveCopyAngleDeg = signal<number>(0);
  moveCopyCopy = signal<boolean>(true);

  moveCopyBodyRows = computed<SelectionRow[]>(() =>
    this.moveCopyBodyIds().map((id, i) => ({ id: `b:${i}`, label: `Body ${id}`, icon: 'view_in_ar' })));

  // ── Hole Wizard sidebar — REQ 663 ──────────────────────────────────
  /** Standardized-hole feature. Each placement was captured by
   * clicking a face in the viewer; the click point becomes the hole
   * center and the face normal sets the hole axis. */
  holeSidebar = signal<{ editingFeatureId?: string } | null>(null);
  /** Set when the user starts a sketch from inside the Hole Wizard; on exit
   * the wizard reopens and ingests the new sketch's points as hole centers. */
  private holeReturnAfterSketch = signal<boolean>(false);
  holeType = signal<'drill' | 'counterbore' | 'countersink' | 'tapped'>('drill');
  holeStandard = signal<HoleStandard>('iso');
  holeSize = signal<HoleSizeKey>('M3');
  holeEndKind = signal<'throughAll' | 'blind'>('throughAll');
  holeDepth = signal<number>(10);
  holeFlipped = signal<boolean>(false);
  /** Per-click placements. Cleared on sidebar open/cancel; pre-filled
   * when editing an existing Hole feature. */
  holePlacements = signal<import('../../../cad/lib/types').HolePlacement[]>([]);
  /** Per-dimension overrides. `null` = use the spec table value. */
  holeDrillDiaOverride = signal<number | null>(null);
  holeCboreDiaOverride = signal<number | null>(null);
  holeCboreDepthOverride = signal<number | null>(null);
  holeCskDiaOverride = signal<number | null>(null);
  holeCskAngleOverride = signal<number | null>(null);

  /** Size options that match the active standard. Re-derived when the
   * standard changes so the dropdown never shows a stale set. */
  holeSizeOptions = computed(() => holeSizeOptionsFor(this.holeStandard()));
  /** Active spec — used by sidebar placeholders so the user sees the
   * spec value as the "what you get if you leave this empty" hint. */
  holeSpec_ = computed(() => {
    // A half-typed metric Ø is invalid — fall back to the default so the
    // placeholders never throw (canCommitHole still rejects it).
    try { return holeSpec(this.holeStandard(), this.holeSize()); }
    catch { return holeSpec(this.holeStandard(), holeDefaultSizeFor(this.holeStandard())); }
  });
  /** Resolved drill diameter for display (override wins over spec).
   * Mirrors the dispatch-time resolution so the placeholder is the
   * actual default value. */
  holeSpecDrillDia = computed(() => {
    const s = this.holeSpec_();
    return this.holeType() === 'tapped' ? s.tapDrillDiameter : s.clearanceDrillDiameter;
  });

  holePlacementRows = computed<SelectionRow[]>(() =>
    this.holePlacements().map((p, i) => ({
      id: `pl:${i}`,
      label: p.faceId.startsWith('vertex:')
        ? `Hole ${i + 1} — vertex ${p.faceId.slice('vertex:'.length)}`
        : `Hole ${i + 1} — face ${p.faceId}`,
      icon: p.faceId.startsWith('vertex:') ? 'fiber_manual_record' : 'radio_button_unchecked',
    })));
  /** REQ 665 — Cosmetic-threads visibility toggle. Mirrors how the
   * Datums group is hidden as a whole via the tree's eye-icon. */
  cosmeticThreadsVisible = signal<boolean>(true);

  /** REQ 665 — One thread shell per tapped placement across every
   * Hole feature in the active tree. Rolled-back / suppressed /
   * hidden Hole features are excluded so what you see matches what
   * the kernel built. This computed runs INDEPENDENTLY of the
   * cosmetic-threads visibility toggle so the tree's "Cosmetic
   * Threads (N)" row stays at N>0 when the user just hides the
   * overlay (count is the # of placements; visibility only gates
   * the viewer input below). */
  private cosmeticThreadsAll = computed<CosmeticThread[]>(() => {
    const features = this.featureTree().features;
    const cutoff = this.rollbackBeforeIndex();
    const out: CosmeticThread[] = [];
    for (let i = 0; i < features.length; i++) {
      if (cutoff !== null && i >= cutoff) break;
      const f = features[i];
      if (f.type !== 'hole') continue;
      if ((f as any).holeType !== 'tapped') continue;
      if ((f as any).suppressed) continue;
      if ((f as any).visible === false) continue;
      const hf = f as import('../../../cad/lib/types').HoleFeature;
      let spec: ReturnType<typeof holeSpec>;
      try { spec = holeSpec(hf.standard, hf.size); } catch { continue; }
      const flipped = hf.flipped === true;
      const sign = flipped ? +1 : -1;
      const isBlind = hf.endCondition.kind === 'blind';
      const depth = hf.endCondition.kind === 'blind' ? hf.endCondition.depth : Infinity;
      // Tap-drill Ø honors the user's drill override so the stripe
      // band lines up with whatever cut the kernel actually made.
      const drillDia = hf.drillDiameterOverride && hf.drillDiameterOverride > 0
        ? hf.drillDiameterOverride : spec.tapDrillDiameter;
      for (const pl of hf.placements) {
        out.push({
          position: pl.position,
          axis: [sign * pl.faceNormal[0], sign * pl.faceNormal[1], sign * pl.faceNormal[2]],
          drillDiameter: drillDia,
          pitch: spec.threadPitch,
          depth,
          fitToBody: !isBlind,
        });
      }
    }
    return out;
  });

  /** Threads passed to the viewer — empty array when the visibility
   * toggle is off so the render group clears. Count for the tree row
   * comes from `cosmeticThreadsAll`. */
  cosmeticThreads = computed<CosmeticThread[]>(() =>
    this.cosmeticThreadsVisible() ? this.cosmeticThreadsAll() : []);
  cosmeticThreadsTotalCount = computed<number>(() => this.cosmeticThreadsAll().length);

  /** Translucent hole previews — one entry per placement, fed to the
   * viewer's holePreviews input. Empty when the sidebar is closed so
   * nothing renders for committed Hole features (those show real
   * cut geometry from the kernel). Dimensions are already resolved
   * (override ?? spec) so the preview reflects exactly what the
   * dispatcher will cut. */
  holePreviews = computed<HolePreview[]>(() => {
    if (!this.holeSidebar()) return [];
    const spec = this.holeSpec_();
    const drillD = this.holeDrillDiaOverride() ?? this.holeSpecDrillDia();
    const cboreD = this.holeCboreDiaOverride() ?? spec.counterboreDiameter;
    const cboreH = this.holeCboreDepthOverride() ?? spec.counterboreDepth;
    const cskD = this.holeCskDiaOverride() ?? spec.countersinkDiameter;
    const cskAng = this.holeCskAngleOverride() ?? spec.countersinkAngleDeg;
    const cskDepth = (cskD / 2) / Math.tan((cskAng / 2) * Math.PI / 180);
    const drillDepth = this.holeEndKind() === 'blind'
      ? this.holeDepth() : 200;  // through-all preview length; backend uses sentinel
    const kind = this.holeType();
    const flipped = this.holeFlipped();
    return this.holePlacements().map(p => {
      // Hole axis points INTO the body — opposite of the face normal
      // unless the user flipped it.
      const sign = flipped ? +1 : -1;
      const axis: [number, number, number] = [sign * p.faceNormal[0], sign * p.faceNormal[1], sign * p.faceNormal[2]];
      return {
        position: p.position,
        axis,
        drillDiameter: drillD,
        drillDepth,
        ...(kind === 'counterbore' ? { counterbore: { diameter: cboreD, depth: cboreH } } : {}),
        ...(kind === 'countersink' ? { countersink: { diameter: cskD, depth: cskDepth } } : {}),
      };
    });
  });

  // ── Datum Axis sidebar — REQ 660 ───────────────────────────────────
  /** Datum Axis sidebar context. 5 construction methods; pick slots
   * live in dedicated signals so each method dispatches its picks to
   * the right targets without leaking across methods. */
  datumAxisSidebar = signal<{
    method:
      | 'twoPoints'
      | 'alongEdge'
      | 'twoPlanesIntersection'
      | 'cylindricalFaceAxis'
      | 'pointAndPerpFace';
    editingFeatureId?: string;
  } | null>(null);
  /** Two-Points: needs two vertex picks (A then B). */
  datumAxisVertexA = signal<VertexRef | null>(null);
  datumAxisVertexB = signal<VertexRef | null>(null);
  /** Along-Edge + Point-And-Perp-Face: edge ref for axis along edge,
   * NOT used by point-and-perp-face (which uses planeRef instead). */
  datumAxisEdge = signal<EdgeRef3D | null>(null);
  /** Two-Planes-Intersection: two plane references. */
  datumAxisPlaneA = signal<PlaneRef | null>(null);
  datumAxisPlaneB = signal<PlaneRef | null>(null);
  /** Cylindrical-Face-Axis: picked face id + snapshot axis captured
   * at pick time (so geometry compute can resolve without re-walking
   * the BREP). */
  datumAxisCylinderFaceId = signal<string | null>(null);
  datumAxisCylinderFallback = signal<import('../../../cad/lib/types').Axis3 | null>(null);
  /** Point-And-Perp-Face: vertex + plane. Reuses datumAxisPlaneA for
   * the plane slot since the method only needs one. */

  // ── Datum Point sidebar — REQ 661 ──────────────────────────────────
  datumPointSidebar = signal<{
    method:
      | 'onVertex'
      | 'centerOfFace'
      | 'centerOfCircularEdge'
      | 'centerOfMass'
      | 'alongEdge'
      | 'threePlanes';
    editingFeatureId?: string;
  } | null>(null);
  /** REQ 1006 — On 3 planes picks, and the coordinate-system axis overrides
   * (datum axis ids) with the slot the next axis pick fills. */
  datumPointPlanes = signal<PlaneRef[]>([]);
  datumPointOrient = signal<{ z?: string; zFlip?: boolean; x?: string; xFlip?: boolean }>({});
  datumPointOrientSlot = signal<'z' | 'x'>('z');
  datumPointVertex = signal<VertexRef | null>(null);
  /** Center-Of-Face: picked face id + centroid snapshot for renumber survival. */
  datumPointFaceId = signal<string | null>(null);
  datumPointFaceFallback = signal<[number, number, number] | null>(null);
  /** Edge slot — used by centerOfCircularEdge AND alongEdge methods. */
  datumPointEdge = signal<EdgeRef3D | null>(null);
  /** Along-Edge: parametric position 0–1 (default 0.5 = midpoint). */
  datumPointT = signal<number>(0.5);
  /** Center-Of-Mass: body id + centroid snapshot. */
  datumPointBodyId = signal<string | null>(null);
  datumPointBodyFallback = signal<[number, number, number] | null>(null);

  /** Selection-list rows for the datum-axis picks (one per slot). */
  datumAxisVertexARows = computed<SelectionRow[]>(() =>
    this.datumAxisVertexA() ? [{ id: 'vtxA', label: 'Vertex A', icon: 'place' }] : []);
  datumAxisVertexBRows = computed<SelectionRow[]>(() =>
    this.datumAxisVertexB() ? [{ id: 'vtxB', label: 'Vertex B', icon: 'place' }] : []);
  datumAxisEdgeRows = computed<SelectionRow[]>(() =>
    this.datumAxisEdge() ? [{ id: 'edge', label: 'Edge', icon: 'timeline' }] : []);
  datumAxisPlaneARows = computed<SelectionRow[]>(() => {
    const r = this.datumAxisPlaneA();
    if (!r) return [];
    if (r.kind === 'datum') return [{ id: 'planeA', label: r.datumId.replace(/_/g, ' '), icon: 'crop_din' }];
    return [{ id: 'planeA', label: this._shortFaceLabel(r.faceId), icon: 'crop_square' }];
  });
  datumAxisPlaneBRows = computed<SelectionRow[]>(() => {
    const r = this.datumAxisPlaneB();
    if (!r) return [];
    if (r.kind === 'datum') return [{ id: 'planeB', label: r.datumId.replace(/_/g, ' '), icon: 'crop_din' }];
    return [{ id: 'planeB', label: this._shortFaceLabel(r.faceId), icon: 'crop_square' }];
  });
  datumAxisCylinderRows = computed<SelectionRow[]>(() => {
    const fid = this.datumAxisCylinderFaceId();
    return fid ? [{ id: 'cyl', label: this._shortFaceLabel(fid), icon: 'rotate_right' }] : [];
  });
  /** Selection-list rows for the datum-point picks. */
  datumPointVertexRows = computed<SelectionRow[]>(() =>
    this.datumPointVertex() ? [{ id: 'vtx', label: 'Vertex', icon: 'place' }] : []);
  datumPointFaceRows = computed<SelectionRow[]>(() => {
    const fid = this.datumPointFaceId();
    return fid ? [{ id: 'face', label: this._shortFaceLabel(fid), icon: 'crop_square' }] : [];
  });
  /** Selection-list rows for the extrude start / end / direction-2 picks.
   * Only the slot the condition kind uses is ever set. */
  private _extrudePickRows(vertexId: string | null, faceId: string | null, kind: string): SelectionRow[] {
    if (vertexId) return [{ id: 'vtx', label: 'Vertex', icon: 'place' }];
    if (!faceId) return [];
    if (kind === 'upToBody') {
      const bid = this.bodyIdForFaceId(faceId);
      const name = bid ? this.bodies().find(b => b.id === bid)?.name : null;
      return [{ id: 'body', label: name || `Body ${bid ?? '?'}`, icon: 'view_in_ar' }];
    }
    return [{ id: 'face', label: this._shortFaceLabel(faceId), icon: 'crop_square' }];
  }
  extrudeStartRows = computed(() => this._extrudePickRows(
    this.extrudeStartUpToVertexId(), this.extrudeStartUpToFaceId(), this.extrudeStartKind()));
  extrudeEndRows = computed(() => this._extrudePickRows(
    this.extrudeUpToVertexId(), this.extrudeUpToFaceId(), this.extrudeEndKind()));
  extrudeDir2Rows = computed(() => this._extrudePickRows(
    this.extrudeDir2UpToVertexId(), this.extrudeDir2UpToFaceId(), this.extrudeDir2EndKind()));
  pickFaceLabel(kind: string): string {
    return kind === 'upToBody' ? 'Target body' : kind === 'offsetFromSurface' ? 'Reference face' : 'Target face';
  }
  pickFaceTestid(prefix: string, kind: string): string {
    return `${prefix}-${kind === 'upToBody' ? 'body' : kind === 'offsetFromSurface' ? 'offset-face' : 'face'}`;
  }
  clearExtrudeStartPick(): void {
    this.extrudeStartUpToVertexId.set(null);
    this.extrudeStartUpToFaceId.set(null);
    this.extrudeStartUpToFaceFallback.set(null);
  }
  clearExtrudeEndPick(target: 'end' | 'end2'): void {
    if (target === 'end') {
      this.extrudeUpToVertexId.set(null);
      this.extrudeUpToFaceId.set(null);
      this.extrudeUpToFaceFallback.set(null);
    } else {
      this.extrudeDir2UpToVertexId.set(null);
      this.extrudeDir2UpToFaceId.set(null);
      this.extrudeDir2UpToFaceFallback.set(null);
    }
  }
  revolveAxisRows = computed<SelectionRow[]>(() =>
    this.revolveAxisLineId() ? [{ id: 'axis', label: this.revolveAxisLabel() ?? 'Axis line', icon: 'straighten' }] : []);
  datumPointEdgeRows = computed<SelectionRow[]>(() =>
    this.datumPointEdge() ? [{ id: 'edge', label: 'Edge', icon: 'timeline' }] : []);
  datumPointPlaneRows = computed<SelectionRow[]>(() => this.datumPointPlanes().map((r, i) => ({
    id: String(i),
    label: r.kind === 'datum' ? this._datumLabel(r.datumId) : this._shortFaceLabel(r.faceId),
    icon: r.kind === 'datum' ? 'crop_din' : 'crop_square',
  })));
  datumPointZRows = computed<SelectionRow[]>(() => {
    const z = this.datumPointOrient().z;
    return z ? [{ id: 'z', label: this._datumLabel(z), icon: 'north' }] : [];
  });
  datumPointXRows = computed<SelectionRow[]>(() => {
    const x = this.datumPointOrient().x;
    return x ? [{ id: 'x', label: this._datumLabel(x), icon: 'east' }] : [];
  });
  /** Readable name for an assembly datum id (origin / component / skeleton). */
  _datumLabel(id: string): string {
    const parts = id.split(':');
    const datum = parts[parts.length - 1];
    const desc = ORIGIN_DATUM_DESCRIPTORS.find(d => d.id === datum);
    if (parts[0] === 'inst') return `${this.asm.partName(this.asm.instances().find(i => i.instanceId === parts[1])?.partID ?? 0)} · ${desc?.label ?? datum}`;
    const feat = this.featureTree().features.find(f => f.id === parts[0]);
    const name = (feat as { name?: string } | undefined)?.name;
    if (feat) return parts.length > 1 ? `${name || 'Point'} · ${desc?.label ?? datum}` : (name || id);
    return desc?.label ?? id;
  }
  datumPointBodyRows = computed<SelectionRow[]>(() => {
    const bid = this.datumPointBodyId();
    return bid ? [{ id: 'body', label: `Body ${bid}`, icon: 'view_in_ar' }] : [];
  });

  // ── Shell sidebar — REQ 659 ────────────────────────────────────────
  /** Shell sidebar context. `editingFeatureId` set in edit mode so
   * commit updates the existing feature rather than appending. */
  shellSidebar = signal<{ editingFeatureId?: string } | null>(null);
  /** Picked faces to remove. Each pick captures a fallback centroid +
   * normal so the kernel can match geometrically. */
  shellFaces = signal<import('../../../cad/lib/types').ShellFaceRef[]>([]);
  /** Wall thickness magnitude (mm). Combined with direction at commit. */
  shellThickness = signal<number>(2);
  shellThicknessExpression = signal<string | null>(null);
  /** Inward (default) or outward. */
  shellDirection = signal<'inward' | 'outward'>('inward');

  /** Selection-list rows for picked shell faces. */
  shellFaceRows = computed<SelectionRow[]>(() => {
    return this.shellFaces().map((f, idx) => ({
      id: `face:${idx}`,
      label: this._shortFaceLabel(f.faceId),
      icon: 'crop_square',
    }));
  });

  // ── Pattern sidebar — REQ 658 ──────────────────────────────────────
  // Mirror Feature, Linear Pattern, Circular Pattern all share one
  // sidebar with a kind-discriminated UI. Input signals are partitioned
  // by kind so switching kinds doesn't drag stale values into the new
  // form — the open handler resets them.
  patternSidebar = signal<{
    kind: 'mirror' | 'linearPattern' | 'circularPattern';
    editingFeatureId?: string;
  } | null>(null);
  /** Mirror: the plane to reflect across. Picked via face/datum picks. */
  patternPlaneRef = signal<PlaneRef | null>(null);
  /** Mirror: selected origin datum option in the dropdown (or '' for
   * face-pick mode). Two-way bound with patternPlaneRef when the user
   * picks an origin plane via the dropdown. */

  /** Linear: direction 1 axis + spacing + count + flipped. Count
   * supports expressions via the equations doc (REQ 658 update). */
  patternDir1AxisId = signal<AxisChoice>('x_axis');
  patternDir1Spacing = signal<number>(10);
  patternDir1SpacingExpression = signal<string | null>(null);
  patternDir1Count = signal<number>(3);
  patternDir1CountExpression = signal<string | null>(null);
  patternDir1Flipped = signal<boolean>(false);
  patternDir2Enabled = signal<boolean>(false);
  patternDir2AxisId = signal<AxisChoice>('y_axis');
  patternDir2Spacing = signal<number>(10);
  patternDir2SpacingExpression = signal<string | null>(null);
  patternDir2Count = signal<number>(2);
  patternDir2CountExpression = signal<string | null>(null);
  patternDir2Flipped = signal<boolean>(false);

  /** Circular: rotation axis + count + mode + angle. */
  patternCircAxisId = signal<AxisChoice>('z_axis');
  patternCircCount = signal<number>(4);
  patternCircCountExpression = signal<string | null>(null);
  patternCircMode = signal<'equalSpacing' | 'specifiedAngle'>('equalSpacing');
  patternCircAngleDeg = signal<number>(360);
  patternCircAngleExpression = signal<string | null>(null);
  patternCircFlipped = signal<boolean>(false);

  /** Feature-mode pattern/mirror (REQ 822). 'bodies' = the legacy whole-body
   * behavior; 'features' re-applies the selected seed features' add/cut at each
   * instance. */
  patternSeedKind = signal<'bodies' | 'features'>('bodies');
  patternSeedFeatureIds = signal<string[]>([]);
  /** Geometry pattern (REQ 841): copy the seed group's finished geometry rather
   * than re-running its booleans per instance. Only meaningful in 'features' mode.
   * Default ON (opt out for patterns that must re-evaluate per instance). */
  patternGeometryPattern = signal<boolean>(true);

  /** Upstream features eligible to be pattern/mirror seeds — the solid-modifying
   * feature types, taken from before the pattern being edited (or all, when
   * creating, since the new pattern lands at the end). */
  patternableSeedFeatures = computed<Array<{ id: string; label: string; icon: string }>>(() => {
    const PATTERNABLE: Record<string, string> = {
      extrude: 'Extrude', cutExtrude: 'Cut-Extrude', revolve: 'Revolve', cutRevolve: 'Cut-Revolve',
      sweep: 'Sweep', cutSweep: 'Cut-Sweep', loft: 'Loft', hole: 'Hole',
      fillet: 'Fillet', chamfer: 'Chamfer', shell: 'Shell',
      // Patterns/mirrors can themselves be seeds (nest one inside another).
      mirror: 'Mirror', linearPattern: 'Linear Pattern', circularPattern: 'Circular Pattern',
    };
    const ICON: Record<string, string> = {
      extrude: 'north', cutExtrude: 'content_cut', revolve: 'rotate_right', cutRevolve: 'rotate_left',
      sweep: 'gesture', cutSweep: 'gesture', loft: 'layers', hole: 'circle',
      fillet: 'rounded_corner', chamfer: 'details', shell: 'crop_free',
      mirror: 'flip', linearPattern: 'grid_on', circularPattern: 'rotate_right',
    };
    const editId = this.patternSidebar()?.editingFeatureId;
    const out: Array<{ id: string; label: string; icon: string }> = [];
    for (const f of this.featureTree().features) {
      if (editId && f.id === editId) break;  // upstream of the pattern only
      const base = PATTERNABLE[f.type];
      if (!base) continue;
      const name = (f as { name?: string }).name?.trim();
      out.push({ id: f.id, label: name || base, icon: ICON[f.type] || 'widgets' });
    }
    return out;
  });

  togglePatternSeed(id: string): void {
    const cur = this.patternSeedFeatureIds();
    this.patternSeedFeatureIds.set(cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]);
  }

  /** Selection-list row for the active mirror plane pick. */
  patternPlaneRows = computed<SelectionRow[]>(() => {
    const r = this.patternPlaneRef();
    if (!r) return [];
    if (r.kind === 'datum') return [{ id: 'mirrorPlane', label: r.datumId.replace(/_/g, ' '), icon: 'crop_din' }];
    return [{ id: 'mirrorPlane', label: this._shortFaceLabel(r.faceId), icon: 'crop_square' }];
  });

  /** Floor an instance-count value to a positive integer with a
   * minimum. Used by the pattern sidebar's dim-input commits — the
   * resolved expression may be 4.5 or 0; we floor and clamp to keep
   * the kernel happy. */
  _floorPositiveInt(v: number, min: number): number {
    if (!Number.isFinite(v)) return min;
    return Math.max(min, Math.floor(v));
  }

  /** Short, human-readable label for a face id. Face IDs are JSON
   * persistent-names like `{"feature_id":"f31#body#body0","role":"side","sub_index":4,"upstream_refs":[]}`
   * — way too long for a row label. Parse and reduce to `Face f31 #4`
   * style. Falls back to the raw id when parsing fails. */
  private _shortFaceLabel(faceId: string): string {
    try {
      const obj = JSON.parse(faceId) as { feature_id?: string; role?: string; sub_index?: number };
      // feature_id may have a `#body#body0` suffix — strip it for
      // brevity; the user picked a specific face on a specific body
      // but the role+sub_index disambiguate it.
      const feat = (obj.feature_id || '').split('#')[0] || '?';
      const role = obj.role || '';
      const sub = obj.sub_index;
      if (role === 'cap_top') return `Face ${feat} top`;
      if (role === 'cap_bottom') return `Face ${feat} bottom`;
      if (role === 'side' && sub !== undefined) return `Face ${feat} #${sub}`;
      return `Face ${feat}`;
    } catch {
      return 'Face';
    }
  }

  /** Selection-list row for the active refA pick. */
  datumPlaneRefARows = computed<SelectionRow[]>(() => {
    const r = this.datumPlaneRefA();
    if (!r) return [];
    if (r.kind === 'datum') return [{ id: 'refA', label: r.datumId.replace(/_/g, ' '), icon: 'crop_din' }];
    return [{ id: 'refA', label: this._shortFaceLabel(r.faceId), icon: 'crop_square' }];
  });
  datumPlaneRefBRows = computed<SelectionRow[]>(() => {
    const r = this.datumPlaneRefB();
    if (!r) return [];
    if (r.kind === 'datum') return [{ id: 'refB', label: r.datumId.replace(/_/g, ' '), icon: 'crop_din' }];
    return [{ id: 'refB', label: this._shortFaceLabel(r.faceId), icon: 'crop_square' }];
  });
  datumPlaneEdgeRows = computed<SelectionRow[]>(() => {
    const e = this.datumPlaneEdge();
    return e ? [{ id: 'edge', label: 'Edge', icon: 'timeline' }] : [];
  });
  datumPlaneVertexRows = computed<SelectionRow[]>(() => {
    return this.datumPlaneVertices().map((_v, idx) => ({
      id: `v:${idx}`, label: `Vertex ${idx + 1}`, icon: 'place',
    }));
  });
  datumPlaneCylinderRows = computed<SelectionRow[]>(() => {
    const c = this.datumPlaneCylinderFaceId();
    return c ? [{ id: 'cyl', label: this._shortFaceLabel(c), icon: 'rotate_right' }] : [];
  });

  /** Live preview transforms for the active pattern sidebar. Returns
   * the same `PatternTransform[]` the kernel would consume — the
   * viewer clones the most-recent body's mesh at each transform to
   * render ghost copies. Null when no sidebar is open or inputs are
   * not yet valid. REQ 658. */
  patternPreview = computed<{
    kind: 'mirror' | 'linearPattern' | 'circularPattern';
    transforms: import('../../../cad/lib/pattern').PatternTransform[];
  } | null>(() => {
    const ctx = this.patternSidebar();
    if (!ctx) return null;
    // Feature-mode previews would need per-instance delta geometry the kernel
    // owns; skip the body-clone ghost (it'd be misleading). Exact on commit.
    if (this.patternSeedKind() === 'features') return null;
    try {
      if (ctx.kind === 'mirror') {
        const ref = this.patternPlaneRef();
        if (!ref) return null;
        const snap = this._resolvePlaneRefSnapshot(ref);
        if (!snap) return null;
        return { kind: 'mirror', transforms: [{ kind: 'mirror', origin: snap.origin, normal: snap.normal }] };
      }
      if (ctx.kind === 'linearPattern') {
        const a1 = this.axisFor('dir1');
        const a2 = this.axisFor('dir2');
        if (!a1 || (this.patternDir2Enabled() && !a2)) return null;
        const tForm: import('../../../cad/lib/types').LinearPatternFeature = {
          id: '__preview__',
          type: 'linearPattern',
          direction1: {
            ...a1,
            spacing: this.patternDir1Spacing(),
            count: this.patternDir1Count(),
            flipped: this.patternDir1Flipped(),
          },
          direction2: this.patternDir2Enabled() ? {
            ...a2!,
            spacing: this.patternDir2Spacing(),
            count: this.patternDir2Count(),
            flipped: this.patternDir2Flipped(),
          } : undefined,
        };
        return { kind: 'linearPattern', transforms: linearTransforms(tForm) };
      }
      if (ctx.kind === 'circularPattern') {
        const ac = this.axisFor('circ');
        if (!ac) return null;
        const tForm: import('../../../cad/lib/types').CircularPatternFeature = {
          id: '__preview__',
          type: 'circularPattern',
          ...ac,
          count: this.patternCircCount(),
          mode: this.patternCircMode(),
          angleDeg: this.patternCircAngleDeg(),
          flipped: this.patternCircFlipped(),
        };
        return { kind: 'circularPattern', transforms: circularTransforms(tForm) };
      }
    } catch {
      // Invalid input (e.g. zero spacing, count < 2). No preview until
      // the user fixes it; canCommitPattern keeps the OK button off.
      return null;
    }
    return null;
  });

  /** Live preview plane computed from the in-progress sidebar state.
   * Updates on every pick / scalar change so the viewer can render a
   * translucent quad showing where the resulting plane will land. */
  datumPlanePreview = computed<Plane3 | null>(() => {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return null;
    const draft = this._buildDatumPlaneFeature(ctx.editingFeatureId || '__preview__');
    if (!draft) return null;
    // REQ 912 — in assembly mode, resolve against the composed assembly
    // datums (origin + skeleton planes), not the (empty) part geometry.
    // REQ 1007 — include every component's datums (shown or not) so tree picks preview.
    const geo = this.assemblyMode()
      ? { ...this.asm.geometry(), datums: this._asmPickDatums() }
      : (this.geometry() ?? { datums: [], faces: [], topology: { vertices: [], edges: [] } });
    const res = computeDatumPlane(draft, geo);
    return res.ok ? res.plane : null;
  });

  /** REQ 1007 — where the point being built will land (and, in an assembly,
   * its coordinate-system axes), updated live as picks change. */
  datumPointPreview = computed<{ position: [number, number, number]; quaternion?: [number, number, number, number] } | null>(() => {
    const ctx = this.datumPointSidebar();
    if (!ctx) return null;
    const draft = this._buildDatumPointFeature(ctx.editingFeatureId || '__preview__');
    if (!draft) return null;
    if (!this.assemblyMode()) {
      const res = computeDatumPoint(draft, this.geometry() ?? { datums: [], faces: [], topology: { vertices: [], edges: [] } });
      return res.ok ? { position: res.position as [number, number, number] } : null;
    }
    const anchor = this._skeletonPointAnchor(draft);
    if (!anchor) return null;
    const placement = this.asm.regen()?.instances.find(i => i.instanceId === anchor.instanceId)?.placement;
    const ownerQ = (placement?.quaternion ?? [0, 0, 0, 1]) as Quat;
    return {
      position: placement ? transformPoint(placement, anchor.local) : anchor.local,
      quaternion: qMul(ownerQ, anchor.quat),
    };
  });

  /** Remove dispatcher used by every datum-plane selection list.
   * Routes to the right slot reset based on the row id prefix. */
  removeDatumPlaneRow(rowId: string): void {
    if (rowId === 'refA') this.datumPlaneRefA.set(null);
    else if (rowId === 'refB') this.datumPlaneRefB.set(null);
    else if (rowId === 'edge') this.datumPlaneEdge.set(null);
    else if (rowId === 'cyl') this.datumPlaneCylinderFaceId.set(null);
    else if (rowId.startsWith('v:')) {
      const idx = Number(rowId.slice(2));
      const cur = this.datumPlaneVertices();
      if (Number.isFinite(idx)) this.datumPlaneVertices.set(cur.filter((_, i) => i !== idx));
    }
  }

  // ── Measure sidebar ────────────────────────────────────────────────
  // Active when the user opens the Measure tool. Accumulates picked
  // vertices / edges / faces; the live `measureResult` computed signal
  // turns the current pick list into a distance / angle / length report.
  measureSidebar = signal<boolean>(false);
  measureItems = signal<MeasureItem[]>([]);
  measureResult = computed(() => computeMeasure(this.measureItems(), 'mm'));

  // Chamfer mode (ignored when the sidebar is in fillet mode).
  //   - 'equal'         single leg, applied symmetrically (45°).
  //   - 'twoDistance'   leg + secondary leg (asymmetric).
  //   - 'distanceAngle' leg + angle from the reference face (degrees).
  edgeBlendChamferMode = signal<'equal' | 'twoDistance' | 'distanceAngle'>('equal');
  // Secondary distance for two-distance chamfer mode.
  edgeBlendDistance2 = signal<number>(1);
  edgeBlendDistance2Expression = signal<string | null>(null);
  // Angle (degrees) for distance-angle chamfer mode.
  edgeBlendAngle = signal<number>(45);
  edgeBlendAngleExpression = signal<string | null>(null);
  // Note: `edgePickMode` is the existing debug-edge-pick signal — we
  // re-use it here. When the blend sidebar is open AND edgePickMode is
  // true, onEdgePicked routes to addEdgeBlendEdge instead of pickedEdge.

  /** SelectionRow projection of `edgeBlendRows`, for the generic
   * `<cad-selection-list>` component. Each row's id encodes its kind
   * via a `face:` / `edge:` prefix so a single `removeEdgeBlendRow`
   * handler can route to the right underlying remove method. */
  edgeBlendSelectionRows = computed<SelectionRow[]>(() => {
    return this.edgeBlendRows().map(row => {
      if (row.kind === 'face') {
        return {
          id: `face:${row.faceId}`,
          label: row.label,
          icon: 'crop_square',
          tooltip: 'Remove this face (and all its edges)',
        };
      }
      if (row.kind === 'edgeGroup') {
        return {
          id: `edgeGroup:${row.edgeGroupId}`,
          label: row.label,
          icon: 'timeline',
          tooltip: 'Remove this edge (and all tangent-continuous neighbors)',
        };
      }
      return {
        id: `edge:${row.edgeIndex}`,
        label: row.label,
        icon: 'timeline',
        tooltip: 'Remove this edge',
      };
    });
  });

  /** Single remove dispatcher for `<cad-selection-list>` rows. Parses
   * the prefix the projection added and routes to the right underlying
   * remove method on `edgeBlendEdges`. */
  removeEdgeBlendRow(rowId: string): void {
    if (rowId.startsWith('face:')) {
      this.removeEdgeBlendFace(rowId.slice('face:'.length));
    } else if (rowId.startsWith('edgeGroup:')) {
      this.removeEdgeBlendEdgeGroup(rowId.slice('edgeGroup:'.length));
    } else if (rowId.startsWith('edge:')) {
      const idx = Number(rowId.slice('edge:'.length));
      if (Number.isFinite(idx)) this.removeEdgeBlendEdge(idx);
    }
  }

  /** Grouped view of `edgeBlendEdges` for the sidebar UI:
   *   - Each unique `faceId` becomes one row labelled "Face N" — N is
   *     the face's insertion order among faces picked in this sidebar.
   *   - Each loose edge (no `faceId`) becomes one "Edge N" row.
   * Order follows insertion, so the user sees rows appear in click order.
   * Removing a face row removes every underlying edge that shares its
   * faceId; removing an edge row removes that single edge. */
  edgeBlendRows = computed<Array<
    | { kind: 'face'; label: string; faceId: string }
    | { kind: 'edgeGroup'; label: string; edgeGroupId: string }
    | { kind: 'edge'; label: string; edgeIndex: number }
  >>(() => {
    const rows: Array<
      | { kind: 'face'; label: string; faceId: string }
      | { kind: 'edgeGroup'; label: string; edgeGroupId: string }
      | { kind: 'edge'; label: string; edgeIndex: number }
    > = [];
    const seenFaces = new Set<string>();
    const seenEdgeGroups = new Set<string>();
    let faceCount = 0;
    let edgeCount = 0;
    this.edgeBlendEdges().forEach((e, idx) => {
      if (e.faceId) {
        if (seenFaces.has(e.faceId)) return;
        seenFaces.add(e.faceId);
        faceCount += 1;
        rows.push({ kind: 'face', label: `Face ${faceCount}`, faceId: e.faceId });
      } else if (e.edgeGroupId) {
        if (seenEdgeGroups.has(e.edgeGroupId)) return;
        seenEdgeGroups.add(e.edgeGroupId);
        edgeCount += 1;
        rows.push({ kind: 'edgeGroup', label: `Edge ${edgeCount}`, edgeGroupId: e.edgeGroupId });
      } else {
        edgeCount += 1;
        rows.push({ kind: 'edge', label: `Edge ${edgeCount}`, edgeIndex: idx });
      }
    });
    return rows;
  });

  /** Live preview payload for the viewer's edgeBlendPreview overlay.
   * Active only while the blend sidebar is open AND at least one edge
   * has been picked. Updates on every value/edges change so the user
   * sees the tube/offset resize in real time. */
  edgeBlendPreviewSig = computed(() => {
    const ctx = this.edgeBlendSidebar();
    if (!ctx) return null;
    const edges = this.edgeBlendEdges();
    if (edges.length === 0) return null;
    const value = this.edgeBlendValue();
    if (!isFinite(value) || value <= 0) return null;
    return { kind: ctx.kind, value, edges };
  });

  // ── Sweep / Cut Sweep sidebar ──────────────────────────────────────────
  // Profile + path live on different sketches; the sidebar's two
  // dropdowns hold the picks. Merge applies to additive sweep only.
  sweepSidebar = signal<{
    /** 'sweep' (additive, default) or 'cutSweep' (subtractive). */
    mode: 'sweep' | 'cutSweep';
    /** Set when editing an existing feature; commit updates instead of
     * appending. Same pattern as extrudeSidebar.editingFeatureId. */
    editingFeatureId?: string;
  } | null>(null);
  sweepProfileSketchId = signal<string | null>(null);
  sweepPathSketchId = signal<string | null>(null);
  /** "Merge result" toggle for additive sweep. Cut sweep ignores it. */
  sweepMerge = signal<boolean>(true);
  /** Sketch points exposed as pickable vertices (in addition to BRep
   * vertices coming from the kernel). Includes every point in every
   * VISIBLE sketch — construction points count, since users explicitly
   * place those as references. Ids are namespaced `sketch:<sketchId>/
   * <pointId>` so the backend resolver can tell them apart from BRep
   * topology vertices when computing the Up to Vertex distance. */
  sketchPickableVertices = computed<Array<{ id: string; position: [number, number, number] }>>(() => {
    const doc = this.doc();
    const out: Array<{ id: string; position: [number, number, number] }> = [];
    for (const [sid, sketch] of Object.entries(doc.sketches)) {
      if (sketch.visible === false) continue;
      for (const e of sketch.state.entities) {
        if (e.kind !== 'point') continue;
        out.push({ id: `sketch:${sid}/${e.id}`, position: projectTo3D(sketch.plane, e.x, e.y) });
      }
    }
    return out;
  });
  /** Region indices the user has picked for extrusion. Each region is one
   * planar zone (outer loop + 0..N inner holes); selecting the donut
   * region of two concentric circles produces an annular extrude. */
  extrudeSelectedRegions = signal<Set<number>>(new Set([0]));
  /** Selected region indices that still exist in the sketch, sorted. A saved
   * selection can name regions the sketch no longer has (its text resolved to
   * fewer glyphs); those can't be clicked off in the viewer, so drop them on
   * commit instead of saving an index regen will skip. */
  private _liveRegionIndices(sketchId: string): number[] {
    const sketch = this.doc().sketches[sketchId];
    const count = sketch ? extractRegions(sketch.state, this.textResolver()).regions.length : 0;
    return [...this.extrudeSelectedRegions()].filter(i => i < count).sort((a, b) => a - b);
  }
  /** Region index the pointer is hovering in the viewer; null when not on
   * a fill. Updated by the viewer's profileFillHover output. */
  extrudeHoveredRegion = signal<number | null>(null);
  /** Translucent fills the viewer renders when the Extrude sidebar is open.
   * One per planar region in the host sketch (nested loops collapse into
   * region+holes via extractRegions). Clicking a fill toggles the region
   * in `extrudeSelectedRegions`. */
  profileFills = computed<ProfileFill[]>(() => {
    const ctx = this.extrudeSidebar() ?? this.revolveSidebar();
    if (!ctx) return [];
    const sketch = this.doc().sketches[ctx.sketchId];
    if (!sketch) return [];
    const { regions } = extractRegions(sketch.state, this.textResolver());
    const out: ProfileFill[] = [];
    for (let i = 0; i < regions.length; i++) {
      const region = regions[i];
      const poly2d = tessellateProfileLoop(region.outer);
      if (poly2d.length < 3) continue;
      const polygon3d = poly2d.map(p => projectTo3D(sketch.plane, p.x, p.y));
      const holePolygons3d = region.holes
        .map(h => tessellateProfileLoop(h))
        .filter(h => h.length >= 3)
        .map(h => h.map(p => projectTo3D(sketch.plane, p.x, p.y)));
      out.push({ index: i, polygon3d, holePolygons3d, normal: sketch.plane.normal });
    }
    return out;
  });
  /** Constraint id currently in inline-edit mode. Smart Dim's placement
   * click sets this (so the value popup opens right after creation), and
   * double-clicking an existing label also sets it. The viewer renders an
   * <input> in place of the label for this id. */
  editingDimensionId = signal<string | null>(null);

  /** Revolve axis-pick mode. Mirrors vertexPickMode / facePickMode: when
   * true the viewer renders the revolve target sketch's lines as
   * pickable highlights and a click emits axisPicked. */
  axisPickMode = signal<boolean>(false);

  /** Edge-pick mode — when on, the viewer enables edge hover +
   * click. Driven by the footer selection filter, the fillet /
   * chamfer sidebar's "Pick edges from viewer" button, and the
   * Convert Entities sketch tool. */
  edgePickMode = signal<boolean>(false);

  /** Translucent ghost mesh for in-progress Extrude / Cut / Revolve.
   * Tracks the open sidebar's params; null when no preview applies.
   * Generation is debounced via a microtask but otherwise runs on every
   * signal change — the cheap-path geometry builder is fast enough that
   * 200ms typing produces no visible jank. */
  featurePreview = computed<{
    kind: 'add' | 'cut';
    positions: Float32Array;
    normals: Float32Array;
    indices: Uint32Array;
  } | null>(() => {
    const ex = this.extrudeSidebar();
    const rv = this.revolveSidebar();
    if (ex) {
      const sketch = this.doc().sketches[ex.sketchId];
      if (!sketch) return null;
      const distance = this.extrudeDistance();
      const flipped = this.extrudeFlipped();
      const endCondition = this.resolveEndCondition() ?? { kind: 'blind' as const };
      const regionIndices = [...this.extrudeSelectedRegions()];
      if (regionIndices.length === 0) return null;
      const startCondition = this.resolveStartCondition() ?? { kind: 'sketchPlane' as const };
      const d2End = this.resolveDir2EndCondition();
      const direction2 = (this.extrudeDir2Enabled() && this.extrudeEndKind() !== 'midPlane' && d2End)
        ? { distance: this.extrudeDir2Distance(), endCondition: d2End }
        : undefined;
      const startOffsetOverride = this.resolveStartOffsetForPreview(startCondition, sketch.plane);
      const mesh = extrudePreview({
        sketchState: sketch.state, plane: sketch.plane,
        distance, flipped, regionIndices, endCondition,
        startCondition, direction2, startOffsetOverride,
        resolveText: this.textResolver(),
      });
      if (!mesh) return null;
      return { kind: ex.mode === 'cutExtrude' ? 'cut' : 'add', ...mesh };
    }
    if (rv) {
      const sketch = this.doc().sketches[rv.sketchId];
      if (!sketch) return null;
      const axisLineId = this.revolveAxisLineId();
      if (!axisLineId) return null;
      const regionIndices = [...this.extrudeSelectedRegions()];
      if (regionIndices.length === 0) return null;
      const mesh = revolvePreview({
        sketchState: sketch.state, plane: sketch.plane,
        axisLineId, angleDeg: this.revolveAngle(), flipped: this.revolveFlipped(),
        regionIndices,
      });
      if (!mesh) return null;
      return { kind: rv.mode === 'cutRevolve' ? 'cut' : 'add', ...mesh };
    }
    const sw = this.sweepSidebar();
    if (sw) {
      const profileId = this.sweepProfileSketchId();
      const pathId = this.sweepPathSketchId();
      if (!profileId || !pathId || profileId === pathId) return null;
      const profile = this.doc().sketches[profileId];
      const path = this.doc().sketches[pathId];
      if (!profile || !path) return null;
      const mesh = sweepPreview({
        profileSketchState: profile.state, profilePlane: profile.plane,
        pathSketchState: path.state, pathPlane: path.plane,
        regionIndices: [0],
      });
      if (!mesh) return null;
      return { kind: sw.mode === 'cutSweep' ? 'cut' : 'add', ...mesh };
    }
    return null;
  });

  /** Pickable axis candidates for the active Revolve sidebar — every line
   * in the revolve target sketch, projected to 3D via the sketch's plane.
   * Empty when no revolve sidebar is open. */
  axisCandidates3D = computed<Array<{
    id: string; p1: [number, number, number]; p2: [number, number, number]; construction?: boolean;
  }>>(() => {
    const ctx = this.revolveSidebar();
    if (!ctx) return [];
    const sketch = this.doc().sketches[ctx.sketchId];
    if (!sketch) return [];
    const out: Array<{ id: string; p1: [number, number, number]; p2: [number, number, number]; construction?: boolean }> = [];
    const findPt = (pid: string) => sketch.state.entities.find(
      (e): e is import('../../../cad/lib/types').PointEntity => e.id === pid && e.kind === 'point',
    );
    for (const e of sketch.state.entities) {
      if (e.kind !== 'line') continue;
      const a = findPt(e.startId);
      const b = findPt(e.endId);
      if (!a || !b) continue;
      out.push({
        id: e.id,
        p1: projectTo3D(sketch.plane, a.x, a.y),
        p2: projectTo3D(sketch.plane, b.x, b.y),
        construction: !!(e as { construction?: boolean }).construction,
      });
    }
    return out;
  });
  /** Constraint id currently SELECTED (single-clicked). Distinct from
   * editing — selected means "highlighted, ready for Delete-key removal".
   * Single-click switches selection between dimensions; click elsewhere /
   * Esc clears it. Double-click promotes to editing. */
  selectedConstraintId = signal<string | null>(null);
  /** The selected constraint when it's a DIMENSION (has a value) in the
   * active sketch — drives the dimension-properties sidebar panel. */
  selectedDimension = computed<SketchConstraint | null>(() => {
    const id = this.selectedConstraintId();
    if (!id) return null;
    const c = this.activeSketchConstraints().find(c => c.id === id);
    return c && c.value !== undefined ? c : null;
  });
  /** Explicit section heights (px) once the user drags a rail divider;
   * null = natural height. Persisted like the feature-tree ↔ bodies
   * split. */
  readonly dimPropsBasisPx = signal<number | null>(Number(localStorage.getItem('cadDimPropsBasis')) || null);
  readonly sketchPlaneBasisPx = signal<number | null>(Number(localStorage.getItem('cadSketchPlaneBasis')) || null);
  readonly toolOptsBasisPx = signal<number | null>(Number(localStorage.getItem('cadToolOptsBasis')) || null);
  readonly projectedBasisPx = signal<number | null>(Number(localStorage.getItem('cadProjectedBasis')) || null);
  /** Per-section collapse for the sketch rail (Sketch Plane / Dimension /
   * Constraints) — same persisted-chevron pattern as the feature-tree ↔
   * bodies sections. */
  readonly sketchPlaneCollapsed = signal<boolean>(localStorage.getItem('cadSketchPlaneCollapsed') === '1');
  readonly dimPropsCollapsed = signal<boolean>(localStorage.getItem('cadDimPropsCollapsed') === '1');
  readonly constraintsCollapsed = signal<boolean>(localStorage.getItem('cadConstraintsCollapsed') === '1');
  readonly toolOptsCollapsed = signal<boolean>(localStorage.getItem('cadToolOptsCollapsed') === '1');
  readonly projectedCollapsed = signal<boolean>(localStorage.getItem('cadProjectedCollapsed') === '1');
  toggleRailSection(which: 'plane' | 'dim' | 'constraints' | 'toolOpts' | 'projected'): void {
    const sig = which === 'plane' ? this.sketchPlaneCollapsed
      : which === 'dim' ? this.dimPropsCollapsed
      : which === 'toolOpts' ? this.toolOptsCollapsed
      : which === 'projected' ? this.projectedCollapsed : this.constraintsCollapsed;
    const key = which === 'plane' ? 'cadSketchPlaneCollapsed'
      : which === 'dim' ? 'cadDimPropsCollapsed'
      : which === 'toolOpts' ? 'cadToolOptsCollapsed'
      : which === 'projected' ? 'cadProjectedCollapsed' : 'cadConstraintsCollapsed';
    const v = !sig();
    sig.set(v);
    localStorage.setItem(key, v ? '1' : '0');
  }
  /** The active sketch tool's rail section descriptor (the STANDARD
   * tool-options slot between Sketch Plane and Dimension/Constraints), or
   * null when the current tool has no rail panel. */
  railTool = computed<{ tool: string; label: string; icon?: string; svgIcon?: string } | null>(() => {
    switch (this.sketchEditorRef()?.tool()) {
      case 'circle': return { tool: 'circle', label: 'Circle', svgIcon: 'cad-circle' };
      case 'trim': return { tool: 'trim', label: 'Trim', svgIcon: 'cad-trim' };
      case 'mirror': return { tool: 'mirror', label: 'Mirror Entities', icon: 'flip' };
      case 'convert-entities': return { tool: 'convert-entities', label: 'Convert Entities', svgIcon: 'cad-convert' };
      default: return null;
    }
  });

  /** REQ 1032 — Circle tool placement modes (rail options). */
  readonly circleModes: Array<{ mode: CircleMode; label: string }> = [
    { mode: 'single', label: 'Single circle' },
    { mode: 'repeat', label: 'Repeat — same diameter, one click each' },
    { mode: 'boss', label: 'Repeat boss — concentric pair, one click each' },
  ];
  circleModeHint(): string {
    const ed = this.sketchEditorRef();
    if (!ed) return '';
    const started = !!ed.circleRepeat();
    switch (ed.circleMode()) {
      case 'repeat': return started
        ? 'Click a center to place another circle of the same diameter.'
        : 'Click a center, then a radius, for the first circle.';
      case 'boss': return started
        ? 'Click a center to place another boss of the same size.'
        : ed.draftBossInnerRadius() !== null
          ? 'Click the second radius.'
          : 'Click a center, then the two radii, for the first boss.';
      default: return 'Click a center, then a point on the circle.';
    }
  }

  /** Convert Entities options (REQ 921) — persisted like the Trim options. */
  readonly convertToConstruction = signal<boolean>(localStorage.getItem('cadConvertConstruction') === '1');
  readonly convertChain = signal<boolean>(localStorage.getItem('cadConvertChain') === '1');
  setConvertOption(which: 'construction' | 'chain', v: boolean): void {
    const sig = which === 'construction' ? this.convertToConstruction : this.convertChain;
    sig.set(v);
    localStorage.setItem(which === 'construction' ? 'cadConvertConstruction' : 'cadConvertChain', v ? '1' : '0');
  }
  /** REQ 938 — every projected curve in the ACTIVE sketch, derived from the
   * document's on-edge external refs rather than a session log. Deriving it
   * means the list survives leaving and re-entering the sketch, a reload, and
   * a Break Link (which drops the constraint, so the row correctly leaves).
   * Cross-part / skeleton sources are marked in the row detail. */
  projectedRows = computed<SelectionRow[]>(() => {
    const sid = this.activeSketchId();
    const ed = this.sketchEditorRef();
    const sk = sid ? this.doc().sketches[sid] : null;
    if (!sk || !ed) return [];
    return listProjectedCurves(sk.state).map(p => ({
      id: p.entityId,
      label: ed.entityShortLabel(p.entity),
      detail: this._projectedSourceLabel(p),
      icon: ed.entityIcon(p.entity),
      tooltip: p.crossPart ? 'Projected from another component' : 'Projected from this part',
    }));
  });
  /** Short "where did this come from" text for a projected row. */
  private _projectedSourceLabel(p: import('../../../cad/lib/projectedGeometry').ProjectedCurve): string {
    if (p.ref.scope === 'cross-part') {
      const g = p.ref.sourceGeomRef ?? {} as { edgeId?: string; vertexId?: string };
      const raw = g.edgeId ?? g.vertexId ?? '';
      // Skeleton refs read `asketch:<sketchId>/<entityId>`; sibling-part refs
      // are opaque quantized ids, so show the instance instead.
      if (raw.startsWith('asketch')) return 'Assembly skeleton';
      return `Component ${p.ref.sourceInstanceId}`;
    }
    return p.ref.edgeId ?? p.ref.vertexId ?? 'external edge';
  }
  /** Select a projected entity from the rail row (REQ 938). */
  selectProjected(id: string): void {
    this.sketchEditorRef()?.selected.set(new Set([id]));
  }
  /** The lone selected sketch entity, or null when zero/many are selected —
   * drives the Projected Geometry row highlight. */
  singleSelectedSketchEntityId = computed<string | null>(() => {
    const sel = this.sketchEditorSelection();
    return sel.size === 1 ? [...sel][0] : null;
  });
  private _recordConverted(_ids: string[]): void {
    // The list is derived from the document now — nothing to record. Kept as a
    // no-op so the several conversion call sites stay unchanged.
  }
  /** Remove one projected entity — deletes it from the sketch (cascade
   * cleans its on-edge ref + orphaned points), which drops its row. */
  removeConverted(id: string): void {
    const sid = this.activeSketchId();
    const sk = sid ? this.doc().sketches[sid] : null;
    if (!sid || !sk) return;
    this.doc.set(updateSketchState(this.doc(), sid, deletePrimitive(sk.state, id)));
    this.save();
  }
  clearConverted(): void {
    const sid = this.activeSketchId();
    const sk = sid ? this.doc().sketches[sid] : null;
    if (!sid || !sk) return;
    let state = sk.state;
    for (const row of this.projectedRows()) state = deletePrimitive(state, row.id);
    this.doc.set(updateSketchState(this.doc(), sid, state));
    this.save();
  }
  projectedFlex(): string {
    if (this.projectedCollapsed()) return '0 0 auto';
    const b = this.projectedBasisPx();
    return b ? `0 0 ${b}px` : '0 0 auto';
  }
  dimPropsFlex(): string {
    if (this.dimPropsCollapsed()) return '0 0 auto';
    const b = this.dimPropsBasisPx();
    return b ? `0 0 ${b}px` : '0 0 auto';
  }
  sketchPlaneFlex(): string {
    if (this.sketchPlaneCollapsed()) return '0 0 auto';
    const b = this.sketchPlaneBasisPx();
    return b ? `0 0 ${b}px` : '0 0 auto';
  }
  railToolFlex(): string {
    if (this.toolOptsCollapsed()) return '0 0 auto';
    const b = this.toolOptsBasisPx();
    // flex-shrink 0: when the rail is tight, CONSTRAINTS (1 1 auto) gives
    // way first — the tool the user is actively driving keeps its height.
    // The CSS max-height cap keeps the sections below reachable.
    return b ? `0 0 ${b}px` : '0 0 auto';
  }
  /** Drag a sketch-rail section divider (Sketch Plane ↕ or Dimension ↕) —
   * same interaction as the feature-tree ↔ bodies section divider. The
   * divider resizes its PREVIOUS sibling section. */
  startRailResize(e: MouseEvent, which: 'plane' | 'dim' | 'toolOpts' | 'projected'): void {
    e.preventDefault();
    const cfg = which === 'plane'
      ? { sig: this.sketchPlaneBasisPx, key: 'cadSketchPlaneBasis', min: 60 }
      : which === 'toolOpts'
        ? { sig: this.toolOptsBasisPx, key: 'cadToolOptsBasis', min: 72 }
        : which === 'projected'
          ? { sig: this.projectedBasisPx, key: 'cadProjectedBasis', min: 72 }
          : { sig: this.dimPropsBasisPx, key: 'cadDimPropsBasis', min: 72 };
    const handle = e.currentTarget as HTMLElement;
    const section = handle.previousElementSibling as HTMLElement | null;
    const parent = handle.parentElement;
    if (!section || !parent) return;
    const startH = section.getBoundingClientRect().height, startY = e.clientY;
    // Clamp both ways: keep the section's header + a row visible AND leave
    // the sections below at least ~96px so the dividers stay grabbable.
    const parentRect = parent.getBoundingClientRect();
    const sectionTop = section.getBoundingClientRect().top - parentRect.top;
    const maxH = Math.max(cfg.min, parentRect.height - sectionTop - 96 - 6);
    const move = (ev: MouseEvent) => {
      cfg.sig.set(Math.min(maxH, Math.max(cfg.min, startH + (ev.clientY - startY))));
    };
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      const b = cfg.sig();
      if (b) localStorage.setItem(cfg.key, String(b));
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  }

  // ── Undo / redo ───────────────────────────────────────────────────────
  // Each entry is a snapshot of (featureTree, doc) — the two signals that
  // own the editable model state. Captures are debounced so rapid changes
  // (drag previews, solver re-runs) collapse into one undo step.
  private history = signal<{ snapshots: HistorySnapshot[]; index: number }>({ snapshots: [], index: -1 });
  private historyTimer: number | null = null;
  /** True while undo/redo is restoring a snapshot. Tells the capture
   * effect that the next featureTree/doc change is a replay, not a new
   * user edit, so we don't snapshot it. */
  private replayingHistory = false;
  canUndo = computed(() => this.history().index > 0);
  canRedo = computed(() => {
    const h = this.history();
    return h.index < h.snapshots.length - 1;
  });
  /** Default unit for THIS model. Read off featureTree.defaultUnit so it
   * persists with the save blob. Setter writes back to featureTree and
   * triggers a save. Defaults to mm for legacy models without the field. */
  defaultUnit = computed<Unit>(() => (this.featureTree().defaultUnit as Unit) ?? 'mm');
  setDefaultUnit(u: Unit) {
    if (this.readonly()) return;
    const tree = this.featureTree();
    if (tree.defaultUnit === u) return;
    this.featureTree.set({ ...tree, defaultUnit: u });
    this.save();
  }
  // REQ 629 — sketch cursor + snap target. Updated on every viewer
  // sketchPointerMove. Cursor is in active sketch 2D coords (snapped if a
  // snap target was within range). snapTargetPoint is the un-snapped world
  // location of the snap target — used to render the snap-ring indicator.
  sketchCursor = signal<{ x: number; y: number } | null>(null);
  // Zoom-adaptive point pick tolerance (sketch units, constant on-screen) from
  // the viewer's last pointer event. The H/V alignment preview uses it so its
  // influence band matches the on-screen point marker size (REQ 827).
  sketchPointTolerance = signal<number>(8);
  /** Zoom-adaptive curve pick tolerance (sketch units), mirrored from the
   * viewer's pointer events — review B6: inference must share this ruler. */
  sketchCurveTolerance = signal<number>(2);
  snapTargetPoint = signal<{ x: number; y: number; kind: SnapKind } | null>(null);
  // REQ 631 — mirror the sketch-editor's selection set into a computed so the
  // 3D viewer can react to changes (sketch-editor.selected is a signal accessed
  // via viewChild; this layer keeps Angular's reactivity tidy).
  sketchEditorSelection = computed<Set<string>>(() => {
    const editor = this.sketchEditorRef();
    if (!editor) return new Set<string>();
    // Offset tool queue uses its own Map state, separate from the
    // global `selected` signal. Merge it in here so curves the user
    // has clicked while in offset mode visually highlight in the
    // viewer — same orange/glow treatment as a regular selection.
    if (editor.tool() === 'offset' && editor.offsetSelections().size > 0) {
      return new Set<string>([...editor.selected(), ...editor.offsetSelections().keys()]);
    }
    return editor.selected();
  });
  /** Mirror of the sketch editor's `dofState` so the 3D viewer can recolor
   * the active sketch — blue (under-constrained), green (fully constrained),
   * or red (over-constrained / solver failed). Falls back to 'under'. */
  activeSketchDof = computed<'under' | 'fixed' | 'over'>(() => {
    const editor = this.sketchEditorRef();
    return editor?.dofState() ?? 'under';
  });
  /** REQ 860: constraint ids the solver named as conflicting on the last
   * failed solve, mirrored from the sketch editor. */
  sketchConflictConstraintIds = computed<Set<string>>(() =>
    this.sketchEditorRef()?.conflictingConstraints() ?? new Set<string>());
  /** REQ 887: constraint ids the solver reported as redundant on the last
   * SUCCESSFUL solve — over-annotation, flagged amber (not red). */
  sketchRedundantConstraintIds = computed<Set<string>>(() =>
    this.sketchEditorRef()?.redundantConstraints() ?? new Set<string>());
  /** REQ 897: constraint ids whose model-edge reference no longer resolves —
   * olive rows. Gated on a completed regen: before the first regen the edge
   * projections simply haven't loaded yet, and flashing every external
   * relation olive during load would be noise, not signal. */
  sketchDanglingConstraintIds = computed<Set<string>>(() => {
    if (this.latestRegenFeatures().length === 0) return new Set<string>();
    return this.sketchEditorRef()?.danglingConstraints() ?? new Set<string>();
  });
  /** REQ 860: the entity ids those conflicting constraints target — what the
   * viewer paints red instead of the whole sketch. */
  sketchConflictEntityIds = computed<Set<string>>(() => {
    const cids = this.sketchConflictConstraintIds();
    const out = new Set<string>();
    if (!cids.size) return out;
    const sid = this.activeSketchId();
    const sketch = sid ? this.doc().sketches[sid] : null;
    for (const c of sketch?.state.constraints ?? []) {
      if (!cids.has(c.id)) continue;
      for (const t of c.targets) out.add(t.entityId);
    }
    return out;
  });
  /** Per-entity determinacy. Forwarded to the viewer so each sketch entity
   * colors based on its own constraint state (SW-style), not a single
   * global flag for the whole sketch. */
  determinedEntities = computed<Set<string>>(() => {
    const editor = this.sketchEditorRef();
    return editor?.determinedEntities() ?? new Set();
  });
  /** Live Smart Dim preview render derived from the sketch editor's
   * current picks + the cursor position. Passed to the viewer so the
   * dashed dimension lines + value pill follow the cursor before the
   * placement click. */
  smartDimPreview = computed(() => {
    const editor = this.sketchEditorRef();
    const cursor = this.sketchCursor();
    return editor?.smartDimPreview(cursor) ?? null;
  });
  // REQ 625 — last clicked face id + its flatness, captured separately from the
  // feature set so "click face → Sketch action" can pick the right plane.
  private lastPickedFaceId = signal<string | null>(null);
  private lastPickedFaceIsFlat = signal<boolean>(false);
  // REQ 623 — feature-tree context menu re-used for 3D right-click. Anchor
  // moves to the cursor; menu items are the same FeatureTreeAction emitters.
  ctxMenuX = signal(0);
  ctxMenuY = signal(0);
  ctxMenuFeatureId = signal<string | null>(null);
  // REQ 855 — dimension-label context menu (Edit value / driven toggle /
  // Delete), same floating-anchor pattern as the feature menu above.
  dimCtxMenuX = signal(0);
  dimCtxMenuY = signal(0);
  dimCtxConstraintId = signal<string | null>(null);
  dimCtxIsDriven = computed(() => {
    const id = this.dimCtxConstraintId();
    const sid = this.activeSketchId();
    if (!id || !sid) return false;
    return this.doc().sketches[sid]?.state.constraints
      .find(c => c.id === id)?.driven === true;
  });
  // Assembly tree right-click menu (components + mates) — mirrors the feature
  // tree's Edit/Delete context menu instead of inline delete buttons.
  asmCtxMenuX = signal(0);
  asmCtxMenuY = signal(0);
  asmCtxItem = signal<
    | { kind: 'component'; inst: AssemblyInstance }
    | { kind: 'component-body'; bodyId: string }
    | { kind: 'mate'; mate: Mate }
    | { kind: 'pattern'; pattern: AssemblyPattern }
    | { kind: 'displayState'; state: DisplayState }
    | { kind: 'skeleton-sketch'; sketchId: string }
    | { kind: 'skeleton-plane'; featureId: string }
    | { kind: 'folder'; folderId: string }
    | null
  >(null);
  @ViewChild('asmCtxAnchor', { read: MatMenuTrigger }) private asmCtxTrigger?: MatMenuTrigger;
  private openAsmCtxMenu(ev: MouseEvent) {
    ev.preventDefault();
    this.asmCtxMenuX.set(ev.clientX);
    this.asmCtxMenuY.set(ev.clientY);
    queueMicrotask(() => this.asmCtxTrigger?.openMenu());
  }
  onAsmComponentContextMenu(ev: MouseEvent, inst: AssemblyInstance) {
    // Keep a multi-selection the clicked component is part of (folder actions).
    if (!this.asm.selectedIds().has(inst.instanceId)) this.asm.select(inst.instanceId);
    this.asmCtxItem.set({ kind: 'component', inst });
    this.openAsmCtxMenu(ev);
  }
  onAsmMateContextMenu(ev: MouseEvent, mate: Mate) {
    this.asmCtxItem.set({ kind: 'mate', mate });
    this.openAsmCtxMenu(ev);
  }
  onAsmPatternContextMenu(ev: MouseEvent, pattern: AssemblyPattern) {
    this.asmCtxItem.set({ kind: 'pattern', pattern });
    this.openAsmCtxMenu(ev);
  }
  onAsmDisplayStateContextMenu(ev: MouseEvent, state: DisplayState) {
    this.asmCtxItem.set({ kind: 'displayState', state });
    this.openAsmCtxMenu(ev);
  }
  /** Dispatch a generic row event from the shared feature-tree panel (assembly
   * mode). Node keys are `<kind>[:<id>[:<id>]]`. */
  onAsmTreeEvent(e: ExternalTreeEvent) {
    if (e.type === 'reorder' || e.type === 'rollback' || (e.type === 'context' && e.node.kind === 'rollback-bar')) {
      this._onAsmTreeOrderEvent(e);
      return;
    }
    const parts = e.node.key.split(':');
    const kind = parts[0];
    if (e.type === 'context') this.asmCtxKey.set(e.node.key);
    // REQ 1046 — folder rows: click / chevron toggles, right-click = folder menu.
    if (kind === 'folder') {
      if (e.type === 'expand' || e.type === 'select') {
        const next = new Set(this.asmCollapsedFolders());
        if (next.has(parts[1])) next.delete(parts[1]); else next.add(parts[1]);
        this.asmCollapsedFolders.set(next);
      } else if (e.type === 'context' && e.ev) {
        this.asmCtxItem.set({ kind: 'folder', folderId: parts[1] });
        this.openAsmCtxMenu(e.ev);
      }
      return;
    }
    // Skeleton rows fold into the assembly tree — reuse their handler.
    if (kind === 'skelsketch' || kind === 'skelplane') { this.onSkeletonTreeEvent(e); return; }
    // Component body eye: key = component-body:<instanceId>:<scopedBodyId>
    // (the scoped id itself contains '::', so slice instead of split).
    if (kind === 'component-body') {
      const rest = e.node.key.slice('component-body:'.length);
      const bodyId = rest.slice(rest.indexOf(':') + 1);
      if (e.type === 'visibility') this.asm.toggleComponentBody(bodyId);
      else if (e.type === 'context' && e.ev) {
        this.asmCtxItem.set({ kind: 'component-body', bodyId });
        this.openAsmCtxMenu(e.ev);
      }
      return;
    }
    switch (e.type) {
      case 'expand':
        if (kind === 'origin') this.asm.toggleOriginExpand();
        else if (kind === 'component') this.asm.toggleComponentExpand(parts[1]);
        else if (kind === 'component-origin') this.asm.toggleComponentOriginExpand(parts[1]);
        break;
      case 'select':
        if (this._datumIdOfRow(e.node.key) && this._asmPatternDatumPick(this._datumIdOfRow(e.node.key)!)) break;
        // REQ 1001 — datum rows feed the mate picker.
        if (this.asm.facePickActive() && datumRowMateRef(e.node.key)) { this.asm.onFacePicked(datumRowMateRef(e.node.key)!); break; }
        // Picking a skeleton sketch plane: assembly origin planes host it.
        if (this.mode() === 'pick-plane' && e.node.key.startsWith('origin-datum:')
            && this._pickSketchPlaneFromTree(e.node.key.slice('origin-datum:'.length))) break;
        // REQ 1006 — datum rows feed the reference point's planes / axes and
        // the datum plane sidebar's plane refs.
        if (this.datumPointSidebar() && this._datumIdOfRow(e.node.key)) { this.addDatumPointDatumPick(this._datumIdOfRow(e.node.key)!); break; }
        if (this.datumPlaneSidebar() && this._datumIdOfRow(e.node.key)) { this.addDatumPlaneDatumPick(this._datumIdOfRow(e.node.key)!); break; }
        // REQ 1003 — origin datum rows feed the new-child-part origin pick.
        if (this.mode() === 'pick-child-origin' && datumRowMateRef(e.node.key)) { this.pickChildOriginRef(datumRowMateRef(e.node.key)!); break; }
        if (kind === 'component') this.asm.selectInstance(parts[1], !!e.ev?.shiftKey, !!(e.ev?.ctrlKey || e.ev?.metaKey));
        else if (kind === 'displaystate') { const s = this.asm.displayStates().find(x => x.id === parts[1]); if (s) this.asm.applyDisplayState(s); }
        break;
      case 'visibility':
        if (kind === 'origin') this.asm.toggleOriginVisibility();
        else if (kind === 'component-origin') this.asm.toggleComponentOriginVisibility(parts[1]);
        else if (kind === 'origin-datum') this.asm.toggleOriginDatum(parts[1]);
        else if (kind === 'component') { const inst = this.asm.instances().find(i => i.instanceId === parts[1]); if (inst) this.asm.toggleVisible(inst); }
        else if (kind === 'component-datum') this.asm.toggleComponentDatum(parts[1], parts[2]);
        break;
      case 'context':
        if (e.ev) this.openAsmCtxForNode(kind, parts, e.ev);
        break;
    }
  }
  /** Move the assembly rollback bar to before the row created at `at`
   * (null = roll forward to the end). */
  asmRollbackTo(at: number | null): void {
    if (this.readonly()) { this.errors.showError('Check out the assembly to change the tree.'); return; }
    this.featureTree.set({ ...this.featureTree(), rollbackAt: at });
    this.save();
  }
  /** Creation time of the right-clicked assembly tree row (rollback target). */
  asmCtxCreatedAt(item: { kind: string; inst?: AssemblyInstance; sketchId?: string; featureId?: string }): number | null {
    if (item.kind === 'component') return item.inst?.createdAt ?? 0;
    if (item.kind === 'skeleton-sketch') return this.doc().sketches[item.sketchId!]?.createdAt ?? null;
    if (item.kind === 'skeleton-plane') return this.featureTree().features.find(f => f.id === item.featureId)?.createdAt ?? null;
    return null;
  }

  /** Assembly tree drag-reorder and rollback bar. Rows are ordered by
   * createdAt, so a reorder restamps the dragged row and the bar is a
   * createdAt cutoff stored on the assembly's feature tree. */
  private _onAsmTreeOrderEvent(e: ExternalTreeEvent): void {
    if (this.readonly()) { this.errors.showError('Check out the assembly to change the tree.'); return; }
    if (e.type !== 'reorder') {
      // Dropping the bar at the end, or right-clicking it, rolls forward.
      this.asmRollbackTo(e.type === 'rollback' ? e.createdAt ?? null : null);
      return;
    }
    const createdAt = e.createdAt;
    if (typeof createdAt !== 'number') return;
    const rows = this.asmTreeBase();
    const refs = assemblyTreeRefs({
      instanceIds: this.asm.instances().map(i => i.instanceId),
      skeletonFeatures: this.featureTree().features.filter(f => f.type === 'datumPlane' || f.type === 'datumPoint'),
      skeletonSketches: Object.values(this.doc().sketches),
      instanceRefs: this.asm.regen()?.instanceRefs,
    });
    const createdAtOf = new Map(rows.filter(r => r.depth === 0 && r.createdAt !== undefined).map(r => [r.key, r.createdAt!]));
    const blocker = reorderBlocker(e.node.key, createdAt, refs, createdAtOf, k => rows.find(r => r.key === k)?.label ?? k);
    if (blocker) { this.errors.showError(blocker); return; }
    const [kind, ...rest] = e.node.key.split(':');
    const id = rest.join(':');
    if (kind === 'component') { this.asm.reorderInstance(id, createdAt); return; }
    if (kind === 'skelsketch') {
      const doc = this.doc();
      const sk = doc.sketches[id];
      if (!sk) return;
      this.doc.set({ ...doc, sketches: { ...doc.sketches, [id]: { ...sk, createdAt } } });
    } else if (kind === 'skelplane') {
      const ft = this.featureTree();
      this.featureTree.set({ ...ft, features: ft.features.map(f => f.id === id ? { ...f, createdAt } as Feature : f) });
    } else {
      return;
    }
    this.save();
  }

  // ── Skeleton tree (REQ 911/912/919) ───────────────────────────────────
  /** Assembly skeleton rows: datum plane features from the assembly
   * featureTree + master sketches from its sketchDoc. */
  skeletonNodes = computed<TreeNode[]>(() => {
    if (!this.assemblyMode()) return [];
    const out: TreeNode[] = [];
    for (const f of this.featureTree().features) {
      if (f.type !== 'datumPlane' && f.type !== 'datumPoint') continue;
      const point = f.type === 'datumPoint';
      out.push({
        key: `skelplane:${f.id}`, kind: 'datum', label: f.name || (point ? 'Point' : 'Datum plane'),
        iconName: point ? 'place' : 'rectangle', iconClass: point ? 'datum-point' : 'datum-plane-xy', depth: 0,
        expandable: false, expanded: false, selectable: true,
        visibilityToggleable: true, visible: (f as DatumPlaneFeature).visible !== false,
        datumId: f.id, createdAt: (f as { createdAt?: number }).createdAt,
      });
    }
    const doc = this.doc();
    for (const id of Object.keys(doc.sketches)) {
      const sk = doc.sketches[id];
      out.push({
        key: `skelsketch:${id}`, kind: 'sketch', label: sk.name || id,
        iconName: 'draw', iconClass: 'sketch', depth: 0,
        expandable: false, expanded: false, selectable: true,
        selected: this.activeSketchId() === id,
        visibilityToggleable: true, visible: sk.visible !== false,
        sketchId: id, createdAt: sk.createdAt,
      });
    }
    return out;
  });

  /** REQ 919 — skeleton sketches + planes fold INTO the assembly tree as
   * top-level rows right after the Origin block (like a part's own tree). */
  /** REQ 1046 — the assembly tree with its folders applied. */
  asmTreeNodes = computed<TreeNode[]>(() => {
    const rows = this.asmTreeBase();
    const folders = this.featureTree().treeFolders ?? [];
    if (this.sidebarMode() === 'mini' || folders.length === 0) return rows;
    return applyFolders(rows, folders, this.asmCollapsedFolders(), folderNode);
  });
  asmCollapsedFolders = signal<Set<string>>(new Set());
  /** Key of the right-clicked assembly tree row (folder actions). */
  asmCtxKey = signal<string | null>(null);

  /** REQ 1046 — top-level row keys the assembly menu's folder actions act on:
   * the selected components when the clicked one is among them. */
  asmCtxFolderKeys(): string[] {
    const key = this.asmCtxKey();
    if (!key || key.startsWith('folder:')) return [];
    const sel = this.asm.selectedIds();
    if (key.startsWith('component:') && sel.size > 1 && sel.has(key.slice('component:'.length))) {
      return this.asmTreeBase().filter(r => r.depth === 0 && r.key.startsWith('component:') && sel.has(r.key.slice('component:'.length))).map(r => r.key);
    }
    return [key];
  }
  asmCanFolder(keys: string[]): boolean {
    return canFolder(this.asmTreeBase(), keys);
  }
  asmFoldersAccepting(keys: string[]) {
    const base = this.asmTreeBase();
    const top = new Set(base.filter(r => r.depth === 0).map(r => r.key));
    return (this.featureTree().treeFolders ?? []).filter(f => !keys.every(k => f.memberKeys.includes(k))
      && canFolder(base, [...new Set([...f.memberKeys.filter(k => top.has(k)), ...keys])]));
  }
  asmInFolder(keys: string[]): boolean {
    return (this.featureTree().treeFolders ?? []).some(f => keys.some(k => f.memberKeys.includes(k)));
  }

  private asmTreeBase = computed<TreeNode[]>(() => {
    const base = this.sidebarMode() === 'mini' ? this.asm.treeNodesExpanded() : this.asm.treeNodes();
    // REQ 1007 — components and skeleton rows interleave in creation order.
    const created = Object.fromEntries(this.asm.instances().map(i => [i.instanceId, i.createdAt]));
    const bar: TreeNode = {
      key: '__rollback_bar__', kind: 'rollback-bar', label: 'Rolled back to here',
      iconName: 'arrow_drop_down', iconClass: 'rollback', depth: 0,
      expandable: false, expanded: false, selectable: false,
    };
    return withRollbackBar(creationOrderTree(base, this.skeletonNodes(), created), this.featureTree().rollbackAt ?? null, bar);
  });

  onSkeletonTreeEvent(e: ExternalTreeEvent) {
    const n = e.node;
    if (e.type === 'select') {
      if (n.datumId) {
        // REQ 1006 — skeleton planes/points as references for the active pick.
        if (this._asmPatternDatumPick(n.datumId)) return;
        if (this.datumPointSidebar()) { this.addDatumPointDatumPick(n.datumId); return; }
        if (this.datumPlaneSidebar()) { this.addDatumPlaneDatumPick(n.datumId); return; }
        if (this.mode() === 'pick-plane') { this._pickSketchPlaneFromTree(n.datumId); return; }
        if (this.asm.facePickActive()) { const ref = this._csysMateRef(n.datumId); if (ref) this.asm.onFacePicked(ref); return; }
        if (this.mode() === 'pick-child-origin') { this._childOriginAtPoint(n.datumId); return; }
      }
      if (n.sketchId && !this.readonly()) this.activeSketchId.set(n.sketchId);
      return;
    }
    if (e.type === 'visibility') {
      if (this.readonly()) return;
      if (n.sketchId) {
        const sk = this.doc().sketches[n.sketchId];
        if (!sk) return;
        this.doc.set(setSketchVisibility(this.doc(), n.sketchId, sk.visible === false));
        this.save({ skipRegen: true });
      } else if (n.datumId) {
        const ft = this.featureTree();
        this.featureTree.set({
          ...ft,
          features: ft.features.map(f => f.id === n.datumId
            ? { ...f, visible: (f as DatumPlaneFeature).visible === false } as Feature
            : f),
        });
        this.save({ skipRegen: true });
      }
      return;
    }
    if (e.type === 'context' && e.ev) {
      if (n.sketchId) this.asmCtxItem.set({ kind: 'skeleton-sketch', sketchId: n.sketchId });
      else if (n.datumId) this.asmCtxItem.set({ kind: 'skeleton-plane', featureId: n.datumId });
      else return;
      this.openAsmCtxMenu(e.ev);
    }
  }

  // REQ 920 — create a NEW child part at a picked origin, then open it in
  // context. The pick accepts a component-face point (exact 3D hit) or an
  // assembly datum (its plane origin / the assembly origin).
  onNewChildPartAction() {
    if (this.readonly()) return;
    if (this.mode() === 'pick-child-origin') { this.setMode('idle'); return; }
    this.setMode('pick-child-origin');
  }

  /** REQ 1003 — a datum row from the assembly tree as the new part's origin.
   * Every origin datum (point, axes, planes) passes through its owner's
   * origin: the assembly's [0,0,0] or the component's placement. */
  private pickChildOriginRef(ref: string) {
    const [instanceId, datumId] = ref.split('::');
    const originDatum = datumId === 'origin';
    if (instanceId === ASSEMBLY_REF_ID) { this.openNewChildPartDialog([0, 0, 0], null, null, { originDatum }); return; }
    const inst = this.asm.instances().find((i) => i.instanceId === instanceId);
    if (!inst) return;
    this.openNewChildPartDialog([...inst.placement.translate] as [number, number, number], instanceId, null,
      { originDatum, anchorQuat: inst.placement.quaternion as [number, number, number, number] });
  }

  private openNewChildPartDialog(
    origin: [number, number, number],
    anchorInstanceId: string | null = null,
    orientNormal: [number, number, number] | null = null,
    opts: { originDatum?: boolean; anchorQuat?: [number, number, number, number]; anchorFaceId?: string } = {},
  ) {
    const a = this.asm.assembly();
    if (!a) return;
    this.setMode('idle');
    this.dialog.open(CadNewPartDialogComponent, {
      data: {
        mode: 'part',
        insertInto: { assemblyId: a.id, assemblyPartId: a.partID, origin, anchorInstanceId, orientNormal, ...opts },
      } satisfies CadNewPartDialogData,
      width: '420px',
    });
  }

  // REQ 918 — variable push. The backend writes literal resolved values into
  // each child's equations doc and reports per child; a compact toast
  // summarizes the outcome.
  pushVariablesBusy = signal(false);
  onPushVariables() {
    const a = this.asm.assembly();
    if (!a || this.readonly()) return;
    const globals = Object.keys(this.equations().entries || {}).filter(k => !k.includes('.'));
    if (globals.length === 0) {
      this.errors.showError('No assembly variables to push — define globals in Variables first');
      return;
    }
    if (!window.confirm(`Push ${globals.join(', ')} into all child part equations? Existing child values with the same names are overwritten.`)) return;
    this.pushVariablesBusy.set(true);
    this.assemblyApi.pushVariables(a.id).subscribe({
      next: r => {
        this.pushVariablesBusy.set(false);
        const updated = r.results.filter(x => x.status === 'updated').length;
        const unchanged = r.results.filter(x => x.status === 'unchanged').length;
        const skipped = r.results.filter(x => x.status.startsWith('skipped') || x.status === 'no-model');
        const parts: string[] = [`Pushed ${r.names.join(', ')} — ${updated} updated`];
        if (unchanged) parts.push(`${unchanged} already current`);
        for (const s of skipped) {
          const why = s.status === 'skipped-main' ? 'on main (read-only)'
            : s.status === 'skipped-locked' ? `locked by ${s.lockedBy || 'another user'}`
            : s.status === 'skipped-released' ? 'release-locked'
            : s.status === 'skipped-subassembly' ? 'sub-assembly (not supported)'
            : 'no CAD model';
          parts.push(`part ${s.partID} skipped: ${why}`);
        }
        if (r.unresolved.length) parts.push(`unresolved: ${r.unresolved.join(', ')}`);
        this.errors.showInfo(parts.join(' · '), 10000);
      },
      error: err => {
        this.pushVariablesBusy.set(false);
        this.errors.showError(err?.error?.error || 'Variable push failed');
      },
    });
  }

  renameSkeletonSketch(sketchId: string) {
    const sk = this.doc().sketches[sketchId];
    if (!sk) return;
    const name = window.prompt('Sketch name:', sk.name || sketchId);
    if (name === null || !name.trim()) return;
    this.doc.set(setSketchName(this.doc(), sketchId, name.trim()));
    this.save({ skipRegen: true });
  }

  deleteSkeletonSketch(sketchId: string) {
    if (!window.confirm('Delete this skeleton sketch? Child parts referencing it will show broken references.')) return;
    if (this.activeSketchId() === sketchId) this.activeSketchId.set(null);
    this.doc.set(deleteSketch(this.doc(), sketchId));
    this.save();
  }

  /** Reopen a skeleton plane / point in its sidebar for editing. */
  editSkeletonFeature(featureId: string) {
    const f = this.featureTree().features.find(x => x.id === featureId);
    if (f?.type === 'datumPlane') { this.cancelDatumPointSidebar(); this._editDatumPlane(f); }
    else if (f?.type === 'datumPoint') { this.cancelDatumPlaneSidebar(); this._editDatumPoint(f); }
  }

  deleteSkeletonPlane(featureId: string) {
    const ft = this.featureTree();
    // Refuse while a skeleton sketch is hosted on it.
    const hosted = Object.values(this.doc().sketches).some(s => s.hostId === `datum:${featureId}`);
    if (hosted) { this.errors.showError('A skeleton sketch is hosted on this plane — delete or re-host the sketch first'); return; }
    this.featureTree.set({ ...ft, features: ft.features.filter(f => f.id !== featureId) });
    this.save();
  }

  // ── Assembly context section in the PART tree (REQ 920 follow-up) ─────
  /** Names for context assemblies, fetched lazily (id → part name). */
  private _ctxAsmNames = signal<Record<number, string>>({});
  /** Assemblies this part has a context relationship with: the live
   * in-context session plus every definingAssemblyId found on the doc's
   * cross-part refs. */
  contextAssemblyIds = computed<number[]>(() => {
    if (this.assemblyMode()) return [];
    const ids = new Set<number>([...this._referencedContextIds(), ...this._retainedContextIds()]);
    const live = this.inContextAssemblyId();
    if (live) ids.add(live);
    // Deleting the last ref mid-sketch keeps the row until exit (prompted then).
    for (const id of this._sketchEntryContextIds() ?? []) ids.add(id);
    return [...ids];
  });
  private _referencedContextIds(): Set<number> {
    const ids = new Set<number>();
    for (const sk of Object.values(this.doc().sketches)) {
      for (const c of sk.state.constraints) {
        const er = c.externalRef;
        if (er && er.scope === 'cross-part' && er.definingAssemblyId) ids.add(er.definingAssemblyId);
      }
    }
    return ids;
  }
  private _retainedContextIds(): number[] {
    const origin = this.featureTree().features.find(f => f.type === 'origin') as { contextAssemblies?: number[] } | undefined;
    return origin?.contextAssemblies ?? [];
  }
  private _setRetainedContextIds(ids: number[]): void {
    const tree = this.featureTree();
    this.featureTree.set({ ...tree, features: tree.features.map(f => f.type !== 'origin' ? f : { ...f, contextAssemblies: ids }) });
  }
  /** Contexts referenced when the active sketch was entered (null outside a sketch). */
  private _sketchEntryContextIds = signal<number[] | null>(null);
  private _contextExitWatch = effect(() => {
    const sid = this.activeSketchId();
    untracked(() => {
      const entry = this._sketchEntryContextIds();
      if (sid && !entry) this._sketchEntryContextIds.set([...this._referencedContextIds()]);
      else if (!sid && entry) {
        this._sketchEntryContextIds.set(null);
        queueMicrotask(() => this._promptOrphanedContexts(entry));
      }
    });
  });
  /** On sketch exit: a context whose last reference was deleted asks Keep / Remove. */
  private _promptOrphanedContexts(entry: number[]): void {
    const referenced = this._referencedContextIds();
    const retained = this._retainedContextIds();
    const orphans = entry.filter(id => !referenced.has(id) && !retained.includes(id));
    if (!orphans.length) return;
    // "Don't ask again" remembers the choice per part for this browser session.
    const storeKey = `cadCtxOrphanChoice:${this.model()?.partID}`;
    let remembered: string | null = null;
    try { remembered = sessionStorage.getItem(storeKey); } catch { /* storage blocked */ }
    if (remembered) { this._applyOrphanChoice(orphans, retained, remembered === 'keep'); return; }
    const names = this._ctxAsmNames();
    this.dialog.open(CadContextOrphanDialogComponent, {
      data: { names: orphans.map(id => names[id] || `Assembly ${id}`) },
      width: '400px',
    }).afterClosed().subscribe((r: CadContextOrphanResult | undefined) => {
      // Dismissed (Esc / backdrop) keeps — the non-destructive choice.
      const keep = r?.keep ?? true;
      if (r?.dontAskAgain) { try { sessionStorage.setItem(storeKey, keep ? 'keep' : 'remove'); } catch { /* storage blocked */ } }
      this._applyOrphanChoice(orphans, this._retainedContextIds(), keep);
    });
  }
  private _applyOrphanChoice(orphans: number[], retained: number[], keep: boolean): void {
    if (!keep) {
      if (orphans.includes(this.contextViewAssemblyId() ?? -1)) {
        this.contextViewAssemblyId.set(null);
        this.referenceOverlay.set(null);
      }
      return;
    }
    this._setRetainedContextIds([...retained, ...orphans]);
    if (!this.readonly()) this.save({ skipRegen: true });
  }
  /** Remove a kept context that no sketch references (tree row menu). */
  canRemoveContext(aid: number): boolean {
    return this._retainedContextIds().includes(aid) && !this._referencedContextIds().has(aid);
  }
  removeContext(aid: number): void {
    if (this.inContextAssemblyId() === aid) this.leaveContext();
    if (this.contextViewAssemblyId() === aid) { this.contextViewAssemblyId.set(null); this.referenceOverlay.set(null); }
    this._setRetainedContextIds(this._retainedContextIds().filter(id => id !== aid));
    if (!this.readonly()) this.save({ skipRegen: true });
  }
  contextNodes = computed<TreeNode[]>(() => {
    const live = this.inContextAssemblyId();
    const names = this._ctxAsmNames();
    return this.contextAssemblyIds().map(id => ({
      key: `ctxasm:${id}`, kind: 'feature' as const,
      label: `Context - ${names[id] || `Assembly ${id}`}${live === id ? ' (active)' : ''}`,
      iconName: live === id ? 'hub' : 'link',
      iconClass: 'part', depth: 0,
      expandable: false, expanded: false, selectable: false, selected: live === id,
      // REQ 997 — the live context hides/shows its ghosts; any other context
      // row loads that assembly's ghosts for viewing only.
      visibilityToggleable: true,
      visible: live === id ? this.contextVisible() : this.contextViewAssemblyId() === id,
    }));
  });
  /** REQ 997 — show/hide the in-context assembly ghosts (session only). */
  contextVisible = signal(true);
  /** REQ 997 — a non-live context assembly whose ghosts are shown read-only. */
  contextViewAssemblyId = signal<number | null>(null);
  toggleContextVisible(key?: string): void {
    const aid = key ? Number(key.split(':')[1]) : this.inContextAssemblyId();
    if (!aid) return;
    if (aid === this.inContextAssemblyId()) { this.contextVisible.set(!this.contextVisible()); return; }
    if (this.contextViewAssemblyId() === aid) {
      this.contextViewAssemblyId.set(null);
      this.referenceOverlay.set(null);
      return;
    }
    this.contextViewAssemblyId.set(aid);
    this.contextVisible.set(true);
    const partID = this.model()?.partID;
    this.asm.regenerateById(aid).subscribe({
      next: (r) => {
        if (this.contextViewAssemblyId() !== aid) return;
        // Frame the ghosts around this part's first instance in the assembly.
        const host = r.instances.find(i => i.partID === partID);
        if (!host) { this.contextViewAssemblyId.set(null); this.errors.showError('This part is no longer in that assembly.'); return; }
        this.referenceOverlay.set(buildInContextOverlay(r, host.instanceId));
      },
      error: () => { if (this.contextViewAssemblyId() === aid) this.contextViewAssemblyId.set(null); },
    });
  }
  private _ctxNamesFetched = new Set<number>();
  private _ctxNameEffect = effect(() => {
    for (const id of this.contextAssemblyIds()) {
      if (this._ctxNamesFetched.has(id)) continue;
      this._ctxNamesFetched.add(id);
      this.assemblyApi.getById(id).subscribe({
        next: a => this._ctxAsmNames.set({ ...this._ctxAsmNames(), [id]: a.part?.name || a.name || `Assembly ${id}` }),
        error: () => { /* keep the id label */ },
      });
    }
  });
  /** Right-click on a context row → menu with Edit-in-context / Leave /
   * Open assembly. */
  ctxRowMenuX = signal(0);
  ctxRowMenuY = signal(0);
  ctxRowAssemblyId = signal<number | null>(null);
  @ViewChild('ctxRowAnchor', { read: MatMenuTrigger }) private ctxRowTrigger?: MatMenuTrigger;
  onContextRowMenu(e: { key: string; x: number; y: number }) {
    const aid = Number(e.key.split(':')[1]);
    if (!aid) return;
    this.ctxRowAssemblyId.set(aid);
    this.ctxRowMenuX.set(e.x);
    this.ctxRowMenuY.set(e.y);
    queueMicrotask(() => this.ctxRowTrigger?.openMenu());
  }
  /** Enter in-context editing of `aid` (resolves this part's instance). */
  enterContext(aid: number) {
    this.assemblyApi.getById(aid).subscribe({
      next: a => {
        const inst = (a.assemblyDoc?.instances ?? []).find(i => i.partID === this.partID());
        if (!inst) { this.errors.showError('This part is no longer a component of that assembly'); return; }
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { inContext: aid, hostInstance: inst.instanceId, asmPart: a.partID },
          queryParamsHandling: 'merge',
        });
      },
      error: () => this.errors.showError('Context assembly could not be loaded'),
    });
  }
  /** Open the context assembly's own editor. */
  openContextAssembly(aid: number) {
    this.assemblyApi.getById(aid).subscribe({
      next: a => this.router.navigate(['/parts', a.partID, 'assembly', 'editor']),
      error: () => this.errors.showError('Context assembly could not be loaded'),
    });
  }

  /** CAD-790 — open a component in the part editor with the rest of the
   * assembly ghosted around it (in-context editing). */
  editInContext(inst: AssemblyInstance) {
    const asm = this.asm.assembly();
    if (!asm) return;
    this.cadApi.getActiveByPart(inst.partID).subscribe({
      next: (m) => this.router.navigate(['/parts', inst.partID, 'cad', 'editor'], {
        queryParams: { revisionID: m.id, inContext: asm.id, hostInstance: inst.instanceId, asmPart: asm.partID },
      }),
      error: () => this.errors.showError('Component has no editable CAD model'),
    });
  }
  exitInContext() {
    const p = this.inContextAssemblyPart();
    if (p) this.router.navigate(['/parts', p, 'assembly', 'editor']);
  }
  /** Leave the in-context session WITHOUT navigating away: drop the ghost
   * overlay and keep editing this part standalone. Re-enter any time via
   * the Context row in the feature tree. */
  leaveContext() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { inContext: null, hostInstance: null, asmPart: null },
      queryParamsHandling: 'merge',
    });
  }
  /** REQ 1002 — open a component in the editor's tab strip, or switch to its
   * tab when already open. The destination editor registers the tab. */
  openPartInTab(inst: AssemblyInstance) {
    const open = this.cadTabs.tabs().find((t) => t.partID === inst.partID);
    if (open) { this.cadTabs.switchTo(open); return; }
    this.cadApi.getActiveByPart(inst.partID).subscribe({
      next: (m) => this.cadTabs.switchTo({ partID: inst.partID, assembly: !!m.isAssembly, revisionID: m.id, name: '' }),
      error: () => this.errors.showError('Component has no editable CAD model'),
    });
  }
  /** Open a component's own part-CAD editor in a NEW browser tab (standalone,
   * not in-context). Resolves the part's active CAD model id for the
   * revisionID query param, mirroring the in-context navigation. */
  openPartInNewTab(inst: AssemblyInstance) {
    this.cadApi.getActiveByPart(inst.partID).subscribe({
      next: (m) => {
        // The app uses hash routing (withHashLocation), so serializeUrl gives
        // the route path WITHOUT the leading '#'. Build a full hash URL against
        // the current document base so the new tab resolves the route instead
        // of booting at '/' and redirecting to the task list.
        const path = this.router.serializeUrl(this.router.createUrlTree(
          ['/parts', inst.partID, 'cad', 'editor'], { queryParams: { revisionID: m.id } },
        ));
        const base = window.location.href.split('#')[0];
        window.open(`${base}#${path}`, '_blank');
      },
      error: () => this.errors.showError('Component has no editable CAD model'),
    });
  }
  private loadInContextOverlay() {
    const aid = this.inContextAssemblyId();
    const host = this.inContextHostInstance();
    this.contextViewAssemblyId.set(null);
    if (!aid || !host) { this.referenceOverlay.set(null); return; }
    this.asm.regenerateById(aid).subscribe({
      next: (r) => this.referenceOverlay.set(buildInContextOverlay(r, host)),
      error: () => this.referenceOverlay.set(null),
    });
  }
  private openAsmCtxForNode(kind: string, parts: string[], ev: MouseEvent) {
    if (kind === 'component') { const inst = this.asm.instances().find(i => i.instanceId === parts[1]); if (inst) this.onAsmComponentContextMenu(ev, inst); }
    else if (kind === 'mate') { const m = this.asm.mates().find(x => x.mateId === parts[1]); if (m) this.onAsmMateContextMenu(ev, m); }
    else if (kind === 'pattern') { const p = this.asm.patterns().find(x => x.patternId === parts[1]); if (p) this.onAsmPatternContextMenu(ev, p); }
    else if (kind === 'displaystate') { const s = this.asm.displayStates().find(x => x.id === parts[1]); if (s) this.onAsmDisplayStateContextMenu(ev, s); }
  }
  private prevActiveSketchId: SketchId | null = null;
  // Tracks the previous over-constrained state so we only toast on the
  // ok→over edge, not every time the dof signal re-emits.
  private lastSketchWasOver = false;
  private sketchEditorRef = viewChild<CadSketchEditorComponent>('sketchEditor');
  private viewerRef = viewChild<CadViewerComponent>('viewer');
  protected partTree = viewChild<CadFeatureTreePanelComponent>('partTree');
  @ViewChild('ctxAnchor', { read: MatMenuTrigger }) private ctxMenuTrigger?: MatMenuTrigger;
  @ViewChild('dimCtxAnchor', { read: MatMenuTrigger }) private dimCtxMenuTrigger?: MatMenuTrigger;

  // ── VCS working-copy state (Phase 1) ──────────────────────────────────────
  commits = signal<CadCommit[]>([]);
  branches = signal<CadBranch[]>([]);      // Phase 2 variant branches
  showBranches = signal(false);
  showCompare = signal(false);             // Phase 3 commit compare
  diffA = signal<string | null>(null);
  diffB = signal<string | null>(null);
  diffResult = signal<CadCommitDiff | null>(null);
  workflow = signal<CadWorkflow | null>(null);  // Phase 4 review workflow
  // REQ 743 — when set, the editor is showing a historical commit read-only
  // (opened from version history via ?commit=<hash>). No checkout/lock/save.
  viewingCommit = signal<{ hash: string; message: string | null } | null>(null);
  // Real CAD-kernel availability (from a periodic `ping` health probe — NOT the
  // WebSocket progress stream). When false, the editor renders nothing and shows
  // an offline notice, since the kernel is what produces geometry.
  kernelOnline = signal(true);
  private kernelPollTimer: number | null = null;
  private lockHeartbeatTimer: number | null = null;
  private visibilityListener: (() => void) | null = null;
  private staleCheckTimer: number | null = null;
  isDirty = computed(() => !!this.model()?.dirty);
  // REQ 877 — stale uncommitted-work warning. `nowTick` advances each minute so
  // the banner appears while a dirty editor sits idle, not just on reload.
  // Dismissal is keyed to the save timestamp: a NEWER save that later goes
  // stale re-triggers the banner without a reload.
  private nowTick = signal(Date.now());
  private staleDismissedFor = signal<string | null>(null);
  staleDirtyAge = computed(() => {
    const m = this.model();
    if (!m || !this.isLockedByMe() || this.viewingCommit()) return null;
    return staleDirtyAgeMs(m, this.nowTick());
  });
  showStaleDirtyBanner = computed(() =>
    this.staleDirtyAge() !== null && this.staleDismissedFor() !== (this.model()?.lastContentSavedAt ?? null));
  staleAgeLabel = computed(() => { const a = this.staleDirtyAge(); return a === null ? '' : formatStaleAge(a); });
  dismissStaleDirty() { this.staleDismissedFor.set(this.model()?.lastContentSavedAt ?? null); }
  // REQ 875 — set when this session's checkout was lost (expired + taken over,
  // or force-unlocked). Forces read-only with a persistent explanatory banner;
  // cleared by a successful re-checkout.
  checkoutLost = signal<string | null>(null);
  // REQ 988 — "To get started" card closed for this editor session.
  quickStartDismissed = signal(false);
  lockHolderId = computed(() => this.model()?.lockedByUserID ?? null);
  isLockedByMe = computed(() => {
    const id = this.lockHolderId();
    return id != null && id === this.auth.currentUser()?.id;
  });
  lockedByOther = computed(() => {
    const id = this.lockHolderId();
    return id != null && id !== this.auth.currentUser()?.id;
  });

  // Nothing can be edited unless the model is checked out by THIS user.
  readonly = computed(() => {
    const m = this.model();
    if (!m) return true;
    if (this.checkoutLost()) return true;  // lock expired/taken — REQ 875
    if (this.viewingCommit()) return true;  // historical commit view is always read-only
    if (this.onMainBranch()) return true;  // main is protected — edit on a draft branch
    if (!this.canWrite()) return true;
    if (!this.isLockedByMe()) return true;
    return false;
  });

  // `main` is the protected released history — it is never edited directly;
  // changes happen on a draft branch and reach main via submit → approve.
  onMainBranch = computed(() => (this.model()?.branchName || 'main') === 'main');

  /** Short read-only banner (icon + label); `readonlyHint` is its tooltip. */
  readonlyBanner = computed<{ icon: string; label: string; tone: 'neutral' | 'info' | 'warn' | 'error' }>(() => {
    const lost = this.checkoutLost();
    if (lost) return /another window|tab/.test(lost)
      ? { icon: 'sync_problem', label: 'Not saved — reload', tone: 'error' }
      : { icon: 'lock_clock', label: 'Checkout lost', tone: 'error' };
    const vc = this.viewingCommit();
    if (vc) return { icon: 'history', label: `Viewing ${vc.hash.slice(0, 8)}`, tone: 'info' };
    if (this.onMainBranch()) return { icon: 'lock', label: 'main · read-only', tone: 'neutral' };
    if (!this.model() || !this.canWrite()) return { icon: 'visibility', label: 'View only', tone: 'neutral' };
    if (this.lockedByOther()) return { icon: 'lock_person', label: 'Checked out by other', tone: 'error' };
    if (!this.isLockedByMe()) return { icon: 'edit_off', label: 'Check out to edit', tone: 'warn' };
    return { icon: 'visibility', label: 'View only', tone: 'neutral' };
  });

  // Helpful banner text explaining why the editor is read-only.
  readonlyHint = computed(() => {
    const lost = this.checkoutLost();
    if (lost) return lost;
    const m = this.model();
    const vc = this.viewingCommit();
    if (vc) return `Viewing version ${vc.hash.slice(0, 8)}${vc.message ? ' — ' + vc.message : ''} (read-only)`;
    if (this.onMainBranch()) return 'main is protected — create or switch to a draft branch to edit';
    if (!m || !this.canWrite()) return 'View only';
    if (this.lockedByOther()) return 'Checked out by another user';
    if (!this.isLockedByMe()) return 'Check out (File tab) to take the edit lock';
    return 'View only';
  });

  selectedIsPlanar = computed(() => {
    const s = this.selected();
    return s !== null && s.startsWith('datum:') && (s.endsWith('_plane'));
  });

  sketchCount = computed(() => Object.keys(this.doc().sketches).length);

  /** True when the current feature tree has at least one additive feature
   * (extrude or revolve) whose result is a body Cut Extrude can subtract
   * from. Drives the Cut button's disabled state on the Features ribbon. */
  hasAdditiveBody = computed<boolean>(() =>
    this.featureTree().features.some(f =>
      f.type === 'extrude' || f.type === 'revolve' || f.type === 'sweep',
    ),
  );

  // REQ 989 — why ribbon actions are unavailable (null = available). Bound to
  // both [disabled] and the tooltip, so the two can't disagree.
  readonly DISABLED_REASON = DISABLED_REASON;
  readonly FRAME_AXES = FRAME_AXES;
  editBlock = computed(() => disabledReason(
    [this.readonly(), this.readonlyHint()],
    [this.activeSketchId() !== null, DISABLED_REASON.inSketch],
  ));
  bodyBlock = computed(() => this.editBlock() ?? disabledReason([!this.hasAdditiveBody(), DISABLED_REASON.noBody]));
  extrudeBlock = computed(() => this.editBlock()
    ?? disabledReason([this.extrudeMode() === 'cut' && !this.hasAdditiveBody(), DISABLED_REASON.noBody]));
  revolveBlock = computed(() => this.editBlock()
    ?? disabledReason([this.revolveMode() === 'cut' && !this.hasAdditiveBody(), DISABLED_REASON.noBody]));
  sweepBlock = computed(() => this.editBlock() ?? disabledReason(
    [this.doc().nextSketchSeq < 3, DISABLED_REASON.twoSketches],
    [this.sweepMode() === 'cut' && !this.hasAdditiveBody(), DISABLED_REASON.noBody],
  ));
  loftBlock = computed(() => this.editBlock() ?? disabledReason([this.doc().nextSketchSeq < 3, DISABLED_REASON.twoSketches]));
  combineBlock = computed(() => this.editBlock() ?? disabledReason([this.bodies().length < 2, DISABLED_REASON.twoBodies]));
  checkoutBlock = computed(() => {
    if (!this.model()?.lockedByUserID) return null;
    return this.isLockedByMe() ? DISABLED_REASON.lockedByMe : DISABLED_REASON.lockedByOther;
  });
  lockedByMeBlock = computed(() => disabledReason([!this.isLockedByMe(), DISABLED_REASON.notCheckedOutByMe]));
  // Skeleton/Add-part actions in assembly mode — read-only only.
  asmEditBlock = computed(() => disabledReason(
    [!this.asm.assembly(), DISABLED_REASON.loading],
    [this.readonly(), this.readonlyHint()],
  ));

  promptIcon = computed(() => {
    const m = this.mode();
    if (m === 'pick-plane') return 'draw';
    if (m === 'pick-child-origin') return 'add_location';
    if (m === 'pick-sketch-host') return 'swap_horiz';
    if (m === 'pick-extrude-target') return 'vertical_align_top';
    if (m === 'pick-cut-extrude-target') return 'vertical_align_bottom';
    if (m === 'pick-revolve-target') return '360';
    return '';
  });

  promptText = computed(() => {
    const m = this.mode();
    if (m === 'pick-plane') return 'Click a datum plane or flat face (in the viewer or feature tree) to start a sketch on it.';
    if (m === 'pick-child-origin') return 'Click a skeleton sketch point, a component vertex or face point, or a datum (in the viewer or tree) — that becomes the new part’s origin.';
    if (m === 'pick-sketch-host') return 'Click a datum plane or flat face in the viewer to set the sketch’s new reference.';
    if (m === 'pick-extrude-target') {
      return this.sketchCount() > 0
        ? 'Select a sketch from the feature tree, or click a plane in the viewer to start a new one.'
        : 'No sketches yet — click a plane in the viewer to start one. It will be extruded when you finish.';
    }
    if (m === 'pick-cut-extrude-target') {
      return 'Select a sketch from the feature tree to subtract its profile from the current body.';
    }
    if (m === 'pick-revolve-target') {
      return this.sketchCount() > 0
        ? 'Select a sketch with a sketched axis line. The axis can be a construction line or any other line.'
        : 'Revolve needs an existing sketch with both a closed profile and a line to use as the axis.';
    }
    return '';
  });

  // The harness backend is separate and governed by its own permission resource.
  canWrite() { return this.auth.hasPermission(this.harnessMode() ? 'harness' : 'cad', 'write'); }
  canApprove() { return this.auth.hasPermission(this.harnessMode() ? 'harness' : 'cad', 'approve'); }

  private regenGeneration = 0;
  // The revisionID currently loaded (guards against reloading on fullscreen/branch
  // query-param changes) and a branch the URL asked for but we haven't applied yet.
  private loadedRevId = 0;
  // Identity of what's currently loaded: `${revID}:${commitHash}` (or 'active').
  // Guards the queryParamMap subscription against reloading on unrelated param
  // changes (fullscreen, branch-sync), while still reloading when the target
  // model OR the historical commit being viewed changes.
  private loadedKey = '';
  private pendingUrlBranch: string | null = null;
  // Per-tab token so regen stream events can be correlated to THIS tab's regen.
  // Two windows on the same model share a WS channel keyed by model id; without
  // this, one tab's regen results render in the other tab (crosstalk).
  private readonly clientRegenPrefix = Math.random().toString(36).slice(2, 8);
  private currentRegenId = '';

  constructor() {
    // Register the custom CAD icon set so the ribbon's svgIcons render even
    // before any sketch-editor (which also registers them) has mounted.
    registerCadIcons(inject(MatIconRegistry), inject(DomSanitizer));
    // In assembly mode, mirror the loaded assembly into `model()` so the shared
    // File ribbon tab + its computeds (branch, lock, readonly, release flags)
    // read it the same way they read a CAD model.
    effect(() => {
      if (!this.assemblyMode()) return;
      const a = this.asm.assembly();
      if (!a) return;
      this.model.set(a as unknown as CadModel);
      // REQ 911 — adopt the assembly's SKELETON content (sketches / datum
      // features / equations) into the shared editing signals. Keyed by
      // branch + base commit so VCS ops (checkout, branch switch, undo)
      // re-adopt the server state, while instance/mate verbs — which also
      // replace asm.assembly() — never clobber unsaved local skeleton edits.
      const key = `${a.id}:${a.branchName ?? 'main'}:${a.baseCommitHash ?? ''}`;
      if (this._skeletonSyncKey !== key) {
        this._skeletonSyncKey = key;
        this.doc.set((a.sketchDoc as SketchDocument | undefined) ?? emptyDocument());
        this.featureTree.set((a.featureTree as FeatureTree | undefined) ?? emptyFeatureTree());
        this.equations.set(a.equations ?? { entries: {} });
      }
      if (!this._asmVcsLoaded) {
        this._asmVcsLoaded = true;
        this.loadCommits(); this.loadBranches(); this.loadWorkflow();
      }
    });
    // REQ 1067 — harness mode: mirror the harness row into `model()` for the
    // shared File tab, keep the controller's read-only state in step with the
    // editor's, and hand it the canvas once rendered.
    effect(() => {
      if (!this.harnessMode()) return;
      const h = this.hx.harness();
      if (!h) return;
      this.model.set(h as unknown as CadModel);
      if (!this._harnessVcsLoaded) {
        this._harnessVcsLoaded = true;
        this.loadCommits(); this.loadBranches(); this.loadWorkflow();
      }
      // REQ 1068 — the open harness joins the part/assembly tab strip.
      const rev = h.revision ? h.revision + (h.released ? '' : '*') : '';
      untracked(() => {
        this.cadTabs.open({ partID: h.partID ?? 0, assembly: false, harnessID: h.id, name: h.partNumber || h.name, rev });
        this.syncHarnessUrl(h);
      });
    });
    effect(() => { if (this.harnessMode()) this.hx.readonly.set(this.readonly()); });
    effect(() => { this.hx.harnessCanvas = this.harnessCanvasRef(); });
    // REQ 1002 — register the open part/assembly in the tab strip.
    let tabKey = '';
    effect(() => {
      const p = this.part();
      const m = this.model();
      if (!p || !m || p.id !== this.partID()) return;
      const asm = this.assemblyMode();
      const rev = m.displayRevision ? m.displayRevision + (m.released ? '' : '*') : (p.revision ?? '');
      const key = `${p.id}:${asm}:${m.id}:${p.name}:${rev}`;
      if (key === tabKey) return;
      tabKey = key;
      untracked(() => this.cadTabs.open({ partID: p.id, assembly: asm, ...(asm ? {} : { revisionID: m.id }), name: p.name, rev }));
    });
    // REQ 912 — feed the assembly viewer the skeleton datum plane features
    // computed from the (editor-owned) featureTree signal.
    effect(() => {
      if (!this.assemblyMode()) return;
      // REQ 1004 — the composed regen lets skeleton planes follow component faces/datums.
      // Skeleton planes/points below the rollback bar drop out.
      const ft = this.featureTree();
      const at = ft.rollbackAt ?? null;
      const active = at === null ? ft : { ...ft, features: ft.features.filter(f => (f.createdAt ?? 0) < at) };
      this.asm.skeletonDatums.set(computeSkeletonDatums(active, this.asm.regen()));
    });
    // Datum tree rows are pick targets while choosing a new part's origin or
    // building a reference point / plane.
    effect(() => this.asm.datumTreePickActive.set(this.mode() === 'pick-child-origin' || this.mode() === 'pick-plane'
      || this.datumPointSidebar() !== null || this.datumPlaneSidebar() !== null));
    // History capture — debounced 500ms. Watches the two mutable model
    // signals (featureTree + doc) and records a snapshot once they settle.
    // Skipped when replayingHistory is true (i.e. an undo/redo just set
    // the signals — that change isn't a new edit).
    effect(() => {
      const ft = this.featureTree();
      const dc = this.doc();
      const eq = this.equations();
      if (this.replayingHistory) return;
      if (this.historyTimer !== null) clearTimeout(this.historyTimer);
      this.historyTimer = window.setTimeout(() => {
        this.historyTimer = null;
        this.pushSnapshot({ featureTree: ft, doc: dc, equations: eq });
      }, 500);
    });

    // Auto-rollback during edit: when the user enters edit mode on a
    // feature OR a sketch, drop the rollback bar so downstream features
    // don't appear. Restore the user's previous bar position on exit.
    // `_savedRollbackForEdit` uses `undefined` as the "not in edit"
    // sentinel — `null` is a meaningful saved value (no prior bar).
    //
    // The bar shift is a pure rollback transition — the model state
    // hasn't changed, only WHICH cached features render. So we
    // re-paint from the per-body cache (instant, no kernel round-trip)
    // instead of triggering a full regenerate(). When the user commits
    // an edit, the commit handler calls save() which will trigger the
    // necessary kernel regen for the actual feature change.
    effect(() => {
      const target = this.editRollbackTarget();
      const saved = this._savedRollbackForEdit;
      let changed = false;
      if (target !== null && saved === undefined) {
        this._savedRollbackForEdit = untracked(() => this.rollbackBeforeIndex());
        this._savedRollbackSketchCaForEdit = untracked(() => this._rollbackSketchAnchorCa());
        this._rollbackSketchAnchorCa.set(null); // temp edit rollback is feature-anchored
        this.rollbackBeforeIndex.set(target);
        changed = true;
      } else if (target === null && saved !== undefined) {
        this.rollbackBeforeIndex.set(saved);
        this._rollbackSketchAnchorCa.set(this._savedRollbackSketchCaForEdit ?? null);
        this._savedRollbackForEdit = undefined;
        this._savedRollbackSketchCaForEdit = undefined;
        changed = true;
      } else if (target !== null && saved !== undefined) {
        const cur = untracked(() => this.rollbackBeforeIndex());
        if (cur !== target) {
          this.rollbackBeforeIndex.set(target);
          changed = true;
        }
      }
      if (changed) {
        // Repaint from cache — no kernel call. The bar moved, but
        // the cached per-feature geometry is still valid; we just
        // filter which features get included by the new cutoff.
        queueMicrotask(() => {
          this._rederivePerBodyFromCache();
          // Features the bar now uncovers that need a rebuild.
          if (!this.regenLoading() && !this._cacheCoversRollback(this.rollbackBeforeIndex())) this.regenerate('rollback');
        });
      }
    });

    // Convert Entities live link: re-project every sketch entity tagged
    // with projectedFrom whenever the geometry signal updates. Reads
    // the latest topology, recomputes 2D coords for each projection,
    // mutates doc in place WITHOUT calling save (the new coords are
    // derived, not user edits — persisting them would loop the regen).
    effect(() => {
      void this.geometry();  // dep
      // Run outside the current effect tick so the doc.set we'll
      // potentially make doesn't re-trigger this effect in the same
      // cycle (Angular signals coalesce, so this is mostly defensive).
      queueMicrotask(() => this._reprojectAllSketches());
    });

    // REQ 616: auto-switch the ribbon tab when activeSketchId transitions.
    // Steady-state changes (e.g., editing the sketch's contents) don't override
    // a user-initiated tab choice.
    effect(() => {
      const next = this.activeSketchId();
      if (this.assemblyMode() || this.harnessMode()) return; // those modes own the tab
      if (next !== this.prevActiveSketchId) {
        this.activeTab.set(next ? 'sketch' : 'features');
        this.prevActiveSketchId = next;
      }
    });

    // REQ 700 — datum-only fast path. The 3D viewer still needs the datum
    // overlay derived from the OriginFeature's visibility map; recompute it
    // whenever featureTree changes. Feature geometry is fetched via the
    // server regenerate call (see `regenerate()` below) so it doesn't go
    // through an effect.
    //
    // `untracked()` is load-bearing: this effect both reads and writes
    // `geometry()` (read to preserve faces/topology while only swapping
    // datums). Without untracked, the write retriggers the effect via the
    // tracked read → infinite loop that locks the main thread.
    effect(() => {
      const tree = this.featureTree();
      const origin = tree.features.find(f => f.type === 'origin') as
        | (typeof tree.features[number] & { visibility?: Record<string, boolean> })
        | undefined;
      const vis = { ...defaultDatumVisibility(), ...(origin?.visibility ?? {}) };
      const datums = buildOriginDatums().filter(d => vis[d.id] !== false);
      const prev = untracked(() => this.geometry());
      // Append user-defined datum planes — REQ 657. Each
      // DatumPlaneFeature contributes one DatumElement of kind 'plane',
      // computed from its method against the CURRENT (origin-only at
      // this point) geometry. Hidden features and rolled-back ones are
      // skipped. The `plane` sidecar property carries the full Plane3
      // so sketches hosted on this datum get an accurate basis.
      const cutoff = untracked(() => this.rollbackBeforeIndex());
      const userDatumErrors = new Map<string, string>();
      const seedGeometry = {
        datums: [...datums],
        faces: prev?.faces ?? [],
        topology: prev?.topology ?? { vertices: [], edges: [] },
      };
      tree.features.forEach((f, idx) => {
        // OriginFeature has no `visible`; every other feature does.
        if ((f as { visible?: boolean }).visible === false) return;
        if (cutoff !== null && idx >= cutoff) return;
        if (f.type === 'datumPlane') {
          const res = computeDatumPlane(f, seedGeometry);
          if (res.ok) {
            // The DatumElement id does NOT carry the `datum:` prefix —
            // pickEntity adds that when it raycasts datum hits.
            seedGeometry.datums.push({
              id: f.id,
              kind: 'plane',
              direction: res.plane.normal,
              plane: res.plane,
              featureId: f.id,
            } as any);
          } else {
            userDatumErrors.set(f.id, res.error);
          }
        } else if (f.type === 'datumAxis') {
          // REQ 660 — user-defined axis. Sidecar `axis: { origin,
          // direction }` carries the resolved geometry; the renderer
          // reads it via the `axis` field while the basic
          // `direction` exposes the line direction for any consumer
          // that only needs that.
          const res = computeDatumAxis(f, seedGeometry);
          if (res.ok) {
            seedGeometry.datums.push({
              id: f.id,
              kind: 'axis',
              direction: res.axis.direction,
              axis: res.axis,
              featureId: f.id,
            } as any);
          } else {
            userDatumErrors.set(f.id, res.error);
          }
        } else if (f.type === 'datumPoint') {
          // REQ 661 — user-defined point. Sidecar `position` carries
          // the resolved world coords.
          const res = computeDatumPoint(f, seedGeometry);
          if (res.ok) {
            seedGeometry.datums.push({
              id: f.id,
              kind: 'point',
              position: res.position,
              featureId: f.id,
            } as any);
          } else {
            userDatumErrors.set(f.id, res.error);
          }
        }
      });
      this.userDatumErrors.set(userDatumErrors);
      this.geometry.set(seedGeometry);
    });

    // Surface over-constrained sketch state as a toast. Effect tracks the
    // active sketch's solver status (via the dofState computed) and fires a
    // single error toast on each ok→over transition. untracked() avoids a
    // feedback loop with the editor's own state reads.
    effect(() => {
      const dof = this.activeSketchDof();
      const wasOver = untracked(() => this.lastSketchWasOver);
      if (dof === 'over' && !wasOver) {
        // REQ 860: name the conflicting constraints when the solver
        // identified them — the red rows in the constraint list carry the
        // one-click delete. Generic message only as the no-ids fallback.
        const cids = untracked(() => this.sketchConflictConstraintIds());
        const sid = untracked(() => this.activeSketchId());
        const sketch = sid ? untracked(() => this.doc()).sketches[sid] : null;
        const names = [...cids]
          .map(id => sketch?.state.constraints.find(c => c.id === id))
          .filter((c): c is NonNullable<typeof c> => !!c)
          .map(c => c.value !== undefined ? `${c.type} ${formatNumber(c.type === 'angle' ? c.value * 180 / Math.PI : c.value)}` : c.type);
        this.errors.showError(names.length
          ? `Sketch is over-constrained — conflicting constraints: ${names.join(', ')} (highlighted red in the constraint list).`
          : 'Sketch is over-constrained — the last constraint conflicts with existing ones.');
        this.lastSketchWasOver = true;
      } else if (dof !== 'over' && wasOver) {
        this.lastSketchWasOver = false;
      }
    });

    effect(() => {
      const w = window as any;
      if (!environment.production) {
        w.__cadApp = {
          mode: this.activeSketchId() ? 'sketch' : this.mode(),
          featureTree: this.featureTree(),
          doc: this.doc(),
          selected: this.selected(),
          geometry: this.geometry(),
        };
        const sk = this.activeSketchId() ? this.doc().sketches[this.activeSketchId()!]?.state : null;
        w.__cadSketch = sk;
        w.__cadSetSelected = (id: string | null) => this.handleSelection(id);
        // Programmatic edge/face picks for e2e (REQ 928) — same entry
        // points the viewer raycast uses, minus the pixel-perfect click.
        w.__cadPickEdge = (edgeId: string): boolean => {
          const e = this.geometry()?.topology?.edges.find(x => x.id === edgeId);
          if (!e) return false;
          this.onEdgePicked({ edgeId: e.id, isStraight: e.isStraight, endpoints: e.endpoints, polylineLength: e.polyline?.length ?? 0 });
          return true;
        };
        w.__cadPickFace = (faceId: string) => this.onFacePicked(faceId);
        // Programmatic sketch-entity selection (REQ 926) — smart-dim and
        // constraint tools consume the selection; pixel-perfect point
        // clicks are flaky under grid snap.
        w.__cadSketchSelect = (ids: string[]) => this.sketchEditorRef()?.selected.set(new Set(ids));
        // Assembly-mode state for e2e assertions (REQ 931).
        w.__cadAsm = this.assemblyMode() ? {
          instances: this.asm.instances(),
          insertGhostFaces: this.asm.insertGhost()?.faces.length ?? 0,
          mates: this.asm.mates(),
          equations: this.equations(),
          faceIds: this.asm.geometry()?.faces?.map(f => f.faceId) ?? [],
          interference: this.asm.interferencePairs(),
        } : null;
        w.__cadEquations = this.equations();
      }
    });
  }

  /** The on-screen feature/tool sidebar's Cancel button, or null. Cancel
   * buttons carry a `*-cancel` data-testid; we click the visible one. */
  private _visibleSidebarCancelButton(): HTMLButtonElement | null {
    const btns = this.hostEl.nativeElement.querySelectorAll<HTMLButtonElement>('.tool-panel button[data-testid$="-cancel"]');
    for (const b of Array.from(btns)) if (b.offsetParent !== null && !b.disabled) return b;
    return null;
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.harnessMode()) return;  // the harness controller owns the keyboard
    // A FEATURE sidebar (3D, not in a sketch) → Esc = its Cancel button. (In a
    // sketch, the sketch editor owns Esc: cancel the tool, or exit when idle.)
    if (this.activeSketchId() === null) {
      const cancel = this._visibleSidebarCancelButton();
      if (cancel) { cancel.click(); return; }
    }
    if (this.mode() !== 'idle' && this.activeSketchId() === null) {
      const wasPickPlane = this.mode() === 'pick-plane';
      this._sketchHostTarget.set(null);  // cancel any in-progress re-host
      this.setMode('idle');
      // Cancelled the "New sketch" plane-pick started from the Hole Wizard →
      // drop the return flag and reopen the wizard so the user isn't stranded.
      if (wasPickPlane && this.holeReturnAfterSketch()) {
        this.holeReturnAfterSketch.set(false);
        this.vertexPickMode.set(true);
        this.facePickMode.set(false);
        this.holeSidebar.set({});
      }
    }
    // Esc also clears any dimension selection in the active sketch.
    this.selectedConstraintId.set(null);
    // …and the highlighted 3D face/datum pick (otherwise it stays blue in the
    // viewer after Esc, since recolor only repaints when `selected` changes).
    if (this.selected() !== null) this.selected.set(null);
    // …and the feature/assembly-tree selection (standard "Esc deselects").
    if (this.activeSketchId() === null) {
      if (this.assemblyMode()) {
        this.asm.clearSelection();
      } else {
        if (this.selectedFeatures().size > 0) this.selectedFeatures.set(new Set());
        if (this.selectedSketches().size > 0) this.selectedSketches.set(new Set());
        if (this.selectedDatums().size > 0) this.selectedDatums.set(new Set());
        this._selAnchor = null;
      }
    }
  }

  /** Delete or Backspace with a dimension SELECTED (single-clicked) →
   * remove it. Bails when the user is typing in any input (sketch editor's
   * inline value editor has its own Delete handling for the "all-selected
   * text" case). Sketch-entity deletion is handled separately inside the
   * sketch editor component. Also handles Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z
   * for undo / redo.
   */
  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(ev: KeyboardEvent) {
    if (this.harnessMode()) return;  // the harness controller owns the keyboard
    const target = ev.target as HTMLElement | null;
    // Enter = press the visible feature/tool sidebar's OK/Add button (when
    // valid). Runs BEFORE the INPUT early-return so it works while a number
    // field is focused; only multi-line fields keep Enter as newline. Reuses
    // each sidebar's own `disabled` gate + `(click)` commit, so an invalid form
    // does nothing.
    if (ev.key === 'Enter' && !ev.repeat && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey
        && target?.tagName !== 'TEXTAREA' && !target?.isContentEditable) {
      const all = this.hostEl.nativeElement.querySelectorAll<HTMLButtonElement>('.tool-panel .btn-primary');
      for (const btn of Array.from(all)) {
        // Enabled (live `disabled` property) + on-screen (offsetParent !== null
        // ⇒ its panel isn't display:none) — only the visible sidebar fires.
        if (!btn.disabled && btn.offsetParent !== null) {
          ev.preventDefault();
          btn.click();
          break;
        }
      }
      return;
    }
    // Debug aid: Alt+C copies the visible pick-debug overlay's text to the
    // clipboard (only while the debug overlay is shown). Placed before the
    // INPUT early-return so it works even with a dimension field focused.
    if (ev.altKey && (ev.key === 'c' || ev.key === 'C') && this.debugVisible()) {
      ev.preventDefault();
      this.copyDebugOverlay();
      return;
    }
    if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;
    const ctrl = ev.ctrlKey || ev.metaKey;
    if (ctrl && (ev.key === 'z' || ev.key === 'Z')) {
      ev.preventDefault();
      if (ev.shiftKey) this.redo(); else this.undo();
      return;
    }
    if (ctrl && (ev.key === 'y' || ev.key === 'Y')) {
      ev.preventDefault();
      this.redo();
      return;
    }
    // REQ 868 — view shortcuts. Plain keys (browsers reserve Ctrl+1..8 for
    // tab switching): 1..6 = Front/Back/Left/Right/Top/Bottom, 7 = Iso,
    // n = Normal-To, f = Zoom to fit. Outside sketch mode only — in a
    // sketch the letters keep their tool meanings (f = Fillet); Shift+F
    // fits in both modes. No modifier keys (don't shadow browser combos).
    if (!ctrl && !ev.altKey) {
      const inSketch = this.activeSketchId() !== null;
      if (ev.shiftKey && (ev.key === 'F' || ev.key === 'f')) {
        ev.preventDefault();
        this.viewerZoomToFit();
        return;
      }
      if (!inSketch && !ev.shiftKey) {
        const views = ['front', 'back', 'left', 'right', 'top', 'bottom', 'iso'] as const;
        const digit = Number(ev.key);
        if (digit >= 1 && digit <= 7 && Number.isInteger(digit)) {
          ev.preventDefault();
          this.viewerRef()?.orientToView(views[digit - 1]);
          return;
        }
        if (ev.key === 'n' || ev.key === 'N') {
          ev.preventDefault();
          this.viewerNormalTo();
          return;
        }
        if (ev.key === 'f' || ev.key === 'F') {
          ev.preventDefault();
          this.viewerZoomToFit();
          return;
        }
      }
    }
    // REQ 1106 — F2 renames the single selected feature or sketch inline.
    if (ev.key === 'F2' && !ctrl && !ev.altKey && !ev.shiftKey && this.partMode() && this.activeSketchId() === null) {
      const feats = this.selectedFeatures(), sketches = this.selectedSketches();
      const tree = this.partTree();
      if (tree && feats.size + sketches.size === 1) {
        ev.preventDefault();
        if (feats.size === 1) tree.beginRenameFeature([...feats][0]);
        else tree.beginRenameSketch([...sketches][0]);
      }
      return;
    }
    if (ev.key !== 'Delete' && ev.key !== 'Backspace') return;
    // Sketch dimension delete takes priority while one is selected.
    const cid = this.selectedConstraintId();
    if (cid) {
      ev.preventDefault();
      this.onDimensionDeleteRequested(cid);
      this.selectedConstraintId.set(null);
      return;
    }
    // Outside sketch mode, Delete removes the tree selection (after a confirm).
    if (this.activeSketchId() !== null) return;
    if (this.assemblyMode()) {
      if (this.asm.selectedIds().size > 0) { ev.preventDefault(); this.asm.deleteSelected(); }
      return;
    }
    if (this.selectedFeatures().size > 0) {
      ev.preventDefault();
      this.deleteSelectedFeatures();
    }
  }

  // ── Undo / redo handlers ──────────────────────────────────────────────

  /** Add a snapshot at the current head; drop any redo branch past it. */
  private pushSnapshot(snap: HistorySnapshot) {
    this.history.update(h => {
      const truncated = h.snapshots.slice(0, h.index + 1);
      const last = truncated[truncated.length - 1];
      // Skip if nothing actually changed since the previous snapshot
      // (signal write that didn't mutate values, etc).
      if (last && last.featureTree === snap.featureTree && last.doc === snap.doc
        && last.equations === snap.equations) return h;
      const next = [...truncated, snap];
      // Cap memory at ~100 entries.
      const trimmed = next.length > 100 ? next.slice(next.length - 100) : next;
      return { snapshots: trimmed, index: trimmed.length - 1 };
    });
  }

  undo() {
    // An edit made within the capture debounce is not a snapshot yet — record
    // it now, or this undo would step back past the edit before it.
    if (this.historyTimer !== null) {
      clearTimeout(this.historyTimer);
      this.historyTimer = null;
      this.pushSnapshot({ featureTree: this.featureTree(), doc: this.doc(), equations: this.equations() });
    }
    if (!this.canUndo()) return;
    this.history.update(h => ({ ...h, index: h.index - 1 }));
    this.applySnapshot(this.history().snapshots[this.history().index]);
  }

  redo() {
    if (!this.canRedo()) return;
    this.history.update(h => ({ ...h, index: h.index + 1 }));
    this.applySnapshot(this.history().snapshots[this.history().index]);
  }

  /** Restore featureTree + doc + equations to a stored snapshot. Flips
   * `replayingHistory` so the capture effect doesn't re-snapshot the
   * restore as a new edit, then saves + regenerates so server state +
   * geometry catch up. */
  private applySnapshot(s: HistorySnapshot) {
    this.replayingHistory = true;
    this.featureTree.set(s.featureTree);
    this.doc.set(s.doc);
    // Pre-859 snapshots (mid-session upgrade) may lack equations — keep current.
    if (s.equations) this.equations.set(s.equations);
    // Effect runs synchronously after signal writes; reset on microtask
    // so the post-write effect sees the flag still true.
    queueMicrotask(() => { this.replayingHistory = false; });
    // Skip save's own regen — we kick one off below for instant
    // post-undo response, then save persists in the background.
    this.save({ skipRegen: true });
    this.regenerate('undo-redo');
  }

  ngOnInit() {
    // Best-effort: lock to landscape on mobile. Only succeeds on Android/Chrome
    // while fullscreen or installed as a PWA; iOS Safari rejects it — the
    // .rotate-to-landscape CSS prompt is the universal fallback for portrait.
    try {
      const o = (screen as unknown as { orientation?: { lock?: (s: string) => Promise<void> } }).orientation;
      o?.lock?.('landscape').catch(() => { /* unsupported / not fullscreen */ });
    } catch { /* no Screen Orientation API */ }
    // REQ 875 — lock heartbeat: while this user holds the checkout AND the tab
    // is visible, renew every 10 min (TTL 30 min) so an open editor never
    // expires mid-session. Hidden tabs deliberately don't renew (browsers
    // throttle their timers anyway, and an abandoned background tab shouldn't
    // hold the lock) — instead, returning to the tab fires an immediate renew,
    // which REVIVES an expired-but-still-attributed lock server-side. The user
    // never notices expiry unless someone genuinely took the lock.
    this.lockHeartbeatTimer = window.setInterval(() => this.renewLockSilently(), 600_000);
    this.visibilityListener = () => {
      if (document.visibilityState !== 'visible') return;
      this.renewLockSilently();
      // Assembly editor left open while a CHILD part was edited elsewhere
      // (in-context session, another tab): re-compose on return so child
      // changes show without a manual reload. Children resolve from live
      // working copies, so a fresh regen is all it takes.
      if (this.assemblyMode() && this.asm.assembly()) this.asm.regenerate();
    };
    document.addEventListener('visibilitychange', this.visibilityListener);
    // REQ 877 — advance the stale-work clock each minute so the banner appears
    // while a dirty editor sits idle.
    this.staleCheckTimer = window.setInterval(() => this.nowTick.set(Date.now()), 60_000);
    // Harness mode (REQ 1067) — the document is a wire harness from the harness
    // backend. No kernel, no feature tree: the harness controller loads and
    // drives it. (Route data flag set on /harness/editor/:id.)
    if (this.route.snapshot.data['harnessMode']) {
      this.harnessMode.set(true);
      this.activeTab.set('harness');
      this.loading.set(false);
      // The address has the CAD form: /parts/:id/harness/editor?revisionID=<harness>&branch=<branch>.
      // (A harness with no part keeps /harness/editor/:id.) Only a change of
      // harness reloads — the branch is applied once on load and then kept in
      // step with the working copy (syncHarnessUrl), exactly like the CAD URL.
      const byPart = !!this.route.snapshot.data['harnessByPart'];
      let loadedHarnessKey = '';
      const open = () => {
        const routeId = Number(this.route.snapshot.paramMap.get('id'));
        const qp = this.route.snapshot.queryParamMap;
        const harnessId = byPart ? Number(qp.get('revisionID')) : routeId;
        const key = harnessId ? `h${harnessId}` : `p${routeId}`;
        if (!routeId || key === loadedHarnessKey) return;
        // The address was just completed with the harness it already shows.
        if (harnessId && harnessId === this.hx.currentHarnessId()) { loadedHarnessKey = key; return; }
        loadedHarnessKey = key;
        this._harnessVcsLoaded = false;
        const branch = qp.get('branch') || null;
        if (harnessId) this.hx.load(harnessId, branch);
        else this.hx.loadByPart(routeId, branch);
      };
      this.route.paramMap.subscribe(open);
      this.route.queryParamMap.subscribe(open);
      return;
    }
    // Assembly mode — this part is an assembly. Skip the single-part CAD load
    // flow entirely; the controller drives the assembly. (Route data flag set on
    // the /parts/:id/assembly/editor route.)
    if (this.route.snapshot.data['assemblyMode']) {
      this.assemblyMode.set(true);
      this.activeTab.set('assembly');
      this.loading.set(false);
      const aid = Number(this.route.snapshot.paramMap.get('id'));
      this.partID.set(aid);
      this.inventory.getPartById(aid).subscribe({ next: p => this.part.set(p), error: () => {} });
      this.asm.load(aid);
      this.probeKernel();
      this.kernelPollTimer = window.setInterval(() => this.probeKernel(), 8_000);
      return;
    }
    // Resolve the part id from whichever route segment carries it.
    // Different navigation paths (lazy-loaded nested routes vs the
    // flat /parts/:id/cad/editor path) put `:id` on different
    // ActivatedRoute levels; check both so we don't end up with a
    // null partID.
    const setPartFromRoute = (id: number) => {
      if (!id || !Number.isFinite(id)) return;
      const current = this.partID();
      if (current === id) return;
      this.partID.set(id);
      this.inventory.getPartById(id).subscribe({
        next: p => this.part.set(p),
        error: () => { /* leave part() null — text vars fall through */ },
      });
    };
    this.route.paramMap.subscribe(pm => setPartFromRoute(Number(pm.get('id'))));
    this.route.parent?.paramMap.subscribe(pm => setPartFromRoute(Number(pm.get('id'))));
    this.route.queryParamMap.subscribe(qp => {
      const fs = qp.get('fullscreen');
      if (fs === '1' || fs === 'true') this.fullscreen.set(true);
      // CAD-790 — in-context editing params.
      const inCtx = Number(qp.get('inContext'));
      const host = qp.get('hostInstance');
      this.inContextAssemblyId.set(inCtx || null);
      this.inContextHostInstance.set(host || null);
      this.inContextAssemblyPart.set(Number(qp.get('asmPart')) || null);
      this.loadInContextOverlay();
      this.uiState.fullscreen.set(this.fullscreen());
      const revID = Number(qp.get('revisionID'));
      const commitHash = qp.get('commit') || null;
      // Only (re)load when the target model OR the viewed commit changes.
      // Fullscreen and branch param updates re-fire this subscription; the
      // branch is applied once after the model loads (see pendingUrlBranch),
      // and bootstrap() syncs the URL back to the working copy's branch — so a
      // branch-only param change must NOT trigger a reload.
      if (revID) {
        const key = `${revID}:${commitHash || ''}`;
        if (key === this.loadedKey) return;
        this.loadedKey = key;
        this.loadedRevId = revID;
        this.pendingUrlBranch = qp.get('branch') || null;
        // ?commit=<hash> → open that historical commit read-only (REQ 743).
        if (commitHash) this.loadCommitView(revID, commitHash);
        else this.loadModel(revID);
      } else {
        if (this.loadedKey === 'active') return;
        this.loadedKey = 'active';
        this.loadedRevId = -1;
        this.loadActive();
      }
    });
    // Poll real kernel availability so the badge + render-suppression reflect
    // the kernel itself (not the WebSocket stream). Probe once now, then every
    // ~8 s while the editor is open.
    this.probeKernel();
    this.kernelPollTimer = window.setInterval(() => this.probeKernel(), 8_000);
  }

  ngOnDestroy() {
    // REQ 905 — an edit made within the last 500ms is still sitting in the
    // save debounce; fire it now (the HTTP request outlives the component)
    // so in-app navigation can't drop it.
    if (this.debouncedSave) {
      clearTimeout(this.debouncedSave);
      this.debouncedSave = null;
      this._commitSave();
    }
    // Leaving the editor — never leave the nav hidden if the user
    // navigates away while still in full-screen mode.
    this.uiState.fullscreen.set(false);
    const w = window as any;
    delete w.__cadApp; delete w.__cadSketch; delete w.__cadSetSelected;
    if (this.streamSub) { this.streamSub.unsubscribe(); this.streamSub = null; }
    if (this.kernelPollTimer !== null) { clearInterval(this.kernelPollTimer); this.kernelPollTimer = null; }
    if (this.lockHeartbeatTimer !== null) { clearInterval(this.lockHeartbeatTimer); this.lockHeartbeatTimer = null; }
    if (this.visibilityListener) { document.removeEventListener('visibilitychange', this.visibilityListener); this.visibilityListener = null; }
    if (this.staleCheckTimer !== null) { clearInterval(this.staleCheckTimer); this.staleCheckTimer = null; }
    this.stream.disconnect();
  }

  /** Probe the real CAD kernel (`ping`). On an offline→online recovery,
   * regenerate so the view repaints. The badge + `displayedGeometry` read
   * `kernelOnline`, so this is the single source of truth for kernel state. */
  private probeKernel() {
    this.cadApi.getKernelStatus().subscribe({
      next: s => {
        const was = this.kernelOnline();
        this.kernelOnline.set(!!s.online);
        // On offline→online recovery, repaint. In the read-only commit view
        // reload THAT commit's geometry; otherwise regenerate the working copy.
        if (!was && s.online) {
          const vc = this.viewingCommit();
          const m = this.model();
          if (vc && m) this.loadCommitGeometry(m.id, vc.hash);
          else this.regenerate('kernel-recovered');
        }
      },
      // A failed status request (network/5xx) means we can't confirm the
      // kernel — treat as offline rather than claiming it's up.
      error: () => this.kernelOnline.set(false),
    });
  }

  setMode(m: EditorMode) {
    this.mode.set(m);

    if (m === 'idle') {
      this.pendingExtrude.set(false);
    }
  }

  // REQ 616 — manual tab switch from the ribbon. Independent of activeSketchId.
  setActiveTab(t: 'file' | 'features' | 'tools' | 'sketch' | 'assembly' | 'harness' | 'visualize' | 'analyze') { this.activeTab.set(t); }

  /** File-data URL for an insert-picker part's image, or null when it has none.
   * Shown as a hover preview in the assembly insert sidebar. */
  partThumb(p: PartWithCadSummary): string | null {
    const fid = p.part?.imageFileID;
    return fid != null ? `${environment.apiUrl}/files/${fid}/data` : null;
  }

  // REQ 623 — feature click from the 3D viewer. Tracks the last clicked face
  // for REQ 625 (sketch on a flat face) but defers selection-set updates to
  // the same path the tree click uses so behaviour is identical.
  onViewerFeatureClick(ev: {
    featureId: string | null; faceId: string | null; isFlat: boolean;
    shiftKey: boolean; ctrlKey: boolean;
  }) {
    this.lastPickedFaceId.set(ev.faceId);
    this.lastPickedFaceIsFlat.set(ev.isFlat);
    if (!ev.featureId) {
      // Clicked empty 3D background — clear the whole feature-tree selection
      // (features, sketches, datums) and the shift-range anchor. Shift/Ctrl
      // preserve the current selection so a miss doesn't drop an in-progress
      // multi-select.
      if (!ev.shiftKey && !ev.ctrlKey) {
        if (this.selectedFeatures().size > 0) this.selectedFeatures.set(new Set());
        if (this.selectedSketches().size > 0) this.selectedSketches.set(new Set());
        if (this.selectedDatums().size > 0) this.selectedDatums.set(new Set());
        this._selAnchor = null;
      }
      return;
    }
    // Plain click on a face only highlights THAT face (via the per-face
    // `selected` signal that handleSelection sets). Shift / Ctrl promote
    // the click to a feature-level multi-select so the user can grab
    // several whole features by shift-clicking faces.
    if (ev.shiftKey || ev.ctrlKey) {
      this.applyFeatureSelection(ev.featureId, ev.shiftKey, ev.ctrlKey);
    } else {
      this.selectedFeatures.set(new Set());
    }
  }

  // REQ 626 — feature-tree row click. Shared multi-select policy with the
  // viewer click path.
  onFeatureTreeSelect(ev: FeatureSelectEvent) {
    // REQ 1031 — Mirror / pattern Features mode: tree clicks pick seeds.
    if (this.patternSidebar() && this.patternSeedKind() === 'features') { this.pickPatternSeed(ev.featureId); return; }
    // Picking a sketch plane: a user datum plane row hosts the sketch.
    if (this.mode() === 'pick-plane' && this._pickSketchPlaneFromTree(ev.featureId)) return;
    // Selecting in the tree supersedes a transient 3D face pick — clear it so a
    // previously-clicked face doesn't stay highlighted blue in the viewer.
    if (this.selected() !== null) this.selected.set(null);
    this.applyTreeSelection('feature', ev.featureId, ev.shiftKey, ev.ctrlKey);
  }

  // 3D-viewer feature pick (shift/ctrl on a face). Feature-only range, since
  // the viewer has no sketch rows; shares the unified anchor with the tree.
  private applyFeatureSelection(featureId: string, shift: boolean, ctrl: boolean) {
    if (ctrl) {
      const next = new Set(this.selectedFeatures());
      if (next.has(featureId)) next.delete(featureId); else next.add(featureId);
      this.selectedFeatures.set(next);
      this._selAnchor = { kind: 'feature', id: featureId };
    } else if (shift && this._selAnchor?.kind === 'feature') {
      const order = this._displayedFeatureIds();
      const i = order.indexOf(this._selAnchor.id);
      const j = order.indexOf(featureId);
      if (i >= 0 && j >= 0) {
        const [lo, hi] = i <= j ? [i, j] : [j, i];
        this.selectedFeatures.set(new Set(order.slice(lo, hi + 1)));
      } else {
        this.selectedFeatures.set(new Set([featureId]));
        this._selAnchor = { kind: 'feature', id: featureId };
      }
    } else {
      this.selectedFeatures.set(new Set([featureId]));
      this._selAnchor = { kind: 'feature', id: featureId };
      this.selectedSketches.set(new Set());
    }
  }

  /** Feature-TREE selection (features AND sketches), treated as one generic
   *  list: plain click single-selects, ctrl toggles, shift range-selects every
   *  row between the anchor and this one in DISPLAY order — across both kinds.
   *  Populates `selectedFeatures` + `selectedSketches` from the unified range. */
  private applyTreeSelection(kind: TreeSelKind, id: string, shift: boolean, ctrl: boolean) {
    const feats = new Set(this.selectedFeatures());
    const sks = new Set(this.selectedSketches());
    const dats = new Set(this.selectedDatums());
    const setOf = (k: TreeSelKind) => (k === 'feature' ? feats : k === 'sketch' ? sks : dats);
    const clearAll = () => { feats.clear(); sks.clear(); dats.clear(); };
    if (ctrl) {
      const s = setOf(kind);
      if (s.has(id)) s.delete(id); else s.add(id);
      this._selAnchor = { kind, id };
    } else if (shift && this._selAnchor) {
      const order = this.partTree()?.orderedSelectableRows() ?? [];
      const i = order.findIndex(r => r.kind === this._selAnchor!.kind && r.id === this._selAnchor!.id);
      const j = order.findIndex(r => r.kind === kind && r.id === id);
      clearAll();
      if (i >= 0 && j >= 0) {
        const [lo, hi] = i <= j ? [i, j] : [j, i];
        for (let k = lo; k <= hi; k++) setOf(order[k].kind).add(order[k].id);
        // Anchor stays put (standard shift-click).
      } else {
        setOf(kind).add(id);
        this._selAnchor = { kind, id };
      }
    } else {
      clearAll();
      setOf(kind).add(id);
      this._selAnchor = { kind, id };
    }
    this.selectedFeatures.set(feats);
    this.selectedSketches.set(sks);
    this.selectedDatums.set(dats);
  }

  /** REQ 867 — box selection resolved by the viewer: merge the owning
   * features into the selection. Plain drag replaces; shift-drag extends. */
  onViewerBoxSelect(ev: { faceIds: string[]; featureIds: string[]; crossing: boolean; shiftKey: boolean }) {
    const next = new Set(ev.shiftKey ? this.selectedFeatures() : []);
    for (const fid of ev.featureIds) next.add(fid);
    this.selectedFeatures.set(next);
  }

  // REQ 623 — right-click in the viewer opens the feature context menu.
  // REQ 872 — right-click on EMPTY SPACE opens the view menu instead.
  onViewerFeatureContextMenu(ev: { featureId: string | null; faceId: string | null; clientX: number; clientY: number }) {
    if (!ev.featureId) {
      if (this.assemblyMode() || this.activeSketchId() !== null) return;
      this.viewCtxMenuX.set(ev.clientX);
      this.viewCtxMenuY.set(ev.clientY);
      queueMicrotask(() => this.viewCtxMenuTrigger?.openMenu());
      return;
    }
    // If the right-clicked feature isn't already in the selection, drop the
    // selection to just it (familiar OS behaviour).
    if (!this.selectedFeatures().has(ev.featureId)) {
      this.selectedFeatures.set(new Set([ev.featureId]));
    }
    this.ctxMenuX.set(ev.clientX);
    this.ctxMenuY.set(ev.clientY);
    this.ctxMenuFeatureId.set(ev.featureId);
    queueMicrotask(() => this.ctxMenuTrigger?.openMenu());
  }

  // REQ 616 / 629 — sketch pointer events from the 3D viewer. cad-editor
  // snaps incoming positions to nearby existing points (when not dragging) so
  // clicks and the preview overlay both lock onto vertices, then forwards
  // the result to the sketch-editor's tool dispatch.
  onViewerSketchClick(p: { x: number; y: number; shiftKey: boolean; tolerance: number; pointTolerance: number; datumId?: string | null }) {
    // Click on the sketch (not on a dim label — those stop propagation)
    // clears any dimension selection so Delete-key intent stays coherent.
    this.selectedConstraintId.set(null);
    // REQ 907 — Smart Dimension + click on a datum plane/axis in the 3D view
    // (with no sketch entity under the cursor): project it as a reference
    // line and add it to the dimension selection. Sketch geometry keeps
    // priority — the datum is only taken when the sketch pick would miss.
    if (p.datumId && this.sketchEditorRef()?.tool() === 'smart-dim'
        && !this.sketchEditorRef()?.entityAt(p.x, p.y, p.tolerance, p.pointTolerance)) {
      if (this.addDatumDimensionReference(p.datumId)) return;
    }
    const { snapped } = this.snapToPoint({ x: p.x, y: p.y }, p.pointTolerance);
    this.sketchEditorRef()?.handleSketchClick({
      x: snapped.x, y: snapped.y, shiftKey: p.shiftKey,
      tolerance: p.tolerance, pointTolerance: p.pointTolerance,
    });
  }
  onViewerSketchPointerDown(p: { x: number; y: number; tolerance: number; pointTolerance: number }) {
    this.sketchEditorRef()?.handleSketchPointerDown(p);
  }
  onViewerSketchPointerMove(p: { x: number; y: number; tolerance?: number; pointTolerance?: number; edgeTolerance?: number }) {
    const editor = this.sketchEditorRef();
    if (p.pointTolerance !== undefined) this.sketchPointTolerance.set(p.pointTolerance);
    // Review B6 — track the zoom-adaptive CURVE tolerance too, so hover
    // inference measures "on this curve?" with the same ruler as the picker.
    if (p.tolerance !== undefined) this.sketchCurveTolerance.set(p.tolerance);
    // No snap during a drag — would tug the dragged point onto every vertex.
    if (editor?.isDragging()) {
      this.sketchCursor.set(p);
      this.snapTargetPoint.set(null);
      editor.handleSketchPointerMove(p);
      this._arbitrateSketchHover(editor);
      return;
    }
    // Guard the snap pass: its point-placing-tool branches (midpoint / curve
    // quadrants / projected-edge candidates) must never abort the whole
    // pointer-move — a throw here would freeze the cursor, debug readout and
    // hover (they update inside handleSketchPointerMove, which runs AFTER this).
    // Degrade to the raw cursor and log so the root cause is visible.
    let snapped: { x: number; y: number } = p;
    let target: { x: number; y: number; kind: SnapKind } | null = null;
    try {
      const r = this.snapToPoint(p, p.pointTolerance);
      snapped = r.snapped;
      target = r.target;
    } catch (err) {
      console.error('[sketch-snap] snapToPoint threw — falling back to raw cursor', err);
    }
    this.sketchCursor.set(snapped);
    this.snapTargetPoint.set(target);
    editor?.handleSketchPointerMove({ ...snapped, tolerance: p.tolerance, pointTolerance: p.pointTolerance, edgeTolerance: p.edgeTolerance });
    if (editor) this._arbitrateSketchHover(editor);
  }

  /** Same pointer event, after the editor computed its sketch hover: pick the
   * single closest target so exactly one thing highlights.
   *   - sketch entity wins → clear the viewer's edge + face-boundary hover
   *     (only the cyan sketch entity shows).
   *   - a projected edge wins → highlight that ONE edge (drops the face's whole
   *     boundary loop) — this is what makes Smart Dimension show a single edge.
   *   - neither → clear any stale edge but keep the face-boundary (cursor is
   *     over a face interior). */
  private _arbitrateSketchHover(editor: CadSketchEditorComponent): void {
    const viewer = this.viewerRef();
    if (!viewer) return;
    // Convert Entities keeps the viewer's 3D edge hover — the edge it will convert.
    if (editor.tool() === 'convert-entities') return;
    if (editor.sketchHoverWins()) {
      viewer.clearProjectedEdgeHover();
    } else if (editor.hoveredProjectedEdgeId()) {
      viewer.highlightSketchEdge(editor.hoveredProjectedEdgeId()!);
    } else {
      viewer.clearSketchEdgeOnly();
    }
  }
  onViewerSketchPointerUp(p: { x: number; y: number }) {
    this.sketchEditorRef()?.handleSketchPointerUp(p);
  }

  // REQ 629 / 630 — find the nearest snappable point within SNAP_RADIUS and
  // return its location plus a marker for the indicator.
  //
  // Candidate set:
  //   - the synthetic sketch origin (0, 0)
  //   - every existing sketch point entity (line endpoints, circle centers…)
  //   - midpoint of every line (construction included — it's a snap target too)
  //   - intersections between every pair of curves (construction included)
  //   - top/bottom/left/right quadrant points on every circle and arc
  //     (construction included; quadrants outside an arc's sweep are filtered)
  //
  // Real points (existing entities + origin) get a slightly tighter
  // selection radius than virtual ones (midpoint / intersection / quadrant)
  // so a real corner wins over a virtual point near the same screen pixel.
  private snapToPoint(p: { x: number; y: number }, pointTolerance?: number): {
    snapped: { x: number; y: number };
    target: { x: number; y: number; kind: SnapKind } | null;
  } {
    const sid = this.activeSketchId();
    if (!sid) return { snapped: p, target: null };
    const sketch = this.doc().sketches[sid];
    if (!sketch) return { snapped: p, target: null };
    // Snap radius is the zoom-scaled point pick tolerance (constant on-screen),
    // so the snap zone tracks the (constant-size) point markers instead of
    // being a fixed world distance that balloons when zoomed in. Falls back to
    // the old fixed radius before the first event carries a tolerance.
    const REAL_RADIUS = pointTolerance ?? 3;
    const VIRTUAL_RADIUS = REAL_RADIUS * (2 / 3);  // a touch tighter so real points win ties
    let best: { x: number; y: number; kind: SnapKind } | null = null;
    let bestRank = 0;  // 1 = virtual hit, 2 = real hit (real beats virtual)
    let bestDist = Infinity;

    // Three-tier priority: real points (endpoints / vertices / origin) beat
    // feature points (midpoint / quadrant / intersection), which beat the
    // generic on-edge slide point. So a line's midpoint that happens to sit ON
    // a projected edge still wins the snap, instead of the edge's (closer)
    // slide point silently swallowing it. Within a tier, the closer point wins.
    const RANK: Record<SnapKind, number> = { endpoint: 3, center: 3, midpoint: 2, quadrant: 2, intersection: 2, 'on-edge': 1 };
    const consider = (q: { x: number; y: number }, kind: SnapKind) => {
      const rank = RANK[kind];
      const radius = rank === 3 ? REAL_RADIUS : VIRTUAL_RADIUS;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d > radius) return;
      if (rank < bestRank) return;                   // never overtake a higher tier
      if (rank === bestRank && d >= bestDist) return;
      best = { x: q.x, y: q.y, kind };
      bestRank = rank;
      bestDist = d;
    };

    consider({ x: 0, y: 0 }, 'endpoint');
    for (const e of sketch.state.entities) {
      if (e.kind === 'point') consider({ x: e.x, y: e.y }, 'endpoint');
    }
    // Midpoints of every line (construction lines included — they're full snap
    // targets, like normal lines) — only while a tool that PLACES a point is
    // active (drawing + transform tools), since the midpoint snap exists to
    // anchor a point being created/placed. In Select / pure-pick tools it's
    // just noise (you don't pick a virtual midpoint), so it's suppressed there.
    if (this.sketchEditorRef()?.placesPoint()) {
      for (const e of sketch.state.entities) {
        if (e.kind !== 'line') continue;
        const a = findPt(sketch.state, e.startId);
        const b = findPt(sketch.state, e.endId);
        if (!a || !b) continue;
        consider({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 'midpoint');
      }
    }
    // Curve quadrants — for arcs, drop quadrants outside the sweep.
    // Construction circles/arcs included — same snap targets as normal ones.
    for (const e of sketch.state.entities) {
      if (e.kind === 'circle' || e.kind === 'arc') {
        const c = findPt(sketch.state, e.centerId);
        if (!c) continue;
        const quads = [
          { x: c.x + e.radius, y: c.y },
          { x: c.x - e.radius, y: c.y },
          { x: c.x, y: c.y + e.radius },
          { x: c.x, y: c.y - e.radius },
        ];
        if (e.kind === 'arc') {
          const sp = findPt(sketch.state, e.startId);
          const ep = findPt(sketch.state, e.endId);
          if (!sp || !ep) continue;
          const sa = Math.atan2(sp.y - c.y, sp.x - c.x);
          const ea = Math.atan2(ep.y - c.y, ep.x - c.x);
          for (const q of quads) {
            const ang = Math.atan2(q.y - c.y, q.x - c.x);
            if (angleInArcSweep(ang, sa, ea, e.ccw)) consider(q, 'quadrant');
          }
        } else {
          for (const q of quads) consider(q, 'quadrant');
        }
      }
    }
    // Curve-curve intersections (line-line / line-circle / line-arc / circle-circle …).
    for (const xi of allCurveIntersections(sketch.state)) consider(xi, 'intersection');
    // External reference candidates (REQ 792–794): projected model vertices
    // snap as real points; straight edges snap onto the closest point of their
    // projection. Only while a DRAWING tool is active — in Select mode the
    // user picks model edges to relate to (highlight + click), so the snap
    // inference would just be noise there.
    if (this.sketchEditorRef()?.isDrawingTool()) {
      for (const cand of this.activeSketchCandidates()) {
        if (cand.kind === 'vertex') {
          const v = cand.points[0];
          if (v) consider(v, 'endpoint');
        } else if (cand.kind === 'center') {
          // Projected arc/circle center (REQ 830) — a strong point snap so the
          // user gets the concentric/coincident-to-center inference dot.
          const v = cand.points[0];
          if (v) consider(v, 'center');
        } else if (cand.points.length === 2) {
          // Straight edges only — see nearestCandidateHit: snapping onto a
          // curved edge's chord would create a wrong on-edge ref (REQ 830–832).
          consider(closestPointOnSegment(cand.points[0], cand.points[1], p), 'on-edge');
        }
      }
    }

    if (!best) return { snapped: p, target: null };
    const b = best as { x: number; y: number; kind: SnapKind };
    return { snapped: { x: b.x, y: b.y }, target: b };
  }

  // REQ 629 — rubber-band drawing preview. Reads the live tool + draft state
  // from the sketch-editor and combines with the snapped cursor + snap target
  // to produce the overlay-renderable preview items.
  /** Push the horizontal/vertical alignment inference hint (badge + dashed
   * guide back to the reference) into the sketch overlay preview, mirroring
   * what `_snapClickToPoint` will commit on click (REQ 827). No-op when
   * nothing aligns to an armed reference (the origin, or a hovered point). */
  private pushAlignmentPreview(items: SketchPreview[], state: SketchState, cursor: { x: number; y: number }): { x: number; y: number } | null {
    const editor = this.sketchEditorRef();
    if (!editor) return null;
    const align = inferAlignment(state, cursor, editor.armedRefs(), { tol: this.sketchPointTolerance() });
    if (!align.refs.length) return null;
    items.push({ kind: 'snap-indicator', x: align.snapped.x, y: align.snapped.y });
    for (let i = 0; i < align.hints.length; i++) {
      items.push({ kind: 'inference-badge', x: align.snapped.x, y: align.snapped.y, label: align.hints[i], stackIndex: i });
    }
    for (const g of align.guides) items.push({ kind: 'alignment-guide', start: g.from, end: g.to });
    return align.snapped;
  }

  /** Push dashed-ghost preview items for the given entity ids of a
   * WOULD-BE result state (offset / mirror previews — the op ran but was
   * never committed). Lines, circles, and arcs render; bare points are
   * skipped (no ghost representation). */
  private pushGhostEntities(items: SketchPreview[], ghostState: SketchState, ids: string[]): void {
    for (const id of ids) {
      const e = ghostState.entities.find(en => en.id === id);
      if (!e) continue;
      if (e.kind === 'line') {
        const a = ghostState.entities.find(en => en.id === e.startId);
        const b = ghostState.entities.find(en => en.id === e.endId);
        if (a?.kind === 'point' && b?.kind === 'point') {
          items.push({ kind: 'line', start: { x: a.x, y: a.y }, end: { x: b.x, y: b.y } });
        }
      } else if (e.kind === 'circle') {
        const c = ghostState.entities.find(en => en.id === e.centerId);
        if (c?.kind === 'point') {
          items.push({ kind: 'circle', center: { x: c.x, y: c.y }, radius: e.radius });
        }
      } else if (e.kind === 'arc') {
        const c = ghostState.entities.find(en => en.id === e.centerId);
        const sp = ghostState.entities.find(en => en.id === e.startId);
        const ep = ghostState.entities.find(en => en.id === e.endId);
        if (c?.kind === 'point' && sp?.kind === 'point' && ep?.kind === 'point') {
          items.push({
            kind: 'arc',
            center: { x: c.x, y: c.y }, radius: e.radius,
            start: { x: sp.x, y: sp.y }, end: { x: ep.x, y: ep.y }, ccw: e.ccw,
          });
        }
      }
    }
  }

  sketchPreview = computed<SketchPreview[]>(() => {
    const editor = this.sketchEditorRef();
    const sid = this.activeSketchId();
    const cursor = this.sketchCursor();
    if (!editor || !sid || !cursor) return [];
    const sketch = this.doc().sketches[sid];
    if (!sketch) return [];

    const items: SketchPreview[] = [];
    // Rubber-band rectangle (Select tool, dragging from empty space).
    // Rendered as 4 dashed lines so the existing 'line' preview kind covers
    // it without adding a new SketchPreview variant.
    const rb = editor.rubberBand();
    if (rb) {
      const corners = [
        { x: rb.start.x, y: rb.start.y },
        { x: rb.current.x, y: rb.start.y },
        { x: rb.current.x, y: rb.current.y },
        { x: rb.start.x, y: rb.current.y },
      ];
      for (let i = 0; i < 4; i++) {
        items.push({ kind: 'line', start: corners[i], end: corners[(i + 1) % 4] });
      }
    }
    const snap = this.snapTargetPoint();
    if (snap) items.push({ kind: 'snap-indicator', x: snap.x, y: snap.y, snapKind: snap.kind });

    const tool = editor.tool();
    // ── Offset preview ────────────────────────────────────────────────
    // While the user has curves queued in the offset sidebar, render
    // ghost copies of the result (dashed orange) so they can see
    // what OK will produce. The editor's `offsetPreviewState` runs
    // the same offsetChain op the commit path uses — preview ⇔
    // commit are always in sync.
    if (tool === 'offset') {
      const preview = editor.offsetPreviewState();
      if (preview) this.pushGhostEntities(items, preview.state, preview.newIds);
      return items;
    }
    // ── Mirror preview ────────────────────────────────────────────────
    // Once the axis + at least one entity are picked, ghost the mirrored
    // result live (same op the OK button commits).
    if (tool === 'mirror') {
      const preview = editor.mirrorPreviewState();
      if (preview) this.pushGhostEntities(items, preview.state, preview.newIds);
      return items;
    }
    // ── Composite-shape previews ───────────────────────────────────────
    // Each multi-click gesture shows point-markers for committed clicks +
    // a live outline that follows the cursor for the next click.
    if (tool === 'rect-corner') {
      const c = editor.draftRectCorner();
      if (c) {
        items.push({ kind: 'point-marker', x: c.x, y: c.y, style: 'pending' });
        const corners = [
          { x: c.x, y: c.y }, { x: cursor.x, y: c.y },
          { x: cursor.x, y: cursor.y }, { x: c.x, y: cursor.y },
        ];
        for (let i = 0; i < 4; i++) {
          items.push({ kind: 'line', start: corners[i], end: corners[(i + 1) % 4] });
        }
      }
      return items;
    }
    // REQ Batch 6 — Text-tool rubber band: same 4-line preview as
    // rect-corner. First click anchors the box's first corner; the
    // cursor live-defines the opposite corner.
    if (tool === 'text') {
      const c = editor.draftTextRect();
      if (c) {
        items.push({ kind: 'point-marker', x: c.x, y: c.y, style: 'pending' });
        const corners = [
          { x: c.x, y: c.y }, { x: cursor.x, y: c.y },
          { x: cursor.x, y: cursor.y }, { x: c.x, y: cursor.y },
        ];
        for (let i = 0; i < 4; i++) {
          items.push({ kind: 'line', start: corners[i], end: corners[(i + 1) % 4] });
        }
      }
      return items;
    }
    // REQ 1049 — Part Number preset: ghost of the 45 x 5 box under the cursor.
    if (tool === 'text-part-number') {
      const corners = [
        { x: cursor.x - 22.5, y: cursor.y - 2.5 }, { x: cursor.x + 22.5, y: cursor.y - 2.5 },
        { x: cursor.x + 22.5, y: cursor.y + 2.5 }, { x: cursor.x - 22.5, y: cursor.y + 2.5 },
      ];
      for (let i = 0; i < 4; i++) items.push({ kind: 'line', start: corners[i], end: corners[(i + 1) % 4] });
      return items;
    }
    if (tool === 'rect-center') {
      const c = editor.draftRectCenter();
      if (c) {
        items.push({ kind: 'point-marker', x: c.x, y: c.y, style: 'pending' });
        const hw = Math.abs(cursor.x - c.x), hh = Math.abs(cursor.y - c.y);
        const corners = [
          { x: c.x - hw, y: c.y - hh }, { x: c.x + hw, y: c.y - hh },
          { x: c.x + hw, y: c.y + hh }, { x: c.x - hw, y: c.y + hh },
        ];
        for (let i = 0; i < 4; i++) {
          items.push({ kind: 'line', start: corners[i], end: corners[(i + 1) % 4] });
        }
      }
      return items;
    }
    // Rounded-rect previews. Same outline as the rectangle tools, but
    // the four corners render as quarter arcs and the side lines stop
    // at the tangent points. Fillet radius matches the commit-time
    // default: 10% of the shorter side, clamped to ≥ 1mm.
    const pushRoundedRectOutline = (
      xmin: number, ymin: number, xmax: number, ymax: number,
    ): void => {
      const w = xmax - xmin, h = ymax - ymin;
      if (w < 0.1 || h < 0.1) return;
      const r = Math.min(Math.max(1, 0.1 * Math.min(w, h)), Math.min(w, h) / 2);
      // 4 sides — endpoints are the tangent points where each arc starts/ends.
      items.push({ kind: 'line', start: { x: xmin + r, y: ymin }, end: { x: xmax - r, y: ymin } });  // bottom
      items.push({ kind: 'line', start: { x: xmax, y: ymin + r }, end: { x: xmax, y: ymax - r } });  // right
      items.push({ kind: 'line', start: { x: xmax - r, y: ymax }, end: { x: xmin + r, y: ymax } });  // top
      items.push({ kind: 'line', start: { x: xmin, y: ymax - r }, end: { x: xmin, y: ymin + r } });  // left
      // 4 quarter arcs at each corner (CCW so the curve bulges outward).
      items.push({ kind: 'arc', center: { x: xmax - r, y: ymin + r }, start: { x: xmax - r, y: ymin }, end: { x: xmax, y: ymin + r }, radius: r, ccw: true });  // BR
      items.push({ kind: 'arc', center: { x: xmax - r, y: ymax - r }, start: { x: xmax, y: ymax - r }, end: { x: xmax - r, y: ymax }, radius: r, ccw: true });  // TR
      items.push({ kind: 'arc', center: { x: xmin + r, y: ymax - r }, start: { x: xmin + r, y: ymax }, end: { x: xmin, y: ymax - r }, radius: r, ccw: true });  // TL
      items.push({ kind: 'arc', center: { x: xmin + r, y: ymin + r }, start: { x: xmin, y: ymin + r }, end: { x: xmin + r, y: ymin }, radius: r, ccw: true });  // BL
    };
    if (tool === 'rect-rounded-corner') {
      const c = editor.draftRectRoundedCorner();
      if (c) {
        items.push({ kind: 'point-marker', x: c.x, y: c.y, style: 'pending' });
        const xmin = Math.min(c.x, cursor.x), xmax = Math.max(c.x, cursor.x);
        const ymin = Math.min(c.y, cursor.y), ymax = Math.max(c.y, cursor.y);
        pushRoundedRectOutline(xmin, ymin, xmax, ymax);
      }
      return items;
    }
    if (tool === 'rect-rounded-center') {
      const c = editor.draftRectRoundedCenter();
      if (c) {
        items.push({ kind: 'point-marker', x: c.x, y: c.y, style: 'pending' });
        const hw = Math.abs(cursor.x - c.x), hh = Math.abs(cursor.y - c.y);
        pushRoundedRectOutline(c.x - hw, c.y - hh, c.x + hw, c.y + hh);
      }
      return items;
    }
    if (tool === 'polygon') {
      const c = editor.draftPolygonCenter();
      if (c) {
        items.push({ kind: 'point-marker', x: c.x, y: c.y, style: 'pending' });
        const n = editor.polygonSides();
        const radius = Math.hypot(cursor.x - c.x, cursor.y - c.y);
        if (radius > 0.1 && n >= 3) {
          const base = Math.atan2(cursor.y - c.y, cursor.x - c.x);
          const verts: Array<{ x: number; y: number }> = [];
          for (let i = 0; i < n; i++) {
            const t = base + (2 * Math.PI * i) / n;
            verts.push({ x: c.x + radius * Math.cos(t), y: c.y + radius * Math.sin(t) });
          }
          for (let i = 0; i < n; i++) {
            items.push({ kind: 'line', start: verts[i], end: verts[(i + 1) % n] });
          }
        }
      }
      return items;
    }
    if (tool === 'slot' || tool === 'slot-tab') {
      const path = editor.draftSlotPath();
      if (path.p1) items.push({ kind: 'point-marker', x: path.p1.x, y: path.p1.y, style: 'pending' });
      if (path.p2) items.push({ kind: 'point-marker', x: path.p2.x, y: path.p2.y, style: 'pending' });
      // REQ 1034 — both centerline clicks show the same snap hints a point
      // or line endpoint does.
      const badges = (at: { x: number; y: number }, hints: string[]) => {
        if (hints.length === 0) return;
        items.push({ kind: 'snap-indicator', x: at.x, y: at.y });
        hints.forEach((label, i) => items.push({ kind: 'inference-badge', x: at.x, y: at.y, label, stackIndex: i }));
      };
      if (!path.p1) {
        const hover = inferHoverOnCurve(sketch.state, cursor);
        if (hover) badges(hover.snapped, hover.hints);
        else this.pushAlignmentPreview(items, sketch.state, cursor);
      } else if (!path.p2) {
        const snapPt = this.snapTargetPoint();
        const inf = snapPt ? null : inferLineEnd(sketch.state, path.p1, cursor, { curveTol: this.sketchCurveTolerance() });
        const end = snapPt ? { x: snapPt.x, y: snapPt.y } : inf!.snapped;
        items.push({ kind: 'line', start: path.p1, end });
        if (snapPt) items.push({ kind: 'snap-indicator', x: end.x, y: end.y });
        else badges(end, inf!.hints ?? (inf!.hint ? [inf!.hint] : []));
      } else {
        // Both centerline points set; preview the shape with the cursor as
        // the width control point. Caps sweep CW so they bulge outward —
        // the same direction addSlotStraight / addSlotTab commit.
        const dx = path.p2.x - path.p1.x, dy = path.p2.y - path.p1.y;
        const len = Math.hypot(dx, dy);
        if (len > 1e-6) {
          const px = -dy / len, py = dx / len;
          const hw = Math.max(0.5, Math.abs(px * (cursor.x - path.p1.x) + py * (cursor.y - path.p1.y)));
          const ox = px * hw, oy = py * hw;
          const a1 = { x: path.p1.x + ox, y: path.p1.y + oy };
          const a2 = { x: path.p1.x - ox, y: path.p1.y - oy };
          const b1 = { x: path.p2.x + ox, y: path.p2.y + oy };
          const b2 = { x: path.p2.x - ox, y: path.p2.y - oy };
          items.push({ kind: 'line', start: a1, end: b1 });
          items.push({ kind: 'line', start: b2, end: a2 });
          items.push({ kind: 'line', start: path.p1, end: path.p2 });
          if (tool === 'slot-tab') items.push({ kind: 'line', start: b1, end: b2 });
          else items.push({ kind: 'arc', center: path.p2, start: b1, end: b2, radius: hw, ccw: false });
          items.push({ kind: 'arc', center: path.p1, start: a2, end: a1, radius: hw, ccw: false });
        }
      }
      return items;
    }
    if (tool === 'circle-3pt' || tool === 'arc-3pt') {
      const pts = tool === 'circle-3pt' ? editor.draftCircle3() : editor.draftArc3();
      for (const p of pts) items.push({ kind: 'point-marker', x: p.x, y: p.y, style: 'pending' });
      return items;
    }
    if (tool === 'ellipse') {
      const draft = editor.draftEllipse();
      if (draft.center) items.push({ kind: 'point-marker', x: draft.center.x, y: draft.center.y, style: 'pending' });
      if (draft.majorEnd) items.push({ kind: 'point-marker', x: draft.majorEnd.x, y: draft.majorEnd.y, style: 'pending' });
      if (draft.center && !draft.majorEnd) {
        // Cursor preview during 2nd click: a circle of the candidate major
        // radius, since the minor axis isn't defined yet.
        const radius = Math.hypot(cursor.x - draft.center.x, cursor.y - draft.center.y);
        if (radius > 0.1) items.push({ kind: 'circle', center: draft.center, radius });
      }
      return items;
    }
    if (tool === 'spline') {
      const pts = editor.draftSpline();
      for (const p of pts) items.push({ kind: 'point-marker', x: p.x, y: p.y, style: 'pending' });
      // Connect committed control points with construction lines so the user
      // can see the order. Cursor segment shows where the next click will go.
      for (let i = 1; i < pts.length; i++) {
        items.push({ kind: 'line', start: pts[i - 1], end: pts[i] });
      }
      if (pts.length > 0) {
        items.push({ kind: 'line', start: pts[pts.length - 1], end: cursor });
      }
      return items;
    }

    if (tool === 'point') {
      // Standalone point tool: only the H/V alignment hint applies (a single
      // point has no rubber-band geometry of its own).
      this.pushAlignmentPreview(items, sketch.state, cursor);
    } else if (tool === 'line') {
      const startId = editor.draftLineStart();
      if (startId) {
        const startEntity = sketch.state.entities.find(e => e.id === startId);
        if (startEntity?.kind === 'point') {
          const startP = { x: startEntity.x, y: startEntity.y };
          // Armed-ref H/V alignment (origin / hovered point) takes precedence
          // over inferLineEnd's orient-to-start, mirroring the commit path in
          // handleLineClick so the preview matches what gets created.
          const align = inferAlignment(sketch.state, cursor, editor.armedRefs(), { tol: this.sketchPointTolerance() });
          if (align.refs.length) {
            items.push({ kind: 'line', start: startP, end: align.snapped });
            this.pushAlignmentPreview(items, sketch.state, cursor);
            return items;
          }
          // Review B-preview-mismatch: a POINT snap wins over inference on
          // commit (coincident-to-point, no H/V) — so when the cursor is
          // snapped onto an existing point, draw the rubber line straight to
          // it and show NO orthogonality badges. Previously the preview drew
          // the line to the H/V position with a "horizontal" badge while the
          // click committed coincident-only to the point — two contradictory
          // indicators.
          const snapPt = this.snapTargetPoint();
          if (snapPt) {
            items.push({ kind: 'line', start: startP, end: { x: snapPt.x, y: snapPt.y } });
            items.push({ kind: 'snap-indicator', x: snapPt.x, y: snapPt.y });
            return items;
          }
          // Apply inference so the live preview shows the same horizontal/
          // vertical/on-line snap the user will get on click commit. Adds an
          // extension indicator (snap-indicator ring) at the snapped point
          // when an inference fired so the user can see why the line locked.
          // Review B6: same zoom-adaptive curve ruler as the picker/commit.
          const inf = inferLineEnd(
            sketch.state,
            startP,
            cursor,
            { curveTol: this.sketchCurveTolerance() },
          );
          items.push({ kind: 'line', start: startP, end: inf.snapped });
          // Stack every applicable relation as its own badge — a
          // hover on a vertical converted line produces ['on line',
          // 'vertical'], for example. Falls back to the single
          // `hint` field for older callers.
          const hints = inf.hints && inf.hints.length > 0
            ? inf.hints
            : (inf.hint ? [inf.hint] : []);
          if (hints.length > 0) {
            items.push({ kind: 'snap-indicator', x: inf.snapped.x, y: inf.snapped.y });
            for (let i = 0; i < hints.length; i++) {
              items.push({
                kind: 'inference-badge',
                x: inf.snapped.x,
                y: inf.snapped.y,
                label: hints[i],
                stackIndex: i,
              });
            }
          }
          // Polar / alignment guides: dashed rays the inference engine
          // emits so the user can see what their cursor lined up with.
          if (inf.guides) {
            for (const g of inf.guides) {
              items.push({ kind: 'alignment-guide', start: g.from, end: g.to });
            }
          }
        }
      } else {
        // No first click yet — show the SW-style "on line" / "on arc" /
        // "on circle" badge when hovering over a curve (sketched or
        // converted) so the user knows where a click would land + that
        // a coincident-on-curve will be added on commit.
        const hover = inferHoverOnCurve(sketch.state, cursor);
        if (hover) {
          items.push({ kind: 'snap-indicator', x: hover.snapped.x, y: hover.snapped.y });
          // Stack each hint as its own badge so the user sees every
          // relation that fires (e.g. 'on line' + 'vertical' for a
          // vertical converted edge). Offset each row by ~2 sketch
          // units; CSS pixel-locked rendering makes this look like a
          // small column of pills.
          for (let i = 0; i < hover.hints.length; i++) {
            items.push({
              kind: 'inference-badge',
              x: hover.snapped.x,
              y: hover.snapped.y,
              label: hover.hints[i],
              stackIndex: i,
            });
          }
        } else {
          // Open space: H/V alignment hint to an armed reference.
          this.pushAlignmentPreview(items, sketch.state, cursor);
        }
      }
    } else if (tool === 'circle') {
      const center = editor.draftCircleCenter();
      // REQ 1032 — a repeat run ghosts its copy (or boss pair) at the cursor.
      const repeatRadii = editor.circleMode() !== 'single'
        ? (editor.circleRepeat() ?? []).map(id => sketch.state.entities.find(e => e.id === id))
            .flatMap(e => (e?.kind === 'circle' ? [e.radius] : []))
        : [];
      if (!center && repeatRadii.length > 0) {
        // Same snaps as a first click — the ghost sits where the center will.
        const hover = inferHoverOnCurve(sketch.state, cursor);
        let at = cursor;
        if (hover) {
          at = hover.snapped;
          items.push({ kind: 'snap-indicator', x: at.x, y: at.y });
          hover.hints.forEach((label, i) => items.push({ kind: 'inference-badge', x: at.x, y: at.y, label, stackIndex: i }));
        } else {
          at = this.pushAlignmentPreview(items, sketch.state, cursor) ?? cursor;
        }
        items.push({ kind: 'point-marker', x: at.x, y: at.y, style: 'pending' });
        for (const radius of repeatRadii) items.push({ kind: 'circle', center: at, radius });
      } else if (center) {
        items.push({ kind: 'point-marker', x: center.x, y: center.y, style: 'pending' });
        const inner = editor.draftBossInnerRadius();
        if (inner !== null) items.push({ kind: 'circle', center, radius: inner });
        const radius = Math.hypot(cursor.x - center.x, cursor.y - center.y);
        if (radius > 0.1) items.push({ kind: 'circle', center, radius });
      } else {
        // Pre-first-click: "on line/arc/circle" badge when hovering
        // over a curve so the user knows the center will be coincident.
        const hover = inferHoverOnCurve(sketch.state, cursor);
        if (hover) {
          items.push({ kind: 'snap-indicator', x: hover.snapped.x, y: hover.snapped.y });
          // Stack each hint as its own badge so the user sees every
          // relation that fires (e.g. 'on line' + 'vertical' for a
          // vertical converted edge). Offset each row by ~2 sketch
          // units; CSS pixel-locked rendering makes this look like a
          // small column of pills.
          for (let i = 0; i < hover.hints.length; i++) {
            items.push({
              kind: 'inference-badge',
              x: hover.snapped.x,
              y: hover.snapped.y,
              label: hover.hints[i],
              stackIndex: i,
            });
          }
        } else {
          // Open space: H/V alignment hint for the circle center.
          this.pushAlignmentPreview(items, sketch.state, cursor);
        }
      }
    } else if (tool === 'arc') {
      const center = editor.draftArcCenter();
      const start = editor.draftArcStart();
      if (center) items.push({ kind: 'point-marker', x: center.x, y: center.y, style: 'pending' });
      if (start) items.push({ kind: 'point-marker', x: start.x, y: start.y, style: 'pending' });
      if (!center && !start) {
        // Pre-first-click: same on-curve hint as the line tool.
        const hover = inferHoverOnCurve(sketch.state, cursor);
        if (hover) {
          items.push({ kind: 'snap-indicator', x: hover.snapped.x, y: hover.snapped.y });
          // Stack each hint as its own badge so the user sees every
          // relation that fires (e.g. 'on line' + 'vertical' for a
          // vertical converted edge). Offset each row by ~2 sketch
          // units; CSS pixel-locked rendering makes this look like a
          // small column of pills.
          for (let i = 0; i < hover.hints.length; i++) {
            items.push({
              kind: 'inference-badge',
              x: hover.snapped.x,
              y: hover.snapped.y,
              label: hover.hints[i],
              stackIndex: i,
            });
          }
        } else {
          // Open space: H/V alignment hint for the arc center.
          this.pushAlignmentPreview(items, sketch.state, cursor);
        }
      }
      if (center && start) {
        const radius = Math.hypot(start.x - center.x, start.y - center.y);
        if (radius > 0.1) {
          // Project the cursor onto the circle so the preview arc end stays at
          // the same radius as start — matches what handleArcClick commits.
          const dx = cursor.x - center.x;
          const dy = cursor.y - center.y;
          const len = Math.hypot(dx, dy);
          const end = len > 1e-9
            ? { x: center.x + radius * dx / len, y: center.y + radius * dy / len }
            : { x: center.x + radius, y: center.y };
          const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
          const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
          let delta = endAngle - startAngle;
          while (delta <= -Math.PI) delta += 2 * Math.PI;
          while (delta > Math.PI) delta -= 2 * Math.PI;
          const ccw = delta >= 0;
          items.push({ kind: 'arc', center, start: { x: start.x, y: start.y }, end, radius, ccw });
        }
      }
    }
    // Trim / Extend hover: red preview of the segment that the click would
    // affect. Computed by the editor (it owns the pick tolerance + state).
    const editHover = editor.editHoverPreview(cursor);
    if (editHover) items.push(editHover);

    // Fillet preview — one arc per queued corner showing what OK will
    // produce with the current radius. Dispatches on the incident
    // curve kinds so line+arc corners (and arc+line) also show their
    // fillet preview, matching the line+line case.
    if (tool === 'fillet') {
      const r = editor.filletRadius() ?? 5;
      for (const cornerId of editor.filletCorners()) {
        const curves = editor.curvesIncidentTo(sketch.state, cornerId);
        if (curves.length !== 2) continue;
        const [c1, c2] = curves;
        let arcCenter: { x: number; y: number } | null = null;
        let arcStart:  { x: number; y: number } | null = null;
        let arcEnd:    { x: number; y: number } | null = null;
        let ccw = false;
        if (c1.kind === 'line' && c2.kind === 'line') {
          const geom = computeFilletGeometry(sketch.state, c1.id, c2.id, r);
          if (!geom) continue;
          arcCenter = geom.C; arcStart = geom.T1; arcEnd = geom.T2; ccw = geom.ccw;
        } else if (c1.kind === 'line' && c2.kind === 'arc') {
          const geom = computeFilletLineArcGeometry(sketch.state, c1.id, c2.id, r);
          if (!geom) continue;
          arcCenter = geom.C_F; arcStart = geom.T_line; arcEnd = geom.T_arc; ccw = geom.ccw;
        } else if (c1.kind === 'arc' && c2.kind === 'line') {
          const geom = computeFilletLineArcGeometry(sketch.state, c2.id, c1.id, r);
          if (!geom) continue;
          arcCenter = geom.C_F; arcStart = geom.T_line; arcEnd = geom.T_arc; ccw = geom.ccw;
        } else {
          continue;  // arc+arc not yet supported
        }
        items.push({
          kind: 'arc',
          center: arcCenter, start: arcStart, end: arcEnd,
          radius: r, ccw,
        });
        items.push({ kind: 'point-marker', x: arcStart.x, y: arcStart.y, style: 'pending' });
        items.push({ kind: 'point-marker', x: arcEnd.x,   y: arcEnd.y,   style: 'pending' });
      }
    }
    // Chamfer preview — one cut line per queued corner.
    if (tool === 'chamfer') {
      const mode = editor.currentChamferMode();
      for (const cornerId of editor.chamferCorners()) {
        const lines = editor.linesIncidentTo(sketch.state, cornerId);
        if (lines.length !== 2) continue;
        const geom = computeChamferGeometry(sketch.state, lines[0].id, lines[1].id, mode);
        if (!geom) continue;
        items.push({ kind: 'line', start: geom.T1, end: geom.T2 });
        items.push({ kind: 'point-marker', x: geom.T1.x, y: geom.T1.y, style: 'pending' });
        items.push({ kind: 'point-marker', x: geom.T2.x, y: geom.T2.y, style: 'pending' });
      }
    }
    return items;
  });

  trackIndex(_idx: number, i: number): number { return i; }

  /** Fillet sidebar reads the corner set as a sorted array so the *ngFor
   * has stable ordering across signal updates. */
  filletCornersArray = computed<string[]>(() => {
    const editor = this.sketchEditorRef();
    if (!editor) return [];
    return [...editor.filletCorners()].sort();
  });
  chamferCornersArray = computed<string[]>(() => {
    const editor = this.sketchEditorRef();
    if (!editor) return [];
    return [...editor.chamferCorners()].sort();
  });
  /** Rows for the standard selection list — Fillet/Chamfer corner queues. */
  filletCornerRows = computed<SelectionRow[]>(() =>
    this.filletCornersArray().map(id => ({ id, label: 'Corner', detail: this.cornerCoordsLabel(id), icon: 'radio_button_checked' })));
  chamferCornerRows = computed<SelectionRow[]>(() =>
    this.chamferCornersArray().map(id => ({ id, label: 'Corner', detail: this.cornerCoordsLabel(id), icon: 'radio_button_checked' })));
  /** Rows for the Mirror tool's entity queue + single axis slot. */
  mirrorEntityRows = computed<SelectionRow[]>(() => {
    const ed = this.sketchEditorRef();
    if (!ed) return [];
    return ed.mirrorEntitiesToShow().map(e => ({
      id: e.id, label: ed.entityShortLabel(e), detail: ed.entityShortDescription(e), icon: ed.entityIcon(e),
    }));
  });
  mirrorAxisRows = computed<SelectionRow[]>(() => {
    const ed = this.sketchEditorRef();
    const axis = ed?.mirrorAxisEntity();
    if (!ed || !axis) return [];
    return [{ id: axis.id, label: ed.entityShortLabel(axis), detail: ed.entityShortDescription(axis), icon: ed.entityIcon(axis) }];
  });
  /** Sorted ids of the curves queued for the Offset batch. Drives
   * the sidebar's entity list — same pattern as filletCornersArray. */
  offsetSelectionsArray = computed<string[]>(() => {
    const editor = this.sketchEditorRef();
    if (!editor) return [];
    return [...editor.offsetSelections().keys()].sort();
  });

  /** Friendly "Line", "Circle", or "Arc" label for an offset-queue
   * row based on the entity's kind. */
  offsetCurveLabel(id: string): string {
    const sid = this.activeSketchId();
    if (!sid) return 'Curve';
    const sketch = this.doc().sketches[sid];
    if (!sketch) return 'Curve';
    const e = sketch.state.entities.find(en => en.id === id);
    if (!e) return 'Curve';
    if (e.kind === 'line') return 'Line';
    if (e.kind === 'circle') return 'Circle';
    if (e.kind === 'arc') return 'Arc';
    return 'Curve';
  }

  /** Maps an offset-queue entity to a Material font icon for the standard
   * selection list (mirrors the kind→icon mapping the Mirror tool uses). */
  offsetCurveIcon(id: string): string {
    const sid = this.activeSketchId();
    const e = sid ? this.doc().sketches[sid]?.state.entities.find(en => en.id === id) : null;
    if (e?.kind === 'circle') return 'circle';
    if (e?.kind === 'arc') return 'roundabout_right';
    return 'show_chart';
  }

  /** Rows for the Offset tool's curve queue. Each row carries a per-row
   * "flip side" action (the standard list's secondary action button). */
  offsetCurveRows = computed<SelectionRow[]>(() =>
    this.offsetSelectionsArray().map(id => ({
      id,
      label: this.offsetCurveLabel(id),
      detail: id,
      icon: this.offsetCurveIcon(id),
      action: { icon: 'swap_horiz', tooltip: 'Flip this curve to the opposite side' },
    })));

  /** Clear-all for the Offset queue (templates can't call `new Map()`). */
  clearOffsetSelections() { this.sketchEditorRef()?.offsetSelections.set(new Map()); }

  /** Render "(x, y)" for a corner point id, looking up the current sketch
   * state. One-decimal precision matches the cursor readout in the
   * sketch-editor's status bar. */
  cornerCoordsLabel(pointId: string): string {
    const sid = this.activeSketchId();
    if (!sid) return '';
    const sketch = this.doc().sketches[sid];
    if (!sketch) return '';
    const pt = findPt(sketch.state, pointId);
    if (!pt) return pointId.slice(0, 8);
    const round = (n: number) => Math.round(n * 10) / 10;
    return `(${round(pt.x)}, ${round(pt.y)})`;
  }

  onSketchAction() {
    if (this.readonly()) return;
    this.pendingExtrude.set(false);
    // REQ 911 — assembly skeleton sketches host on assembly datum planes
    // only; skip the picked-face shortcut (component faces move with mates).
    if (this.assemblyMode()) { this.setMode('pick-plane'); return; }
    // REQ 625 — if a flat face is currently picked, sketch on it directly.
    // Otherwise fall through to pick-plane mode where the user clicks a datum
    // (or flat face) in the viewer to host the new sketch.
    const faceId = this.lastPickedFaceId();
    if (faceId) {
      const plane = this.faceToPlane(faceId);
      if (plane) {
        this.startSketchOnFace(faceId, plane);
        return;
      }
    }
    this.setMode('pick-plane');
  }

  // REQ 625 / REQ 627 — derive a Plane3 from a flat face's tessellated mesh.
  // The sketch origin is the projection of the world origin (0,0,0) onto the
  // face plane, so the sketch's 2D (0,0) lines up with the part origin
  // wherever the face happens to live in space. xAxis is a world axis
  // projected onto the plane (prefers +X, falls back to +Y or +Z if degenerate)
  // so the sketch basis stays familiar regardless of which face was picked.
  // Returns null for curved faces or when the face geometry isn't found.
  private faceToPlane(faceId: string): import('../../../cad/lib/types').Plane3 | null {
    const g = this.geometry();
    if (!g) return null;
    const face = g.faces.find(f => f.faceId === faceId);
    if (!face || face.isFlat !== true || face.positions.length < 9) return null;
    const samplePoint: [number, number, number] = [face.positions[0], face.positions[1], face.positions[2]];
    const n: [number, number, number] = [face.normals[0], face.normals[1], face.normals[2]];
    // Project (0,0,0) onto the plane through samplePoint with normal n.
    //   p_proj = p - ((p - sample) · n) * n
    //   for p = 0: p_proj = (sample · n) * n
    const dSample = samplePoint[0] * n[0] + samplePoint[1] * n[1] + samplePoint[2] * n[2];
    const origin: [number, number, number] = [dSample * n[0], dSample * n[1], dSample * n[2]];
    // Pick xAxis = world axis with the largest in-plane component.
    const candidates: Array<[number, number, number]> = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    let bestX: [number, number, number] = [0, 0, 0];
    let bestLen = 0;
    for (const c of candidates) {
      const d = c[0] * n[0] + c[1] * n[1] + c[2] * n[2];
      const x: [number, number, number] = [c[0] - d * n[0], c[1] - d * n[1], c[2] - d * n[2]];
      const len = Math.hypot(x[0], x[1], x[2]);
      if (len > bestLen) { bestLen = len; bestX = x; }
    }
    if (bestLen < 1e-6) return null;
    bestX[0] /= bestLen; bestX[1] /= bestLen; bestX[2] /= bestLen;
    const yAxis: [number, number, number] = [
      n[1] * bestX[2] - n[2] * bestX[1],
      n[2] * bestX[0] - n[0] * bestX[2],
      n[0] * bestX[1] - n[1] * bestX[0],
    ];
    return { origin, xAxis: bestX, yAxis, normal: n };
  }

  /** createdAt to place a NEW item at the rollback point, or null when not
   * rolled back (append at the end as usual). The midpoint between the feature
   * just before the bar and the feature at it keeps createdAt order == array
   * order — the invariant the tree display + rollback bar both rely on. */
  private _rollbackInsertCreatedAt(): number | null {
    const cutoff = this.rollbackBeforeIndex();
    const feats = this.featureTree().features;
    if (cutoff === null || cutoff >= feats.length) return null;
    const before = cutoff > 0 ? (feats[cutoff - 1].createdAt ?? cutoff) : 0;
    const at = feats[cutoff].createdAt ?? (cutoff + 1);
    return (before + at) / 2;
  }

  /** Commit a freshly-built feature into the tree honoring the rollback bar
   * (feature 1): when rolled back, the feature lands AT the bar — both in the
   * features array (regen order) and via createdAt (display order) — and the
   * bar advances past it so the new feature is active and visible. Otherwise it
   * appends. Spreads `...tree` so configurations / defaultUnit / etc. survive. */
  private _commitNewFeature(
    tree: import('../../../cad/lib/types').FeatureTree,
    feature: import('../../../cad/lib/types').Feature,
    seq: number,
  ): import('../../../cad/lib/types').FeatureTree {
    const cutoff = this.rollbackBeforeIndex();
    if (cutoff === null || cutoff >= tree.features.length) {
      return { ...tree, features: [...tree.features, feature], nextFeatureSeq: seq + 1 };
    }
    const before = cutoff > 0 ? (tree.features[cutoff - 1].createdAt ?? cutoff) : 0;
    const at = tree.features[cutoff].createdAt ?? (cutoff + 1);
    const stamped = { ...feature, createdAt: (before + at) / 2 } as import('../../../cad/lib/types').Feature;
    const features = [...tree.features.slice(0, cutoff), stamped, ...tree.features.slice(cutoff)];
    this._rollbackSketchAnchorCa.set(null);    // bar now anchors to the new feature
    this.rollbackBeforeIndex.set(cutoff + 1);  // new feature is now active
    return { ...tree, features, nextFeatureSeq: seq + 1 };
  }

  /** addFeature, placed at the rollback bar when rolled back (extrude,
   * revolve, sweep, loft build through addFeature). */
  private _addFeatureAtRollback(
    tree: import('../../../cad/lib/types').FeatureTree,
    base: Parameters<typeof addFeature>[1],
  ): { tree: import('../../../cad/lib/types').FeatureTree; id: string } {
    const added = addFeature(tree, base);
    const feature = added.features[added.features.length - 1];
    return { tree: this._commitNewFeature(tree, feature, tree.nextFeatureSeq), id: feature.id };
  }

  /** After createSketch, if the rollback bar is active, re-stamp the new
   * sketch's createdAt so it appears AT the bar in the tree (display = createdAt
   * order). A sketch isn't in the features array, so the bar position is
   * unchanged — only its display slot. Returns the (possibly patched) doc. */
  private _placeSketchAtRollback(
    doc: import('../../../cad/lib/types').SketchDocument,
    sketchId: string,
  ): import('../../../cad/lib/types').SketchDocument {
    const at = this._rollbackInsertCreatedAt();
    if (at === null) return doc;
    const s = doc.sketches[sketchId];
    if (!s) return doc;
    return { ...doc, sketches: { ...doc.sketches, [sketchId]: { ...s, createdAt: at } } };
  }

  private startSketchOnFace(faceId: string, plane: import('../../../cad/lib/types').Plane3) {
    // Store the canonical plane (the face's outward normal) — not a
    // view-dependent flip — so the same face always opens the same side. The
    // viewer orients normal-to from the +normal side (gravity-aligned up).
    const { doc, sketchId } = createSketch(this.doc(), `face:${faceId}`, plane, this.geometry()?.topology ?? null);
    this.doc.set(this._placeSketchAtRollback(doc, sketchId));
    this.activeSketchId.set(sketchId);
    this.setMode('idle');
    this.lastPickedFaceId.set(null);
    this.selectedFeatures.set(new Set());
    this.save();
  }

  onExtrudeAction() {
    if (this.readonly()) return;
    // Shortcut: if the user has exactly one sketch already selected in the
    // tree, jump straight into the Extrude sidebar for it. Skips the
    // "click a sketch / datum" pick step entirely.
    const selected = this.selectedSketches();
    if (selected.size === 1) {
      const sid = [...selected][0];
      this.openExtrudeDialog(sid);
      return;
    }
    this.setMode('pick-extrude-target');
  }

  // Selection from viewer click → routed through mode.
  onSelectionChange(id: string | null) { this.handleSelection(id); }

  private handleSelection(id: string | null) {
    this.selected.set(id);
    const m = this.mode();
    if (id === null) return;

    if (this.assemblyMode() && id.startsWith('datum:') && this._asmPatternDatumPick(id.slice('datum:'.length))) return;
    // REQ 999 — the assembly's own origin datums are mate references while picking.
    if (this.assemblyMode() && this.asm.facePickActive() && id.startsWith('datum:')) {
      const datumId = id.slice('datum:'.length);
      if (ORIGIN_DATUM_DESCRIPTORS.some(d => d.id === datumId)) { this.asm.onFacePicked(`${ASSEMBLY_REF_ID}::${datumId}`); return; }
      const csys = this._csysMateRef(datumId);
      if (csys) { this.asm.onFacePicked(csys); return; }
    }
    if (this.assemblyMode() && this.datumPointSidebar() && id.startsWith('datum:')) {
      if (this.addDatumPointDatumPick(id.slice('datum:'.length))) return;
    }
    if (id.startsWith('datum:') && this._routeDatumToPickBox(id.slice('datum:'.length))) return;
    // Datum Plane sidebar: a click on an existing datum (origin or
    // user) becomes a plane-ref pick for the active method's slot.
    if (this.datumPlaneSidebar() && id.startsWith('datum:')) {
      const datumId = id.substring('datum:'.length);
      if (this.addDatumPlaneDatumPick(datumId)) return;
    }
    // REQ 907 — datum plane clicked in the viewer while dimensioning a
    // sketch: same projection-as-reference flow as the tree pick.
    if (id.startsWith('datum:') && this.activeSketchId()
        && this.sketchEditorRef()?.tool() === 'smart-dim') {
      if (this.addDatumDimensionReference(id.substring('datum:'.length))) return;
    }
    // REQ 920 — new-child-part origin from an assembly datum: the datum
    // plane's origin (assembly origin planes → [0,0,0]; skeleton planes →
    // their computed origin). The origin point datum maps to [0,0,0].
    if (m === 'pick-child-origin' && id.startsWith('datum:')) {
      const datumId = id.substring('datum:'.length);
      if (datumId === 'origin') { this.openNewChildPartDialog([0, 0, 0], null, null, { originDatum: true }); return; }
      if (this.assemblyMode() && this._childOriginAtPoint(datumId.split(':')[0])) return;
      const plane = this._resolveDatumPlane(id);
      if (plane) { this.openNewChildPartDialog(plane.origin as [number, number, number]); return; }
      this.errors.showError('Pick a face point or a datum plane for the new part’s origin');
      return;
    }
    if (m === 'pick-plane') {
      if (id.startsWith('datum:')) { this.startSketchOnDatum(id); return; }
      // REQ 625: pick-plane also accepts a flat face — sketch on it.
      const plane = this.faceToPlane(id);
      if (plane) { this.startSketchOnFace(id, plane); return; }
    }
    if (m === 'pick-sketch-host') {
      const sid = this._sketchHostTarget();
      if (!sid) { this.setMode('idle'); return; }
      if (id.startsWith('datum:')) {
        const plane = this._resolveDatumPlane(id);
        if (plane) { this.changeSketchHost(sid, id, plane); this.setMode('idle'); this._sketchHostTarget.set(null); }
        return;
      }
      const plane = this.faceToPlane(id);
      if (plane) { this.changeSketchHost(sid, `face:${id}`, plane); this.setMode('idle'); this._sketchHostTarget.set(null); }
      else this.errors.showError('Pick a flat face or a datum plane to host the sketch.');
      return;
    }
    if (m === 'pick-extrude-target' && id.startsWith('datum:')) {
      this.pendingExtrude.set(true);
      this.startSketchOnDatum(id);
      return;
    }
  }

  onTreeSketchSelected(sketchId: string) {
    if (this.sketchPickSlot()) { this.onSlotSketchPicked(sketchId); return; }
    const m = this.mode();
    if (m === 'pick-extrude-target') { this.openExtrudeDialog(sketchId); return; }
    if (m === 'pick-cut-extrude-target') { this.openExtrudeDialog(sketchId, 'cutExtrude'); return; }
    if (m === 'pick-revolve-target') { this.openRevolveDialog(sketchId, 'revolve'); return; }
    if (m === 'pick-cut-revolve-target') { this.openRevolveDialog(sketchId, 'cutRevolve'); return; }
  }

  // Single-click on a sketch row in normal mode selects (highlights) it.
  // Edit / Delete / Hide live on the right-click context menu. Selecting
  // a sketch clears any feature selection so the two selection modes don't
  // conflict; shift/ctrl extend the selection within sketches.
  onTreeSketchSelect(ev: SketchSelectEvent) {
    // Selecting in the tree supersedes a transient 3D face pick — clear it.
    if (this.selected() !== null) this.selected.set(null);
    this.applyTreeSelection('sketch', ev.sketchId, ev.shiftKey, ev.ctrlKey);
  }

  // Single-click on an origin datum row (point / axis / plane) selects it,
  // unified into the same feature-tree selection model (shift range, ctrl toggle).
  onTreeDatumSelect(ev: { datumId: string; shiftKey: boolean; ctrlKey: boolean }) {
    // Picking a sketch plane: an origin plane row hosts the sketch.
    if (this.mode() === 'pick-plane' && this._pickSketchPlaneFromTree(ev.datumId)) return;
    // REQ 907 — with a sketch open and the dimension tool armed, a datum
    // plane pick from the tree becomes a dimension reference: project the
    // plane into the sketch as a pinned construction line and select it.
    if (this.activeSketchId() && this.sketchEditorRef()?.tool() === 'smart-dim') {
      if (this.addDatumDimensionReference(ev.datumId, true)) return;
    }
    if (this._routeDatumToPickBox(ev.datumId)) return;
    if (this.selected() !== null) this.selected.set(null);
    this.applyTreeSelection('datum', ev.datumId, ev.shiftKey, ev.ctrlKey);
  }

  /** A datum plane clicked in the feature tree while picking a sketch plane
   * starts the sketch on it (same path as clicking it in the viewer). */
  private _pickSketchPlaneFromTree(datumId: string): boolean {
    if (!this._resolveDatumPlane(`datum:${datumId}`)) return false;
    this.startSketchOnDatum(`datum:${datumId}`);
    return true;
  }

  /** REQ 907 — select a datum PLANE or AXIS as the pending dimension
   * reference. The datum is already a live edge candidate (see
   * _datumCandidates) so the dim references it DIRECTLY — no construction
   * geometry is added to the sketch. Returns true when the pick was
   * consumed; false when the datum can't serve as a reference.
   *
   * `explicit` = the user deliberately picked the datum by name (feature
   * tree row). Only then do unusable orientations (parallel plane /
   * perpendicular axis) show the explanatory error. A VIEWER click is
   * implicit — a datum plane is a huge translucent quad the cursor is
   * often over while simply PLACING a dimension, so an unusable datum
   * must not consume the click (return false → the click falls through
   * to normal sketch handling / placement). */
  private addDatumDimensionReference(datumId: string, explicit = false): boolean {
    const sid = this.activeSketchId();
    if (!sid) return false;
    const label = datumId.replace(/_/g, ' ');
    const hasCandidate = this.activeSketchCandidates()
      .some(c => c.id === `cand-e-datum:${datumId}`);
    if (hasCandidate) {
      this.sketchEditorRef()?.toggleExternalEdge(`datum:${datumId}`);
      return true;
    }
    if (!explicit) return false;  // unusable datum — let the click pass through
    if (this._resolveDatumPlane(`datum:${datumId}`)) {
      this.errors.showError(
        `${label} is parallel to the sketch plane — it can't be dimensioned against from this sketch.`,
      );
      return true;
    }
    if (this._resolveDatumAxis(datumId)) {
      this.errors.showError(
        `${label} is perpendicular to the sketch plane — its projection is a point, not a line.`,
      );
      return true;
    }
    return false; // origin point — not referenceable as a line
  }

  /** Resolve a datum AXIS (built-in origin axes or a user Datum Axis
   * feature) to its 3D line. Null for non-axis datums. */
  private _resolveDatumAxis(datumId: string): { origin: [number, number, number]; direction: [number, number, number] } | null {
    if (datumId === 'x_axis') return { origin: [0, 0, 0], direction: [1, 0, 0] };
    if (datumId === 'y_axis') return { origin: [0, 0, 0], direction: [0, 1, 0] };
    if (datumId === 'z_axis') return { origin: [0, 0, 0], direction: [0, 0, 1] };
    const d = this.geometry()?.datums.find(x => x.id === datumId && x.kind === 'axis');
    if (!d) return null;
    const sidecar = (d as { axis?: { origin: [number, number, number]; direction: [number, number, number] } }).axis;
    if (sidecar) return sidecar;
    return d.direction ? { origin: [0, 0, 0], direction: d.direction } : null;
  }

  onDatumVisibilityToggled(datumId: string) {
    const tree = this.featureTree();
    const newFeatures = tree.features.map(f => {
      if (f.type !== 'origin') return f;
      const vis = { ...defaultDatumVisibility(), ...(f.visibility ?? {}) };
      if (datumId === 'origin-all') {
        // Origin row toggle: if any datum is shown, hide them all; else show all.
        const next = !Object.keys(vis).some(k => vis[k] !== false);
        for (const k of Object.keys(vis)) vis[k] = next;
      } else {
        vis[datumId] = !(vis[datumId] !== false);
      }
      return { ...f, visibility: vis };
    });
    this.featureTree.set({ ...tree, features: newFeatures });
    // Datum visibility is a view preference, not geometry — allow toggling even
    // on a locked (not-checked-out) part; just don't persist when locked. Save
    // with skipRegen: the datum overlay updates via the fast-path effect
    // (REQ 700), so the save MUST NOT fire its end-of-save regenerate('save').
    // Applies to the per-datum eyes and the Origin-row "toggle all" case.
    if (!this.readonly()) this.save({ skipRegen: true });
  }

  /** Resolve a `datum:<id>` to its Plane3 — origin datum or a user datum plane
   * from the current geometry. Null when the id isn't a plane datum. */
  /** Datum elements for the CURRENT mode — the assembly's composed datums
   * (origin + skeleton datum features + component datums) in assembly mode,
   * else the part geometry's. REQ 911/912. */
  private hostDatums(): import('../../../cad/lib/types').DatumElement[] {
    return this.assemblyMode()
      ? (this.asm.geometry()?.datums ?? [])
      : (this.geometry()?.datums ?? []);
  }

  private _resolveDatumPlane(datumFullId: string): import('../../../cad/lib/types').Plane3 | null {
    const datumId = datumFullId.substring('datum:'.length);
    let plane = planeForDatum(datumId);
    if (!plane) {
      const userDatum = this.hostDatums().find(d => d.id === datumId && d.kind === 'plane');
      if (userDatum && (userDatum as { plane?: import('../../../cad/lib/types').Plane3 }).plane) {
        plane = (userDatum as { plane?: import('../../../cad/lib/types').Plane3 }).plane!;
      }
    }
    return plane ?? null;
  }

  /** Re-host an existing sketch on a new face/datum: swap its hostId + plane and
   * re-project the snapping candidates from the new plane. Used by the
   * "Change reference face" tree action and the dangling-host recovery. */
  private changeSketchHost(sketchId: string, hostId: string, plane: import('../../../cad/lib/types').Plane3) {
    const doc = this.doc();
    const sk = doc.sketches[sketchId];
    if (!sk) return;
    const candidates = projectTopologyToCandidates(plane, this.geometry()?.topology ?? null);
    this.doc.set({ ...doc, sketches: { ...doc.sketches, [sketchId]: { ...sk, hostId, plane, candidates } } });
    this.save();
  }

  /** Flip the inspected sketch's plane normal (reference-selection action).
   * Negates the normal AND the in-plane X axis so the basis stays right-handed
   * (xAxis × yAxis === normal). Reverses the Normal-to view side and the
   * default extrude direction out of the sketch. Geometry already drawn mirrors
   * across the sketch's vertical (Y) axis, so this is cleanest on an empty
   * sketch. Re-projects snapping candidates from the flipped plane. */
  flipInspectedSketchNormal() {
    const sid = this.inspectedSketchId();
    if (!sid) return;
    const doc = this.doc();
    const sk = doc.sketches[sid];
    if (!sk) return;
    const p = sk.plane;
    const flipped: Plane3 = {
      origin: p.origin,
      xAxis: [-p.xAxis[0], -p.xAxis[1], -p.xAxis[2]],
      yAxis: p.yAxis,
      normal: [-p.normal[0], -p.normal[1], -p.normal[2]],
    };
    const candidates = projectTopologyToCandidates(flipped, this.geometry()?.topology ?? null);
    this.doc.set({ ...doc, sketches: { ...doc.sketches, [sid]: { ...sk, plane: flipped, candidates } } });
    // Follow the reversed normal immediately (pass the plane directly so we
    // don't wait for the sketchDoc input to propagate to the viewer).
    if (this.activeSketchId() === sid) this.viewerRef()?.orientToPlaneNow(flipped);
    this.save();
  }

  /** Begin re-picking a sketch's reference plane/face (tree action). */
  private _beginChangeSketchHost(sketchId: string) {
    if (this.readonly()) return;
    if (this.activeSketchId() !== null) this.onExitSketch();
    this._sketchHostTarget.set(sketchId);
    this.setMode('pick-sketch-host');
  }

  private startSketchOnDatum(datumFullId: string) {
    const datumId = datumFullId.substring('datum:'.length);
    // REQ 911 — skeleton sketches host only on ASSEMBLY-owned planes (origin
    // planes + assembly datum plane features). A component's own datums move
    // with mate solutions, which would make the skeleton depend on them.
    if (this.assemblyMode() && datumId.startsWith('inst:')) {
      this.errors.showError('Skeleton sketches can only be placed on assembly datum planes — not a component’s datums');
      return;
    }
    // First try the hard-coded origin datums; then look up the picked
    // id in the current geometry's datums array for user-defined
    // planes (REQ 657). User datums carry a `plane` sidecar with the
    // full Plane3 (origin + xAxis + yAxis + normal).
    let plane = planeForDatum(datumId);
    if (!plane) {
      const userDatum = this.hostDatums().find(d => d.id === datumId && d.kind === 'plane');
      if (userDatum && (userDatum as any).plane) plane = (userDatum as any).plane;
    }
    if (!plane) {
      this.errors.showError('Selected host is not a planar surface');
      return;
    }
    // Store the canonical datum plane (fixed normal) — not a view-dependent
    // flip — so the same plane always opens the same orientation and side.
    // Assembly skeletons have no body topology to project as candidates.
    const topo = this.assemblyMode() ? null : (this.geometry()?.topology ?? null);
    const { doc, sketchId } = createSketch(this.doc(), datumFullId, plane, topo);
    this.doc.set(this._placeSketchAtRollback(doc, sketchId));
    this.activeSketchId.set(sketchId);
    this.setMode('idle');
    this.save();
  }

  onSketchChanged(state: SketchState) {
    const sid = this.activeSketchId();
    if (!sid || this.readonly()) return;
    this.doc.set(updateSketchState(this.doc(), sid, state));
    this.save();
  }

  onExitSketch() {
    const sid = this.activeSketchId();
    this.activeSketchId.set(null);
    // Restore the sketch's pre-edit visibility. Skip when the user
    // explicitly toggled visibility during the edit session (we'd
    // overwrite their choice) — heuristic: only restore if the
    // current state matches what we set on enter (visible). If the
    // user manually hid it during edit, that's their preference.
    const snap = this._sketchVisibilityBeforeEdit;
    if (snap && snap.sketchId === sid) {
      const cur = this.doc().sketches[snap.sketchId];
      if (cur && cur.visible !== false && !snap.wasVisible) {
        this.doc.set(setSketchVisibility(this.doc(), snap.sketchId, false));
      }
      this._sketchVisibilityBeforeEdit = null;
    }
    this.save();
    if (sid && this.pendingExtrude()) {
      this.pendingExtrude.set(false);
      this.openExtrudeDialog(sid);
    }
    // Returning from a "New sketch" started inside the Hole Wizard: reopen the
    // wizard (re-arming the points-only filter) and add the sketch's points as
    // hole centers.
    if (this.holeReturnAfterSketch()) {
      this.holeReturnAfterSketch.set(false);
      if (sid) this.ingestSketchPointsAsHoles(sid);
      this.vertexPickMode.set(true);
      this.facePickMode.set(false);
      this.holeSidebar.set({});
    }
  }

  // Called from the sketch toolbar's "Extrude…" shortcut.
  onExtrudeRequested() {
    const sid = this.activeSketchId();
    if (!sid) return;
    this.activeSketchId.set(null);
    this.openExtrudeDialog(sid, 'extrude');
  }

  /** Sketch toolbar "Revolve" shortcut — invoked from inside a sketch.
   * Delegates to openRevolveDialog using the currently-active sketch id. */
  onRevolveRequested() {
    const sid = this.activeSketchId();
    if (!sid) return;
    this.openRevolveDialog(sid, 'revolve');
  }

  /** Features ribbon "Revolve" action. Same shortcut pattern as
   * onExtrudeAction: jump straight into the sidebar when exactly one
   * sketch is selected in the tree, otherwise enter pick-revolve-target
   * mode so the user can pick a sketch from the tree or viewer. */
  onRevolveAction() {
    if (this.readonly()) return;
    const selected = this.selectedSketches();
    if (selected.size === 1) {
      const sid = [...selected][0];
      this.openRevolveDialog(sid, 'revolve');
      return;
    }
    this.setMode('pick-revolve-target');
  }

  /** Features ribbon "Cut Revolve" action. Same flow as onRevolveAction
   * but emits a CutRevolveFeature on commit. Requires an additive body
   * upstream — there's nothing to cut FROM otherwise. */
  onCutRevolveAction() {
    if (this.readonly()) return;
    if (!this.hasAdditiveBody()) {
      this.errors.showError('Cut Revolve needs an existing body to cut from. Add an Extrude, Revolve, or Sweep first.');
      return;
    }
    const selected = this.selectedSketches();
    if (selected.size === 1) {
      const sid = [...selected][0];
      this.openRevolveDialog(sid, 'cutRevolve');
      return;
    }
    this.setMode('pick-cut-revolve-target');
  }

  /** Open the Revolve sidebar for a given sketch. Validates that the
   * sketch has both at least one line (axis candidate) and at least one
   * closed region (profile). Auto-picks the unique construction line as
   * axis when there's exactly one; otherwise leaves axis empty so the
   * user must pick. */
  private openRevolveDialog(sid: string, mode: 'revolve' | 'cutRevolve' = 'revolve') {
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const lines = sketch.state.entities.filter((e): e is import('../../../cad/lib/types').LineEntity => e.kind === 'line');
    if (lines.length === 0) {
      this.errors.showError('Revolve needs a sketched line as the axis. Add a line (preferably a construction line) and try again.');
      return;
    }
    const { regions, errors: regionErrors } = extractRegions(sketch.state, this.textResolver());
    if (regions.length === 0) {
      this.errors.showError(friendlyError(regionErrors[0] || 'no closed loops in sketch'));
      return;
    }
    this.activeSketchId.set(null);
    this.setMode('idle');
    // Auto-pick the single construction line if there's exactly one;
    // otherwise leave null so the user must pick. (Matches SolidWorks
    // which auto-picks the unique centerline.)
    const constructionLines = lines.filter(l => l.construction);
    const autoPick = constructionLines.length === 1 ? constructionLines[0].id : null;
    this.revolveAxisLineId.set(autoPick);
    this.revolveAngle.set(360);
    this.revolveAngleExpression.set(null);
    this.revolveFlipped.set(false);
    this.revolveMerge.set(true);
    this.extrudeSelectedRegions.set(new Set([0]));
    this.extrudeHoveredRegion.set(null);
    this.revolveSidebar.set({ sketchId: sid, regionCount: regions.length, mode });
    // Auto-arm axis-pick mode unless we already auto-picked the unique
    // construction line — same affordance as Mirror's pick-axis stage.
    this.axisPickMode.set(autoPick === null);
  }

  /** Candidates the axis picker lists, construction lines first. Read
   * by the sidebar template via revolveAxisCandidates(). Construction
   * lines sort first (they're the natural axis); within each group lines
   * sort by id for stable order across renders. */
  revolveAxisCandidates(): Array<{ id: string; label: string; construction: boolean }> {
    const ctx = this.revolveSidebar();
    if (!ctx) return [];
    const sketch = this.doc().sketches[ctx.sketchId];
    if (!sketch) return [];
    const lines = sketch.state.entities.filter((e): e is import('../../../cad/lib/types').LineEntity => e.kind === 'line');
    const findPt = (pid: string) => sketch.state.entities.find(e => e.id === pid && e.kind === 'point') as import('../../../cad/lib/types').PointEntity | undefined;
    let nextSeq = 1;
    const out = lines.map(l => {
      const a = findPt(l.startId);
      const b = findPt(l.endId);
      // Human-friendly label: prefer geometry-based ("Vertical at x=5",
      // "Horizontal at y=0", "(0,0) → (10,5)") over the raw id. Falls back
      // to "Line N" when endpoints aren't found.
      let geom: string;
      if (a && b) {
        const fmt = (n: number) => Number.isInteger(n) ? `${n}` : n.toFixed(2);
        const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
        if (dx < 1e-4) geom = `Vertical at x=${fmt(a.x)}`;
        else if (dy < 1e-4) geom = `Horizontal at y=${fmt(a.y)}`;
        else geom = `(${fmt(a.x)}, ${fmt(a.y)}) → (${fmt(b.x)}, ${fmt(b.y)})`;
      } else {
        geom = `Line ${nextSeq++}`;
      }
      const construction = !!(l as { construction?: boolean }).construction;
      return {
        id: l.id,
        label: construction ? `${geom} · construction` : geom,
        construction,
      };
    });
    out.sort((a, b) => Number(b.construction) - Number(a.construction) || a.id.localeCompare(b.id));
    return out;
  }
  trackLineId = (_: number, l: { id: string }) => l.id;

  /** Footer cursor coordinate formatter: 3 decimals, trailing zeros
   * stripped, em-dash when the cursor is off the plane. Used by the
   * sketch-mode HUD readout. */
  formatCursorCoord(n: number | undefined): string {
    if (n === undefined || n === null || !isFinite(n)) return '—';
    return n.toFixed(3).replace(/\.?0+$/, '');
  }

  /** Click on an axis row: select if not selected, otherwise deselect.
   * Lets the user back out of an auto-pick to choose a different line. */
  toggleRevolveAxis(lineId: string) {
    this.revolveAxisLineId.set(this.revolveAxisLineId() === lineId ? null : lineId);
  }

  canCommitRevolve(): boolean {
    if (!this.revolveSidebar()) return false;
    if (!this.scopeValid()) return false;
    if (this.revolveAxisLineId() === null) return false;
    if (this.extrudeSelectedRegions().size === 0) return false;
    const a = this.revolveAngle();
    return isFinite(a) && a > 0 && a <= 360;
  }

  commitRevolveSidebar() {
    const ctx = this.revolveSidebar();
    if (!ctx || !this.canCommitRevolve()) return;
    const axisLineId = this.revolveAxisLineId()!;
    const angle = this.revolveAngle();
    const flipped = this.revolveFlipped();
    const regionIndices = this._liveRegionIndices(ctx.sketchId);
    const merge = ctx.mode === 'revolve' ? this.revolveMerge() : undefined;
    const bodyIds = this._scopeBodyIds();
    this.revolveSidebar.set(null);
    this.extrudeHoveredRegion.set(null);
    this.axisPickMode.set(false);
    this.setMode('idle');
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<import('../../../cad/lib/types').RevolveFeature>(
        this.featureTree(), ctx.editingFeatureId,
        { axisLineId, angle, flipped, regionIndices, bodyIds, ...(merge === undefined ? {} : { merge }) },
      ));
      this._writeRevolveEquations(ctx.editingFeatureId);
      this.save();
    } else {
      const base = ctx.mode === 'cutRevolve'
        ? { type: 'cutRevolve' as const, sketchId: ctx.sketchId, axisLineId, angle, flipped, regionIndices, ...(bodyIds ? { bodyIds } : {}) }
        : { type: 'revolve' as const, sketchId: ctx.sketchId, axisLineId, angle, flipped, regionIndices, ...(merge === false ? { merge } : {}), ...(bodyIds ? { bodyIds } : {}) };
      const { tree: nextTree, id: newFeatureId } = this._addFeatureAtRollback(this.featureTree(), base);
      this.featureTree.set(nextTree);
      this._writeRevolveEquations(newFeatureId);
      // Auto-hide the source sketch after the revolve commits, same as
      // Extrude / Cut. Users can re-show via the tree visibility toggle.
      this.doc.set(setSketchVisibility(this.doc(), ctx.sketchId, false));
      this.save();
    }
  }

  cancelRevolveSidebar() {
    this.revolveSidebar.set(null);
    this.revolveAxisLineId.set(null);
    this.extrudeHoveredRegion.set(null);
    this.axisPickMode.set(false);
    this.setMode('idle');
  }

  /** Features ribbon "Sweep" action. Opens the Sweep sidebar; if exactly
   * one sketch is selected in the tree, prefill it as the profile so the
   * user only has to pick a path. */
  onSweepAction() {
    if (this.readonly()) return;
    const selected = this.selectedSketches();
    const profileId = selected.size === 1 ? [...selected][0] : null;
    this.openSweepDialog('sweep', profileId);
  }

  /** Features ribbon "Cut Sweep" action. Same flow as onSweepAction
   * but emits a CutSweepFeature on commit. Requires an additive body
   * upstream — there's nothing to cut FROM otherwise. */
  onCutSweepAction() {
    if (this.readonly()) return;
    if (!this.hasAdditiveBody()) {
      this.errors.showError('Cut Sweep needs an existing body to cut from. Add an Extrude, Revolve, or Sweep first.');
      return;
    }
    const selected = this.selectedSketches();
    const profileId = selected.size === 1 ? [...selected][0] : null;
    this.openSweepDialog('cutSweep', profileId);
  }

  /** Open the Sweep sidebar in either additive or subtractive mode.
   * Profile may be pre-filled (from a selected sketch); path always
   * starts empty so the user must pick. */
  private openSweepDialog(mode: 'sweep' | 'cutSweep', profileId: string | null) {
    this.activeSketchId.set(null);
    this.setMode(mode === 'sweep' ? 'pick-sweep-target' : 'pick-cut-sweep-target');
    this.sweepProfileSketchId.set(profileId);
    this.sweepPathSketchId.set(null);
    this.sweepMerge.set(true);
    this.sweepSidebar.set({ mode });
    this.sketchPickSlot.set(profileId ? 'sweepPath' : 'sweepProfile');
  }

  /** Sweep/Loft field armed for a feature-tree sketch pick (null = none). */
  sketchPickSlot = signal<'sweepProfile' | 'sweepPath' | 'loft' | null>(null);

  toggleSketchPickSlot(slot: 'sweepProfile' | 'sweepPath' | 'loft'): void {
    this.sketchPickSlot.set(this.sketchPickSlot() === slot ? null : slot);
  }

  setSweepProfile(id: string | null): void {
    this.sweepProfileSketchId.set(id);
    this.sketchPickSlot.set(id && !this.sweepPathSketchId() ? 'sweepPath' : null);
  }

  setSweepPath(id: string | null): void {
    this.sweepPathSketchId.set(id);
    this.sketchPickSlot.set(id && !this.sweepProfileSketchId() ? 'sweepProfile' : null);
  }

  /** A sketch clicked in the tree while a Sweep/Loft field is armed. Profile
   * then path advance to whichever is still empty; Loft stays armed so
   * sections can be clicked in order. */
  private onSlotSketchPicked(sketchId: string): void {
    const slot = this.sketchPickSlot();
    if (slot === 'loft') { this.addLoftSection(sketchId); return; }
    if (slot === 'sweepProfile' && sketchId !== this.sweepPathSketchId()) this.setSweepProfile(sketchId);
    if (slot === 'sweepPath' && sketchId !== this.sweepProfileSketchId()) this.setSweepPath(sketchId);
  }

  /** Dropdown options for both Profile and Path fields. Lists every
   * sketch in the doc with its name (or id fallback). Profile/path
   * mutually exclude each other via the `disabled` attr in the template. */
  sweepSketchOptions = computed<Array<{ id: string; label: string }>>(() => {
    const doc = this.doc();
    return Object.values(doc.sketches).map(sk => ({
      id: sk.id,
      label: sk.name && sk.name.trim() ? sk.name : `${sk.id} — ${sk.hostId}`,
    })).sort((a, b) => a.label.localeCompare(b.label));
  });
  trackSketchId = (_: number, s: { id: string }) => s.id;

  canCommitSweep(): boolean {
    if (!this.sweepSidebar()) return false;
    if (!this.scopeValid()) return false;
    const p = this.sweepProfileSketchId();
    const q = this.sweepPathSketchId();
    if (!p || !q || p === q) return false;
    if (!this.doc().sketches[p] || !this.doc().sketches[q]) return false;
    return true;
  }

  commitSweepSidebar() {
    const ctx = this.sweepSidebar();
    if (!ctx || !this.canCommitSweep()) return;
    const profileSketchId = this.sweepProfileSketchId()!;
    const pathSketchId = this.sweepPathSketchId()!;
    const merge = this.sweepMerge();
    const bodyIds = this._scopeBodyIds();
    this.sweepSidebar.set(null);
    this.sketchPickSlot.set(null);
    this.setMode('idle');
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<import('../../../cad/lib/types').SweepFeature>(
        this.featureTree(), ctx.editingFeatureId,
        ctx.mode === 'sweep'
          ? { profileSketchId, pathSketchId, merge, bodyIds }
          : { profileSketchId, pathSketchId, bodyIds } as Partial<import('../../../cad/lib/types').SweepFeature>,
      ));
      this.save();
    } else {
      const base = ctx.mode === 'sweep'
        ? { type: 'sweep' as const, profileSketchId, pathSketchId, merge, ...(bodyIds ? { bodyIds } : {}) }
        : { type: 'cutSweep' as const, profileSketchId, pathSketchId, ...(bodyIds ? { bodyIds } : {}) };
      this.featureTree.set(this._addFeatureAtRollback(this.featureTree(), base).tree);
      // Auto-hide both source sketches, same as Extrude / Revolve.
      let doc = this.doc();
      doc = setSketchVisibility(doc, profileSketchId, false);
      doc = setSketchVisibility(doc, pathSketchId, false);
      this.doc.set(doc);
      this.save();
    }
  }

  cancelSweepSidebar() {
    this.sweepSidebar.set(null);
    this.sketchPickSlot.set(null);
    this.sweepProfileSketchId.set(null);
    this.sweepPathSketchId.set(null);
    this.setMode('idle');
  }

  // ── Loft ───────────────────────────────────────────────────────────────

  loftSidebar = signal<{ editingFeatureId?: string } | null>(null);
  /** Ordered profile sketches to loft between (the section order). */
  loftSketchIds = signal<string[]>([]);
  loftMerge = signal<boolean>(true);

  onLoftAction(): void {
    if (this.readonly()) return;
    // Pre-fill from any currently-selected sketches.
    const pre = [...this.selectedSketches()].filter(id => this.doc().sketches[id]);
    this.activeSketchId.set(null);
    this.setMode('idle');
    this.loftSketchIds.set(pre);
    this.loftMerge.set(true);
    this.loftSidebar.set({});
    this.sketchPickSlot.set('loft');
  }

  loftSketchLabel(sid: string): string {
    const sk = this.doc().sketches[sid];
    if (!sk) return sid;
    return sk.name && sk.name.trim() ? sk.name : `${sk.id} — ${sk.hostId}`;
  }
  trackLoftSection = (i: number, sid: string) => `${sid}#${i}`;

  addLoftSection(sid: string): void {
    if (!sid || this.loftSketchIds().includes(sid)) return;
    this.loftSketchIds.set([...this.loftSketchIds(), sid]);
  }
  removeLoftSection(i: number): void {
    const next = [...this.loftSketchIds()];
    next.splice(i, 1);
    this.loftSketchIds.set(next);
  }
  moveLoftSection(i: number, dir: number): void {
    const next = [...this.loftSketchIds()];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    this.loftSketchIds.set(next);
  }
  canCommitLoft(): boolean {
    if (!this.scopeValid()) return false;
    const ids = this.loftSketchIds();
    return ids.length >= 2 && ids.every(id => !!this.doc().sketches[id]);
  }
  commitLoftSidebar(): void {
    const ctx = this.loftSidebar();
    if (!ctx || !this.canCommitLoft()) return;
    const sketchIds = [...this.loftSketchIds()];
    const merge = this.loftMerge();
    const bodyIds = this._scopeBodyIds();
    this.loftSidebar.set(null);
    this.sketchPickSlot.set(null);
    this.setMode('idle');
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<import('../../../cad/lib/types').LoftFeature>(
        this.featureTree(), ctx.editingFeatureId, { sketchIds, merge, bodyIds }));
      this.save();
    } else {
      this.featureTree.set(this._addFeatureAtRollback(this.featureTree(), { type: 'loft' as const, sketchIds, merge, ...(bodyIds ? { bodyIds } : {}) }).tree);
      // Auto-hide the section sketches, same as Extrude / Sweep.
      let doc = this.doc();
      for (const sid of sketchIds) doc = setSketchVisibility(doc, sid, false);
      this.doc.set(doc);
      this.save();
    }
  }
  cancelLoftSidebar(): void {
    this.loftSidebar.set(null);
    this.sketchPickSlot.set(null);
    this.loftSketchIds.set([]);
    this.setMode('idle');
  }

  // ── 3D Fillet / Chamfer ────────────────────────────────────────────────

  onFilletAction(): void { this._openEdgeBlendSidebar('fillet'); }
  onChamferAction(): void { this._openEdgeBlendSidebar('chamfer'); }

  // ── Datum Plane handlers — REQ 657 ────────────────────────────────

  /** Open the Datum Plane sidebar. Defaults to the offset method
   * (most common). Auto-enters vertex + edge + face pick modes so
   * subsequent clicks in the viewer route to whichever slot the
   * current method needs. */
  onDatumPlaneAction(): void {
    if (this.readonly()) return;
    if (this.datumPlaneSidebar()) {
      this.cancelDatumPlaneSidebar();
      return;
    }
    this._resetDatumPlaneInputs();
    this.datumPlaneSidebar.set({ method: 'offset' });
    this._armDatumPlanePicks();
  }

  private _resetDatumPlaneInputs(): void {
    this.datumPlaneRefA.set(null);
    this.datumPlaneRefB.set(null);
    this.datumPlaneEdge.set(null);
    this.datumPlaneVertices.set([]);
    this.datumPlaneCylinderFaceId.set(null);
    this.datumPlaneDistance.set(10);
    this.datumPlaneDistanceExpression.set(null);
    this.datumPlaneAngle.set(45);
    this.datumPlaneAngleExpression.set(null);
    this.datumPlaneFlipped.set(false);
  }

  private _armDatumPlanePicks(): void {
    this.vertexPickMode.set(true);
    this.edgePickMode.set(true);
    this.facePickMode.set(true);
  }

  cancelDatumPlaneSidebar(): void {
    this.datumPlaneSidebar.set(null);
    this.vertexPickMode.set(false);
    this.edgePickMode.set(false);
    this.facePickMode.set(false);
    this._resetDatumPlaneInputs();
  }

  setDatumPlaneMethod(method: NonNullable<ReturnType<typeof this.datumPlaneSidebar>>['method']): void {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return;
    // Switching methods clears all picks/scalars so the user starts
    // fresh — different methods need different inputs and stale slots
    // would silently feed wrong refs into the compute.
    this._resetDatumPlaneInputs();
    this.datumPlaneSidebar.set({ ...ctx, method });
    this._armDatumPlanePicks();
  }

  /** Route a face pick to the active datum-plane sidebar's next open
   * slot. The slot priority varies by method. Returns true when the
   * pick was consumed (so the editor's onFacePicked stops dispatching). */
  addDatumPlaneFacePick(faceId: string, fallbackPlane: Plane3): boolean {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return false;
    const planeRef: PlaneRef = { kind: 'face', faceId, fallbackPlane };
    switch (ctx.method) {
      case 'offset':
      case 'parallelThroughPoint':
      case 'angleThroughEdge':
      case 'lineAndPerpFace':
        this.datumPlaneRefA.set(planeRef);
        return true;
      case 'midPlane':
        if (!this.datumPlaneRefA()) this.datumPlaneRefA.set(planeRef);
        else this.datumPlaneRefB.set(planeRef);
        return true;
      case 'tangentCylinder':
        // First face is the cylinder; second is the reference plane.
        if (!this.datumPlaneCylinderFaceId()) this.datumPlaneCylinderFaceId.set(faceId);
        else this.datumPlaneRefA.set(planeRef);
        return true;
      case 'threePoints':
      case 'pointAndPerpEdge':
        return false;  // these methods don't accept face picks
    }
    return false;
  }

  /** Route an edge pick to the active datum-plane sidebar. */
  addDatumPlaneEdgePick(edgeRef: EdgeRef3D): boolean {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return false;
    if (ctx.method === 'angleThroughEdge' || ctx.method === 'lineAndPerpFace' || ctx.method === 'pointAndPerpEdge') {
      this.datumPlaneEdge.set(edgeRef);
      return true;
    }
    return false;
  }

  /** Route a vertex pick to the active datum-plane sidebar. */
  addDatumPlaneVertexPick(vertexRef: VertexRef): boolean {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return false;
    if (ctx.method === 'threePoints') {
      const cur = this.datumPlaneVertices();
      if (cur.length >= 3) return true;
      this.datumPlaneVertices.set([...cur, vertexRef]);
      return true;
    }
    if (ctx.method === 'parallelThroughPoint' || ctx.method === 'pointAndPerpEdge') {
      this.datumPlaneVertices.set([vertexRef]);
      return true;
    }
    return false;
  }

  /** Route a datum-plane pick (clicking an existing plane datum) to
   * the active sidebar. */
  addDatumPlaneDatumPick(datumId: string): boolean {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return false;
    // Only plane datums qualify — clicking a datum axis or the origin
    // point must not fill a plane-ref slot.
    // In an assembly, any component's datum planes count, shown or not.
    const isPlane = this.assemblyMode()
      ? this._asmPickDatums().some(d => d.id === datumId && d.kind === 'plane')
      : !!this._resolveDatumPlane(`datum:${datumId}`);
    if (!isPlane) return false;
    const ref: PlaneRef = { kind: 'datum', datumId };
    switch (ctx.method) {
      case 'offset':
      case 'parallelThroughPoint':
      case 'angleThroughEdge':
      case 'lineAndPerpFace':
        this.datumPlaneRefA.set(ref);
        return true;
      case 'midPlane':
        if (!this.datumPlaneRefA()) this.datumPlaneRefA.set(ref);
        else this.datumPlaneRefB.set(ref);
        return true;
      case 'tangentCylinder':
        this.datumPlaneRefA.set(ref);
        return true;
      case 'threePoints':
      case 'pointAndPerpEdge':
        return false;
    }
    return false;
  }

  /** Composes a DatumPlaneFeature from the current sidebar state.
   * Returns null when required picks are missing for the active
   * method — the caller surfaces a sidebar disable / tooltip. */
  private _buildDatumPlaneFeature(featureId: string): DatumPlaneFeature | null {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return null;
    const baseFields = {
      id: featureId,
      type: 'datumPlane' as const,
      name: `Plane ${this._countFeaturesByType('datumPlane') + 1}`,
      createdAt: Date.now(),
    };
    switch (ctx.method) {
      case 'offset': {
        const planeRef = this.datumPlaneRefA();
        if (!planeRef) return null;
        return { ...baseFields, method: { kind: 'offset', planeRef, distance: this.datumPlaneDistance(), flipped: this.datumPlaneFlipped() } };
      }
      case 'parallelThroughPoint': {
        const planeRef = this.datumPlaneRefA();
        const v = this.datumPlaneVertices()[0];
        if (!planeRef || !v) return null;
        return { ...baseFields, method: { kind: 'parallelThroughPoint', planeRef, vertexRef: v } };
      }
      case 'angleThroughEdge': {
        const planeRef = this.datumPlaneRefA();
        const e = this.datumPlaneEdge();
        if (!planeRef || !e) return null;
        return { ...baseFields, method: { kind: 'angleThroughEdge', planeRef, edgeRef: e, angleDeg: this.datumPlaneAngle() } };
      }
      case 'threePoints': {
        const vs = this.datumPlaneVertices();
        if (vs.length < 3) return null;
        return { ...baseFields, method: { kind: 'threePoints', vertexRefs: [vs[0], vs[1], vs[2]] } };
      }
      case 'midPlane': {
        const a = this.datumPlaneRefA(), b = this.datumPlaneRefB();
        if (!a || !b) return null;
        return { ...baseFields, method: { kind: 'midPlane', planeRefA: a, planeRefB: b } };
      }
      case 'lineAndPerpFace': {
        const planeRef = this.datumPlaneRefA();
        const e = this.datumPlaneEdge();
        if (!planeRef || !e) return null;
        return { ...baseFields, method: { kind: 'lineAndPerpFace', edgeRef: e, planeRef } };
      }
      case 'pointAndPerpEdge': {
        const v = this.datumPlaneVertices()[0];
        const e = this.datumPlaneEdge();
        if (!v || !e) return null;
        return { ...baseFields, method: { kind: 'pointAndPerpEdge', vertexRef: v, edgeRef: e } };
      }
      case 'tangentCylinder': {
        const cyl = this.datumPlaneCylinderFaceId();
        const planeRef = this.datumPlaneRefA();
        if (!cyl || !planeRef) return null;
        return { ...baseFields, method: { kind: 'tangentCylinder', cylinderFaceId: cyl, planeRef, flipped: this.datumPlaneFlipped() } };
      }
    }
  }

  canCommitDatumPlane(): boolean {
    if (!this.datumPlaneSidebar()) return false;
    return this._buildDatumPlaneFeature('preview') !== null;
  }

  commitDatumPlaneSidebar(): void {
    const ctx = this.datumPlaneSidebar();
    if (!ctx) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const feature = this._buildDatumPlaneFeature(id);
    if (!feature) return;
    if (ctx.editingFeatureId) {
      // Edits keep the feature's existing name / creation time.
      const { name: _n, createdAt: _c, ...patch } = feature as { name?: string; createdAt?: number };
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, patch as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this.cancelDatumPlaneSidebar();
    this.save();
  }

  // ── Datum Axis handlers — REQ 660 ──────────────────────────────────

  onDatumAxisAction(): void {
    if (this.readonly()) return;
    if (this.datumAxisSidebar()) { this.cancelDatumAxisSidebar(); return; }
    this._resetDatumAxisInputs();
    this.datumAxisSidebar.set({ method: 'twoPoints' });
    this._armDatumAxisPicks();
  }
  private _resetDatumAxisInputs(): void {
    this.datumAxisVertexA.set(null);
    this.datumAxisVertexB.set(null);
    this.datumAxisEdge.set(null);
    this.datumAxisPlaneA.set(null);
    this.datumAxisPlaneB.set(null);
    this.datumAxisCylinderFaceId.set(null);
    this.datumAxisCylinderFallback.set(null);
  }
  private _armDatumAxisPicks(): void {
    this.vertexPickMode.set(true);
    this.edgePickMode.set(true);
    this.facePickMode.set(true);
  }
  cancelDatumAxisSidebar(): void {
    this.datumAxisSidebar.set(null);
    this.vertexPickMode.set(false);
    this.edgePickMode.set(false);
    this.facePickMode.set(false);
    this._resetDatumAxisInputs();
  }
  setDatumAxisMethod(method: NonNullable<ReturnType<typeof this.datumAxisSidebar>>['method']): void {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return;
    this._resetDatumAxisInputs();
    this.datumAxisSidebar.set({ ...ctx, method });
    this._armDatumAxisPicks();
  }

  /** Route a vertex pick to the active axis-sidebar slot. Returns
   * true when consumed so the outer dispatcher stops. */
  addDatumAxisVertexPick(vRef: VertexRef): boolean {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return false;
    if (ctx.method === 'twoPoints') {
      if (!this.datumAxisVertexA()) this.datumAxisVertexA.set(vRef);
      else this.datumAxisVertexB.set(vRef);
      return true;
    }
    if (ctx.method === 'pointAndPerpFace') {
      this.datumAxisVertexA.set(vRef);
      return true;
    }
    return false;
  }
  addDatumAxisEdgePick(eRef: EdgeRef3D): boolean {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return false;
    if (ctx.method === 'alongEdge') {
      this.datumAxisEdge.set(eRef);
      return true;
    }
    return false;
  }
  addDatumAxisFacePick(faceId: string, fallbackPlane: Plane3): boolean {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return false;
    const planeRef: PlaneRef = { kind: 'face', faceId, fallbackPlane };
    if (ctx.method === 'twoPlanesIntersection') {
      if (!this.datumAxisPlaneA()) this.datumAxisPlaneA.set(planeRef);
      else this.datumAxisPlaneB.set(planeRef);
      return true;
    }
    if (ctx.method === 'pointAndPerpFace') {
      this.datumAxisPlaneA.set(planeRef);
      return true;
    }
    if (ctx.method === 'cylindricalFaceAxis') {
      // Use the kernel-reported face axis if available (will need
      // surface introspection later); for Phase 1, take centroid +
      // normal as a stand-in until cylindricalFaceAxisSnapshot
      // lands. The compute helper will fall back to its snapshot.
      this.datumAxisCylinderFaceId.set(faceId);
      this.datumAxisCylinderFallback.set({
        origin: fallbackPlane.origin,
        direction: fallbackPlane.normal,
      });
      return true;
    }
    return false;
  }

  canCommitDatumAxis(): boolean {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return false;
    switch (ctx.method) {
      case 'twoPoints': return !!this.datumAxisVertexA() && !!this.datumAxisVertexB();
      case 'alongEdge': return !!this.datumAxisEdge();
      case 'twoPlanesIntersection': return !!this.datumAxisPlaneA() && !!this.datumAxisPlaneB();
      case 'cylindricalFaceAxis': return !!this.datumAxisCylinderFaceId() && !!this.datumAxisCylinderFallback();
      case 'pointAndPerpFace': return !!this.datumAxisVertexA() && !!this.datumAxisPlaneA();
    }
  }

  private _buildDatumAxisFeature(id: string): import('../../../cad/lib/types').DatumAxisFeature | null {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return null;
    const base = { id, type: 'datumAxis' as const, createdAt: Date.now() };
    switch (ctx.method) {
      case 'twoPoints': {
        const a = this.datumAxisVertexA(), b = this.datumAxisVertexB();
        if (!a || !b) return null;
        return { ...base, method: { kind: 'twoPoints', vertexRefA: a, vertexRefB: b } };
      }
      case 'alongEdge': {
        const e = this.datumAxisEdge();
        if (!e) return null;
        return { ...base, method: { kind: 'alongEdge', edgeRef: e } };
      }
      case 'twoPlanesIntersection': {
        const a = this.datumAxisPlaneA(), b = this.datumAxisPlaneB();
        if (!a || !b) return null;
        return { ...base, method: { kind: 'twoPlanesIntersection', planeRefA: a, planeRefB: b } };
      }
      case 'cylindricalFaceAxis': {
        const fid = this.datumAxisCylinderFaceId();
        const fb = this.datumAxisCylinderFallback();
        if (!fid || !fb) return null;
        return { ...base, method: { kind: 'cylindricalFaceAxis', cylinderFaceId: fid, fallbackAxis: fb } };
      }
      case 'pointAndPerpFace': {
        const v = this.datumAxisVertexA(), p = this.datumAxisPlaneA();
        if (!v || !p) return null;
        return { ...base, method: { kind: 'pointAndPerpFace', vertexRef: v, planeRef: p } };
      }
    }
  }

  commitDatumAxisSidebar(): void {
    const ctx = this.datumAxisSidebar();
    if (!ctx) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const feature = this._buildDatumAxisFeature(id);
    if (!feature) return;
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this.cancelDatumAxisSidebar();
    this.save();
  }

  private _editDatumAxis(feature: import('../../../cad/lib/types').DatumAxisFeature) {
    this._resetDatumAxisInputs();
    const m = feature.method;
    switch (m.kind) {
      case 'twoPoints':
        this.datumAxisVertexA.set(m.vertexRefA);
        this.datumAxisVertexB.set(m.vertexRefB);
        break;
      case 'alongEdge':
        this.datumAxisEdge.set(m.edgeRef);
        break;
      case 'twoPlanesIntersection':
        this.datumAxisPlaneA.set(m.planeRefA);
        this.datumAxisPlaneB.set(m.planeRefB);
        break;
      case 'cylindricalFaceAxis':
        this.datumAxisCylinderFaceId.set(m.cylinderFaceId);
        this.datumAxisCylinderFallback.set(m.fallbackAxis);
        break;
      case 'pointAndPerpFace':
        this.datumAxisVertexA.set(m.vertexRef);
        this.datumAxisPlaneA.set(m.planeRef);
        break;
    }
    this.datumAxisSidebar.set({ method: m.kind, editingFeatureId: feature.id });
    this._armDatumAxisPicks();
  }

  // ── Datum Point handlers — REQ 661 ─────────────────────────────────

  onDatumPointAction(): void {
    if (this.readonly()) return;
    if (this.datumPointSidebar()) { this.cancelDatumPointSidebar(); return; }
    this._resetDatumPointInputs();
    this.datumPointSidebar.set({ method: 'onVertex' });
    this._armDatumPointPicks();
  }
  private _resetDatumPointInputs(): void {
    this.datumPointVertex.set(null);
    this.datumPointFaceId.set(null);
    this.datumPointFaceFallback.set(null);
    this.datumPointEdge.set(null);
    this.datumPointT.set(0.5);
    this.datumPointBodyId.set(null);
    this.datumPointBodyFallback.set(null);
    this.datumPointPlanes.set([]);
    this.datumPointOrient.set({});
    this.datumPointOrientSlot.set('z');
  }
  private _armDatumPointPicks(): void {
    this.vertexPickMode.set(true);
    this.edgePickMode.set(true);
    this.facePickMode.set(true);
  }
  cancelDatumPointSidebar(): void {
    this.datumPointSidebar.set(null);
    this.vertexPickMode.set(false);
    this.edgePickMode.set(false);
    this.facePickMode.set(false);
    this._resetDatumPointInputs();
  }
  setDatumPointMethod(method: NonNullable<ReturnType<typeof this.datumPointSidebar>>['method']): void {
    const ctx = this.datumPointSidebar();
    if (!ctx) return;
    this._resetDatumPointInputs();
    this.datumPointSidebar.set({ ...ctx, method });
    this._armDatumPointPicks();
  }

  addDatumPointVertexPick(vRef: VertexRef): boolean {
    const ctx = this.datumPointSidebar();
    if (!ctx || ctx.method !== 'onVertex') return false;
    this.datumPointVertex.set(vRef);
    return true;
  }
  addDatumPointEdgePick(eRef: EdgeRef3D): boolean {
    const ctx = this.datumPointSidebar();
    if (!ctx) return false;
    if (ctx.method === 'centerOfCircularEdge' || ctx.method === 'alongEdge') {
      this.datumPointEdge.set(eRef);
      return true;
    }
    return false;
  }
  addDatumPointFacePick(faceId: string, centroid: [number, number, number], _bodyId: string | null): boolean {
    const ctx = this.datumPointSidebar();
    if (!ctx) return false;
    if (ctx.method === 'centerOfFace') {
      this.datumPointFaceId.set(faceId);
      this.datumPointFaceFallback.set(centroid);
      return true;
    }
    if (ctx.method === 'centerOfMass') {
      // Pick the owning body. body.centroid lives on the bodies
      // signal — look it up by featureId (the body's "owner" id).
      if (_bodyId) {
        const body = this.bodies().find(b => b.id === _bodyId);
        const c = (body as { centroid?: [number, number, number] } | undefined)?.centroid ?? centroid;
        this.datumPointBodyId.set(_bodyId);
        this.datumPointBodyFallback.set(c);
        return true;
      }
    }
    return false;
  }

  /** Clamp a number to [0, 1]. Used by the along-edge parametric input. */
  _clamp01(v: number): number {
    if (!Number.isFinite(v)) return 0.5;
    return Math.max(0, Math.min(1, v));
  }

  canCommitDatumPoint(): boolean {
    const ctx = this.datumPointSidebar();
    if (!ctx) return false;
    switch (ctx.method) {
      case 'onVertex': return !!this.datumPointVertex();
      case 'centerOfFace': return !!this.datumPointFaceId() && !!this.datumPointFaceFallback();
      case 'centerOfCircularEdge': return !!this.datumPointEdge();
      case 'centerOfMass': return !!this.datumPointBodyId() && !!this.datumPointBodyFallback();
      case 'alongEdge': return !!this.datumPointEdge();
      case 'threePlanes': return this.datumPointPlanes().length === 3;
    }
  }

  /** Every datum a skeleton point can reference: the assembly's composed
   * datums plus each component's origin datums (shown or not). */
  private _asmPickDatums(): PlacedDatum[] {
    const out: PlacedDatum[] = [...this.asm.geometry().datums];
    for (const inst of this.asm.regen()?.instances ?? []) out.push(...placedOriginDatums(inst.placement, `inst:${inst.instanceId}:`));
    return out;
  }
  /** World direction of a datum axis id (assembly, component or point triad). */
  private _asmAxisDirection(id: string): [number, number, number] | null {
    const d = this._asmPickDatums().find(x => x.id === id && x.kind === 'axis');
    return (d?.axis?.direction ?? d?.direction ?? null) as [number, number, number] | null;
  }

  /** Assembly pattern mirror plane / rotation axis from a datum (viewer or
   * tree). Returns true when the waiting selection box took it. */
  private _asmPatternDatumPick(datumId: string): boolean {
    const pick = this.asm.patternPick();
    if (!pick) return false;
    // Origin datums count even while hidden (picked from the tree).
    const d: PlacedDatum | undefined = this._asmPickDatums().find(x => x.id === datumId)
      ?? assemblyOriginDatums({}).find(x => x.id === datumId);
    if (!d) return false;
    const label = d.name ?? ORIGIN_DATUM_DESCRIPTORS.find(x => x.id === d.id)?.label ?? d.id;
    if (pick === 'plane' && d.kind === 'plane') {
      const normal = d.plane?.normal ?? d.direction;
      if (!normal) return false;
      this.asm.setPatternPlane({ label, origin: d.plane?.origin ?? [0, 0, 0], normal });
      return true;
    }
    if (pick === 'axis' && d.kind === 'axis') {
      const direction = d.axis?.direction ?? d.direction;
      if (!direction) return false;
      this.asm.setPatternAxis({ label, origin: d.axis?.origin ?? [0, 0, 0], direction });
      return true;
    }
    this.errors.showError(pick === 'plane' ? 'Pick a datum plane or a flat face for the mirror plane.' : 'Pick a datum axis or a cylindrical face for the rotation axis.');
    return true;
  }

  /** Assembly pattern plane (flat face) or axis (cylindrical face) from a
   * component face, read from the un-exploded composed mesh. */
  private _asmPatternFacePick(faceId: string): void {
    const f = this.asm.regen()?.bodies.flatMap(b => b.faces).find(x => x.faceId === faceId);
    if (!f) return;
    if (this.asm.patternPick() === 'plane') {
      const pl = meshFacePlane(f.positions, f.normals);
      if (pl && meshIsFlat(f.normals, pl.normal)) { this.asm.setPatternPlane({ label: 'Face', ...pl }); return; }
      this.errors.showError('Pick a flat face or a datum plane for the mirror plane.');
      return;
    }
    const ax = meshCylinderAxis(f.positions, f.normals);
    if (ax) { this.asm.setPatternAxis({ label: 'Cylinder axis', ...ax }); return; }
    this.errors.showError('Pick a cylindrical face or a datum axis for the rotation axis.');
  }

  asmPatternPlaneRows = computed<SelectionRow[]>(() => {
    const r = this.asm.pPlaneRef();
    return r ? [{ id: 'plane', label: r.label, icon: 'filter_none' }] : [];
  });
  asmPatternAxisRows = computed<SelectionRow[]>(() => {
    const r = this.asm.pAxisRef();
    return r ? [{ id: 'axis', label: r.label, icon: 'north_east' }] : [];
  });

  /** REQ 1005/1006 — attach a skeleton point to its owner: the component it
   * was picked on (all picks on one component), else the assembly. Stores
   * the point and its coordinate-system orientation in the owner's frame. */
  private _skeletonPointAnchor(f: import('../../../cad/lib/types').DatumPointFeature): { instanceId: string; local: [number, number, number]; quat: [number, number, number, number] } | undefined {
    const geometry = { ...this.asm.geometry(), datums: this._asmPickDatums() };
    const res = computeDatumPoint(f, geometry);
    if (!res.ok) return undefined;
    const bodies = this.asm.regen()?.bodies ?? [];
    const m = f.method;
    const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;
    const ownerOfPoints = (pts: number[][]) => bodies.find(b => pts.some(p => b.vertices.some(v => near(v, p))
      || b.edges.some(e => e.polyline.length > 0 && (near(e.polyline[0], p) || near(e.polyline[e.polyline.length - 1], p)))))?.instanceId;
    let owner: string | undefined;
    if (m.kind === 'centerOfFace') owner = bodies.find(b => b.faces.some(x => x.faceId === m.faceId))?.instanceId;
    else if (m.kind === 'onVertex') owner = ownerOfPoints([res.position]);
    else if (m.kind === 'threePlanes') {
      const owners = new Set(m.planeRefs.map(r => r.kind === 'face' ? r.faceId.split('::')[0]
        : r.datumId.startsWith('inst:') ? r.datumId.split(':')[1] : ASSEMBLY_REF_ID));
      owner = owners.size === 1 ? [...owners][0] : ASSEMBLY_REF_ID;
    } else if ('edgeRef' in m) owner = ownerOfPoints([m.edgeRef.start, m.edgeRef.end]);
    const placement = owner && owner !== ASSEMBLY_REF_ID ? this.asm.regen()?.instances.find(i => i.instanceId === owner)?.placement : undefined;
    const ownerId = placement ? owner! : ASSEMBLY_REF_ID;
    const baseQ = (placement?.quaternion ?? [0, 0, 0, 1]) as Quat;
    // Orientation overrides from picked datum axes (optionally flipped).
    const o = this.datumPointOrient();
    const dir = (id: string | undefined, flip?: boolean) => {
      const d = id ? this._asmAxisDirection(id) : null;
      return d ? (flip ? [-d[0], -d[1], -d[2]] : d) as [number, number, number] : null;
    };
    const worldQ = csysQuat(baseQ, dir(o.x, o.xFlip), dir(o.z, o.zFlip));
    const quat = qMul([-baseQ[0], -baseQ[1], -baseQ[2], baseQ[3]], worldQ);
    const local = placement ? transformPoint(inverseTransform(placement), res.position as [number, number, number]) : res.position as [number, number, number];
    return { instanceId: ownerId, local, quat };
  }

  /** REQ 1006 — route a datum pick (viewer or tree) into the point sidebar:
   * planes fill On 3 planes, axes fill the active orientation slot. */
  addDatumPointDatumPick(datumId: string): boolean {
    const ctx = this.datumPointSidebar();
    if (!ctx || !this.assemblyMode()) return false;
    const d = this._asmPickDatums().find(x => x.id === datumId);
    if (!d) return false;
    if (d.kind === 'axis') {
      const slot = this.datumPointOrientSlot();
      this.datumPointOrient.set({ ...this.datumPointOrient(), [slot]: datumId });
      if (slot === 'z') this.datumPointOrientSlot.set('x');
      return true;
    }
    if (d.kind === 'plane' && ctx.method === 'threePlanes') {
      const cur = this.datumPointPlanes();
      if (cur.length < 3) this.datumPointPlanes.set([...cur, { kind: 'datum', datumId }]);
      return true;
    }
    return false;
  }

  /** Datum id for an assembly-tree datum row (`origin-datum:<d>` /
   * `component-datum:<inst>:<d>`). */
  private _datumIdOfRow(key: string): string | null {
    if (key.startsWith('origin-datum:')) return key.slice('origin-datum:'.length);
    const m = /^component-datum:([^:]+):(.+)$/.exec(key);
    return m ? `inst:${m[1]}:${m[2]}` : null;
  }

  /** REQ 1006 — a skeleton point's coordinate system as a mate ref
   * (`<owner>::csys:<pt>:<datum>`), or null when the id isn't a point. */
  private _csysMateRef(datumId: string): string | null {
    const [pid, axis] = datumId.split(':');
    const pt = this.featureTree().features.find(f => f.id === pid && f.type === 'datumPoint') as import('../../../cad/lib/types').DatumPointFeature | undefined;
    if (!pt?.anchor) return null;
    const datum = (axis ?? 'origin') as 'origin' | 'x_axis' | 'y_axis' | 'z_axis';
    return `${pt.anchor.instanceId}::${csysRefId(pid, datum)}`;
  }

  /** REQ 1006 — create a new child part at a skeleton point's coordinate system. */
  private _childOriginAtPoint(pointId: string): boolean {
    const d = this.asm.skeletonDatums().find(x => x.id === pointId && x.kind === 'point') as PlacedDatum | undefined;
    const pt = this.featureTree().features.find(f => f.id === pointId) as import('../../../cad/lib/types').DatumPointFeature | undefined;
    if (!d?.position || !pt?.anchor) return false;
    const owner = pt.anchor.instanceId;
    this.openNewChildPartDialog(d.position, owner === ASSEMBLY_REF_ID ? null : owner, null, {
      originDatum: true, anchorQuat: d.quaternion, anchorFaceId: csysRefId(pointId, 'origin'),
    });
    return true;
  }

  private _buildDatumPointFeature(id: string): import('../../../cad/lib/types').DatumPointFeature | null {
    const ctx = this.datumPointSidebar();
    if (!ctx) return null;
    const base = { id, type: 'datumPoint' as const, createdAt: Date.now() };
    switch (ctx.method) {
      case 'onVertex': {
        const v = this.datumPointVertex();
        if (!v) return null;
        return { ...base, method: { kind: 'onVertex', vertexRef: v } };
      }
      case 'centerOfFace': {
        const fid = this.datumPointFaceId(), fb = this.datumPointFaceFallback();
        if (!fid || !fb) return null;
        return { ...base, method: { kind: 'centerOfFace', faceId: fid, fallbackPosition: fb } };
      }
      case 'centerOfCircularEdge': {
        const e = this.datumPointEdge();
        if (!e) return null;
        return { ...base, method: { kind: 'centerOfCircularEdge', edgeRef: e } };
      }
      case 'centerOfMass': {
        const bid = this.datumPointBodyId(), fb = this.datumPointBodyFallback();
        if (!bid || !fb) return null;
        return { ...base, method: { kind: 'centerOfMass', bodyId: bid, fallbackPosition: fb } };
      }
      case 'alongEdge': {
        const e = this.datumPointEdge();
        if (!e) return null;
        return { ...base, method: { kind: 'alongEdge', edgeRef: e, t: this.datumPointT() } };
      }
      case 'threePlanes': {
        const ps = this.datumPointPlanes();
        if (ps.length !== 3) return null;
        return { ...base, method: { kind: 'threePlanes', planeRefs: [ps[0], ps[1], ps[2]] } };
      }
    }
  }

  commitDatumPointSidebar(): void {
    const ctx = this.datumPointSidebar();
    if (!ctx) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const feature = this._buildDatumPointFeature(id);
    if (!feature) return;
    if (this.assemblyMode()) {
      const anchor = this._skeletonPointAnchor(feature);
      if (!anchor) { this.errors.showError('Couldn’t place the point — check the picks'); return; }
      feature.anchor = anchor;
      const orient = this.datumPointOrient();
      feature.orient = orient.z || orient.x ? orient : undefined;
      if (!ctx.editingFeatureId) feature.name = `Point ${this._countFeaturesByType('datumPoint') + 1}`;
    }
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this.cancelDatumPointSidebar();
    this.save();
  }

  private _editDatumPoint(feature: import('../../../cad/lib/types').DatumPointFeature) {
    this._resetDatumPointInputs();
    const m = feature.method;
    switch (m.kind) {
      case 'onVertex':
        this.datumPointVertex.set(m.vertexRef);
        break;
      case 'centerOfFace':
        this.datumPointFaceId.set(m.faceId);
        this.datumPointFaceFallback.set(m.fallbackPosition);
        break;
      case 'centerOfCircularEdge':
        this.datumPointEdge.set(m.edgeRef);
        break;
      case 'centerOfMass':
        this.datumPointBodyId.set(m.bodyId);
        this.datumPointBodyFallback.set(m.fallbackPosition);
        break;
      case 'alongEdge':
        this.datumPointEdge.set(m.edgeRef);
        this.datumPointT.set(m.t);
        break;
      case 'threePlanes':
        this.datumPointPlanes.set([...m.planeRefs]);
        break;
    }
    this.datumPointOrient.set(feature.orient ?? {});
    this.datumPointSidebar.set({ method: m.kind, editingFeatureId: feature.id });
    this._armDatumPointPicks();
  }

  // ── Shell handlers — REQ 659 ───────────────────────────────────────

  // ── Combine handlers — REQ 662 ─────────────────────────────────────

  onCombineAction(): void {
    if (this.readonly()) return;
    if (this.combineSidebar()) { this.cancelCombineSidebar(); return; }
    this.combineOperation.set('add');
    this.combineTargetBodyId.set(null);
    this.combineToolBodyIds.set([]);
    this.combinePickTarget.set('target');
    this.facePickMode.set(true);
    this.combineSidebar.set({});
  }
  cancelCombineSidebar(): void {
    this.combineSidebar.set(null);
    this.facePickMode.set(false);
    this.combineTargetBodyId.set(null);
    this.combineToolBodyIds.set([]);
  }
  setCombinePickTarget(t: 'target' | 'tool'): void {
    this.combinePickTarget.set(t);
    this.facePickMode.set(true);
  }
  removeCombineToolRow(rowId: string): void {
    const idx = Number(rowId.split(':')[1]);
    if (!Number.isInteger(idx)) return;
    this.combineToolBodyIds.set(this.combineToolBodyIds().filter((_, i) => i !== idx));
  }
  /** Route a face pick to the combine sidebar's target or tool slot
   * (based on which "pick" button is active). Owning body id is
   * resolved via `bodyIdForFaceId` — face.featureId can't be used
   * because it tracks the latest feature to touch the body, which
   * diverges from body.id after any in-place modification. */
  addCombineFacePick(faceId: string): boolean {
    if (!this.combineSidebar()) return false;
    const bodyId = this.bodyIdForFaceId(faceId);
    if (!bodyId) return false;
    if (this.combinePickTarget() === 'target') {
      this.combineTargetBodyId.set(bodyId);
    } else {
      // Add to tools (avoid dups; reject if same as target).
      if (bodyId === this.combineTargetBodyId()) return true;
      const cur = this.combineToolBodyIds();
      if (cur.includes(bodyId)) return true;
      this.combineToolBodyIds.set([...cur, bodyId]);
    }
    return true;
  }
  canCommitCombine(): boolean {
    if (!this.combineSidebar()) return false;
    return !!this.combineTargetBodyId() && this.combineToolBodyIds().length > 0;
  }
  commitCombineSidebar(): void {
    const ctx = this.combineSidebar();
    if (!ctx || !this.canCommitCombine()) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const feature: import('../../../cad/lib/types').CombineFeature = {
      id, type: 'combine',
      operation: this.combineOperation(),
      targetBodyId: this.combineTargetBodyId()!,
      toolBodyIds: [...this.combineToolBodyIds()],
      createdAt: Date.now(),
    };
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this.cancelCombineSidebar();
    this.save();
  }
  private _editCombine(feature: import('../../../cad/lib/types').CombineFeature) {
    this.combineOperation.set(feature.operation);
    this.combineTargetBodyId.set(feature.targetBodyId);
    this.combineToolBodyIds.set([...feature.toolBodyIds]);
    this.combinePickTarget.set('target');
    this.facePickMode.set(true);
    this.combineSidebar.set({ editingFeatureId: feature.id });
  }

  /** A datum clicked in the viewer or feature tree while a plane or axis
   * selection box is waiting for a pick. Returns true when consumed. */
  private _routeDatumToPickBox(datumId: string): boolean {
    const isPlane = !!this._resolveDatumPlane(`datum:${datumId}`);
    if (isPlane && this.patternSidebar()?.kind === 'mirror' && this.patternPickTarget() === 'plane') {
      this.setPatternPlaneFromDatum(datumId);
      return true;
    }
    const slot = this.axisEdgePickSlot();
    const axis = slot ? this._resolveDatumAxis(datumId) : null;
    if (slot && axis) {
      if (datumId === 'x_axis' || datumId === 'y_axis' || datumId === 'z_axis') {
        this._axisChoice(slot).set(datumId);
      } else {
        // User datum axes are stored as the edge they span.
        const o = axis.origin, d = axis.direction;
        this._axisChoice(slot).set('edge');
        this.axisEdges.set({ ...this.axisEdges(), [slot]: { start: o, end: [o[0] + d[0], o[1] + d[1], o[2] + d[2]] } });
      }
      this.axisEdgePickSlot.set(null);
      this.edgePickMode.set(false);
      return true;
    }
    return false;
  }

  /** Mirror Bodies mode: add or remove a body picked in the viewer or tree. */
  toggleMirrorBody(bodyId: string): void {
    const cur = this.mirrorBodyBodyIds();
    this.mirrorBodyBodyIds.set(cur.includes(bodyId) ? cur.filter(b => b !== bodyId) : [...cur, bodyId]);
  }

  // ── Move/Copy Body handlers — REQ 667 ──────────────────────────────

  onMoveCopyBodyAction(): void {
    if (this.readonly()) return;
    if (this.moveCopyBodySidebar()) { this.cancelMoveCopyBodySidebar(); return; }
    this.moveCopyBodyIds.set([]);
    this.moveCopyTx.set(0); this.moveCopyTy.set(0); this.moveCopyTz.set(0);
    this.moveCopyRotateEnabled.set(false);
    this.moveCopyAxisId.set('z_axis');
    this._clearAxisEdge('moveCopy');
    this.moveCopyAngleDeg.set(0);
    this.moveCopyCopy.set(true);
    this.facePickMode.set(true);
    this.moveCopyBodySidebar.set({});
  }
  cancelMoveCopyBodySidebar(): void {
    this.moveCopyBodySidebar.set(null);
    this.facePickMode.set(false);
    this._clearAxisEdge('moveCopy');
  }
  /** Routed from onFacePicked. Returns true if consumed. */
  addMoveCopyBodyFromFace(faceId: string): boolean {
    if (!this.moveCopyBodySidebar()) return false;
    const bodyId = this.bodyIdForFaceId(faceId);
    if (!bodyId) return true;
    const cur = this.moveCopyBodyIds();
    if (!cur.includes(bodyId)) this.moveCopyBodyIds.set([...cur, bodyId]);
    return true;
  }
  removeMoveCopyBodyRow(rowId: string): void {
    const idx = Number(rowId.split(':')[1]);
    if (!Number.isInteger(idx)) return;
    this.moveCopyBodyIds.set(this.moveCopyBodyIds().filter((_, i) => i !== idx));
  }
  canCommitMoveCopyBody(): boolean {
    if (!this.moveCopyBodySidebar()) return false;
    if (this.moveCopyBodyIds().length === 0) return false;
    const hasTranslate = this.moveCopyTx() !== 0 || this.moveCopyTy() !== 0 || this.moveCopyTz() !== 0;
    const hasRotate = this.moveCopyRotateEnabled() && this.moveCopyAngleDeg() !== 0;
    if (hasRotate && !this.axisFor('moveCopy')) return false;
    return hasTranslate || hasRotate;
  }
  commitMoveCopyBodySidebar(): void {
    const ctx = this.moveCopyBodySidebar();
    if (!ctx || !this.canCommitMoveCopyBody()) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const tx = this.moveCopyTx(), ty = this.moveCopyTy(), tz = this.moveCopyTz();
    const hasTranslate = tx !== 0 || ty !== 0 || tz !== 0;
    const hasRotate = this.moveCopyRotateEnabled() && this.moveCopyAngleDeg() !== 0;
    const feature: import('../../../cad/lib/types').MoveCopyBodyFeature = {
      id, type: 'moveCopyBody',
      bodyIds: [...this.moveCopyBodyIds()],
      ...(hasTranslate ? { translate: [tx, ty, tz] as [number, number, number] } : {}),
      ...(hasRotate ? {
        rotate: {
          ...this.axisFor('moveCopy')!,
          angleDeg: this.moveCopyAngleDeg(),
        },
      } : {}),
      copy: this.moveCopyCopy(),
      createdAt: Date.now(),
    };
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this.cancelMoveCopyBodySidebar();
    this.save();
  }
  private _editMoveCopyBody(feature: import('../../../cad/lib/types').MoveCopyBodyFeature) {
    this.moveCopyBodyIds.set([...feature.bodyIds]);
    const t = feature.translate ?? [0, 0, 0];
    this.moveCopyTx.set(t[0]); this.moveCopyTy.set(t[1]); this.moveCopyTz.set(t[2]);
    if (feature.rotate) {
      this.moveCopyRotateEnabled.set(true);
      const ar = feature.rotate.axisRef as any;
      this._loadAxis('moveCopy', ar);
      this.moveCopyAngleDeg.set(feature.rotate.angleDeg);
    } else {
      this.moveCopyRotateEnabled.set(false);
      this.moveCopyAngleDeg.set(0);
    }
    this.moveCopyCopy.set(feature.copy !== false);
    this.facePickMode.set(true);
    this.moveCopyBodySidebar.set({ editingFeatureId: feature.id });
  }

  // ── Hole Wizard handlers — REQ 663 ─────────────────────────────────

  onHoleAction(): void {
    if (this.readonly()) return;
    if (this.holeSidebar()) { this.cancelHoleSidebar(); return; }
    this.holeType.set('drill');
    this.holeStandard.set('metric');
    this.holeSize.set(holeDefaultSizeFor('metric'));
    this.holeEndKind.set('throughAll');
    this.holeDepth.set(10);
    this.holeFlipped.set(false);
    this.holePlacements.set([]);
    this.holeDrillDiaOverride.set(null);
    this.holeCboreDiaOverride.set(null);
    this.holeCboreDepthOverride.set(null);
    this.holeCskDiaOverride.set(null);
    this.holeCskAngleOverride.set(null);
    // Limit hole placement to POINTS: arm vertex-pick only. The vertex pick
    // still probes the face under the cursor for the hole axis (so the hole
    // goes into the body), so no face-pick fallback is needed. To place holes
    // at arbitrary spots, use "New sketch" to drop sketch points first.
    this.vertexPickMode.set(true);
    this.facePickMode.set(false);
    this.holeSidebar.set({});
  }
  cancelHoleSidebar(): void {
    this.holeSidebar.set(null);
    this.vertexPickMode.set(false);
    this.facePickMode.set(false);
    this.holePlacements.set([]);
  }
  /** REQ 1105 — Simple Drill uses Metric/Imperial; the other hole types use
   * the ISO/ANSI screw tables. Swap the standard when crossing over. */
  onHoleTypeChange(type: 'drill' | 'counterbore' | 'countersink' | 'tapped'): void {
    this.holeType.set(type);
    const drillStd = isDrillStandard(this.holeStandard());
    if (type === 'drill' && !drillStd) this.onHoleStandardChange('metric');
    else if (type !== 'drill' && drillStd) this.onHoleStandardChange('iso');
  }
  onHoleStandardChange(std: HoleStandard): void {
    this.holeStandard.set(std);
    // Switching standard invalidates the old size key — reset to the
    // standard's default so the dropdown never lands on a key that
    // doesn't exist in the new table. Overrides cleared too since
    // they were dialed in against the OLD spec values.
    this.holeSize.set(holeDefaultSizeFor(std));
    this.holeDrillDiaOverride.set(null);
    this.holeCboreDiaOverride.set(null);
    this.holeCboreDepthOverride.set(null);
    this.holeCskDiaOverride.set(null);
    this.holeCskAngleOverride.set(null);
  }
  /** Parse an empty-string input as "clear override" so the user can
   * blank the field to fall back to the spec value. Negative or
   * non-finite values are also treated as cleared (the spec table
   * always wins over garbage input). */
  setOverride(field: 'drillDia' | 'cboreDia' | 'cboreDepth' | 'cskDia' | 'cskAngle', raw: string): void {
    const trimmed = (raw ?? '').trim();
    const v = trimmed === '' ? null : Number(trimmed);
    const next = v !== null && Number.isFinite(v) && v > 0 ? v : null;
    switch (field) {
      case 'drillDia':   this.holeDrillDiaOverride.set(next); break;
      case 'cboreDia':   this.holeCboreDiaOverride.set(next); break;
      case 'cboreDepth': this.holeCboreDepthOverride.set(next); break;
      case 'cskDia':     this.holeCskDiaOverride.set(next); break;
      case 'cskAngle':   this.holeCskAngleOverride.set(next); break;
    }
  }
  /** Add a placement when a face is clicked while the Hole sidebar
   * is open. Returns true if consumed. */
  addHoleFacePick(evt: { faceId: string; point: [number, number, number]; normal: [number, number, number] }): boolean {
    if (!this.holeSidebar()) return false;
    const face = this.geometry()?.faces.find(f => f.faceId === evt.faceId);
    let centroid: [number, number, number] = evt.point;
    if (face) {
      let sx = 0, sy = 0, sz = 0, n = 0;
      const pos = face.positions as Float32Array | number[];
      for (let i = 0; i + 2 < pos.length; i += 3) { sx += pos[i]; sy += pos[i + 1]; sz += pos[i + 2]; n++; }
      if (n > 0) centroid = [sx / n, sy / n, sz / n];
    }
    this.holePlacements.set([...this.holePlacements(), {
      faceId: evt.faceId,
      position: evt.point,
      faceCentroid: centroid,
      faceNormal: evt.normal,
    }]);
    return true;
  }
  removeHolePlacementRow(rowId: string): void {
    const idx = Number(rowId.split(':')[1]);
    if (!Number.isInteger(idx)) return;
    this.holePlacements.set(this.holePlacements().filter((_, i) => i !== idx));
  }
  /** "New sketch" from inside the Hole Wizard: start a sketch (preserving the
   * current hole settings + placements), then on exit reopen the wizard and
   * add every sketch point as a hole center. Lets the user lay out holes
   * precisely instead of clicking body vertices. */
  holeNewSketch(): void {
    if (this.readonly()) return;
    this.holeReturnAfterSketch.set(true);
    // Hide the wizard panel while sketching but KEEP placements + settings
    // (cancelHoleSidebar would clear them). Drop the vertex-pick filter so the
    // sketch tools own the click.
    this.holeSidebar.set(null);
    this.vertexPickMode.set(false);
    this.onSketchAction();
  }
  /** Add every non-construction point of a sketch as a hole placement,
   * projected to 3D on the sketch plane with the plane normal as the axis. */
  private ingestSketchPointsAsHoles(sketchId: string): void {
    const sketch = this.doc().sketches[sketchId];
    if (!sketch) return;
    const n = sketch.plane.normal;
    const added = this.holePlacements().slice(0, 0);  // empty, same element type
    for (const e of sketch.state.entities) {
      if (e.kind !== 'point' || e.construction || e.id === ORIGIN_POINT_ID) continue;
      const pos = projectTo3D(sketch.plane, e.x, e.y);
      added.push({ faceId: `sketchpoint:${sketchId}:${e.id}`, position: pos, faceCentroid: pos, faceNormal: n });
    }
    if (added.length) this.holePlacements.set([...this.holePlacements(), ...added]);
  }
  canCommitHole(): boolean {
    if (!this.holeSidebar()) return false;
    if (!this.scopeValid()) return false;
    if (this.holePlacements().length === 0) return false;
    if (this.holeEndKind() === 'blind' && !(this.holeDepth() > 0)) return false;
    if ((this.holeType() === 'drill') !== isDrillStandard(this.holeStandard())) return false;
    try { holeSpec(this.holeStandard(), this.holeSize()); } catch { return false; }
    return true;
  }
  commitHoleSidebar(): void {
    const ctx = this.holeSidebar();
    if (!ctx || !this.canCommitHole()) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const feature: import('../../../cad/lib/types').HoleFeature = {
      id, type: 'hole',
      placements: [...this.holePlacements()],
      holeType: this.holeType(),
      standard: this.holeStandard(),
      size: this.holeSize(),
      endCondition: this.holeEndKind() === 'throughAll'
        ? { kind: 'throughAll' }
        : { kind: 'blind', depth: this.holeDepth() },
      ...(this.holeFlipped() ? { flipped: true } : {}),
      ...(this.holeDrillDiaOverride() !== null ? { drillDiameterOverride: this.holeDrillDiaOverride()! } : {}),
      ...(this.holeCboreDiaOverride() !== null ? { counterboreDiameterOverride: this.holeCboreDiaOverride()! } : {}),
      ...(this.holeCboreDepthOverride() !== null ? { counterboreDepthOverride: this.holeCboreDepthOverride()! } : {}),
      ...(this.holeCskDiaOverride() !== null ? { countersinkDiameterOverride: this.holeCskDiaOverride()! } : {}),
      ...(this.holeCskAngleOverride() !== null ? { countersinkAngleOverride: this.holeCskAngleOverride()! } : {}),
      bodyIds: this._scopeBodyIds(),
      createdAt: Date.now(),
    };
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this.cancelHoleSidebar();
    this.save();
  }
  private _editHole(feature: import('../../../cad/lib/types').HoleFeature) {
    this.holeType.set(feature.holeType);
    this.holeStandard.set(feature.standard);
    this.holeSize.set(feature.size);
    // REQ 1105 — a pre-existing Simple Drill on the ISO/ANSI tables becomes a
    // Metric drill of the SAME resolved Ø (override or clearance), so the
    // geometry is unchanged.
    let legacyDrillDia: number | null = null;
    if (feature.holeType === 'drill' && !isDrillStandard(feature.standard)) {
      try {
        legacyDrillDia = feature.drillDiameterOverride && feature.drillDiameterOverride > 0
          ? feature.drillDiameterOverride : holeSpec(feature.standard, feature.size).clearanceDrillDiameter;
      } catch { legacyDrillDia = null; }
      this.holeStandard.set('metric');
      this.holeSize.set(String(legacyDrillDia ?? 3) as HoleSizeKey);
    }
    this.holeEndKind.set(feature.endCondition.kind);
    this.holeDepth.set(feature.endCondition.kind === 'blind' ? feature.endCondition.depth : 10);
    this.holeFlipped.set(feature.flipped === true);
    this.holePlacements.set([...feature.placements]);
    this.holeDrillDiaOverride.set(legacyDrillDia !== null ? null : feature.drillDiameterOverride ?? null);
    this.holeCboreDiaOverride.set(feature.counterboreDiameterOverride ?? null);
    this.holeCboreDepthOverride.set(feature.counterboreDepthOverride ?? null);
    this.holeCskDiaOverride.set(feature.countersinkDiameterOverride ?? null);
    this.holeCskAngleOverride.set(feature.countersinkAngleOverride ?? null);
    this.vertexPickMode.set(true);
    this.facePickMode.set(true);
    this.holeSidebar.set({ editingFeatureId: feature.id });
  }
  /** Add a placement at an existing vertex. The face under the
   * cursor (if any) supplies the hole axis; if the vertex was
   * picked without a co-located face hit we have no axis and the
   * pick is rejected with a notification. */
  addHoleVertexPick(evt: { vertexId: string; position: [number, number, number]; faceNormal?: [number, number, number] }): boolean {
    if (!this.holeSidebar()) return false;
    if (!evt.faceNormal) {
      this.errors.showError('Hole: could not determine the hole axis at this vertex. Hover over a face and try again.');
      return false;
    }
    this.holePlacements.set([...this.holePlacements(), {
      faceId: `vertex:${evt.vertexId}`,
      position: evt.position,
      faceCentroid: evt.position,
      faceNormal: evt.faceNormal,
    }]);
    return true;
  }
  /** Routed from cad-viewer's `facePickedAt` output. Currently the
   * only consumer is the Hole sidebar; other sidebars (datum, shell,
   * combine) keep using the legacy `facePicked` (id-only) signal. */
  onFacePickedAt(evt: { faceId: string; point: [number, number, number]; normal: [number, number, number] }): void {
    // REQ 920 — new-child-part origin pick: the exact 3D hit point on a
    // component face (assembly world frame). The picked component becomes
    // the anchor — a lock mate ties the new part to it.
    if (this.mode() === 'pick-child-origin') {
      const scoped = parseScopedId(evt.faceId);
      // REQ 933 — carry the picked face normal so the dialog can offer
      // "Align Z to face" for the new part's orientation.
      this.openNewChildPartDialog(evt.point, scoped ? scoped.instanceId : null, evt.normal ?? null);
      return;
    }
    // Hole placement is points-only now (#1), so face picks no longer drop a
    // hole. Kept for any future facePickedAt consumers.
    void evt;
  }
  /** Routed from cad-viewer's `vertexPickedAt` output. Hole sidebar
   * uses this so clicking an existing body vertex snaps the hole
   * placement to that vertex's exact coordinates. */
  onVertexPickedAt(evt: { vertexId: string; position: [number, number, number]; faceNormal?: [number, number, number] }): void {
    // REQ 920 — new-child-part origin pick: a skeleton sketch point
    // (`sketch:<sid>/<pid>`, assembly frame → grounded) or a component body
    // vertex (`inst::v…` scoped → lock-mated to that component).
    if (this.mode() === 'pick-child-origin') {
      const scoped = parseScopedId(evt.vertexId);
      this.openNewChildPartDialog(evt.position, scoped ? scoped.instanceId : null);
      return;
    }
    if (this.holeSidebar()) {
      this.addHoleVertexPick(evt);
    }
  }

  onShellAction(): void {
    if (this.readonly()) return;
    if (this.shellSidebar()) {
      this.cancelShellSidebar();
      return;
    }
    this._resetShellInputs();
    this.facePickMode.set(true);
    this.shellSidebar.set({});
  }

  private _resetShellInputs(): void {
    this.shellFaces.set([]);
    this.shellThickness.set(2);
    this.shellThicknessExpression.set(null);
    this.shellDirection.set('inward');
  }

  cancelShellSidebar(): void {
    this.shellSidebar.set(null);
    this.facePickMode.set(false);
    this._resetShellInputs();
  }

  /** Route a face pick to the shell sidebar's face list. Captures a
   * fallbackPlane snapshot (centroid + outward normal) so the kernel
   * can match by geometry even after upstream regens renumber faces.
   * Returns true when the pick was consumed. Subsequent clicks on the
   * same face TOGGLE — picking an already-picked face removes it. */
  addShellFacePick(faceId: string, fallbackPlane: Plane3): boolean {
    if (!this.shellSidebar()) return false;
    const cur = this.shellFaces();
    const existingIdx = cur.findIndex(f => f.faceId === faceId);
    if (existingIdx >= 0) {
      this.shellFaces.set(cur.filter((_, i) => i !== existingIdx));
      return true;
    }
    this.shellFaces.set([...cur, {
      faceId,
      fallbackPlane: { origin: fallbackPlane.origin, normal: fallbackPlane.normal },
    }]);
    return true;
  }

  removeShellFace(rowId: string): void {
    // rowId format: `face:<index>`
    const idx = Number(rowId.split(':')[1]);
    if (!Number.isInteger(idx)) return;
    this.shellFaces.set(this.shellFaces().filter((_, i) => i !== idx));
  }

  canCommitShell(): boolean {
    if (!this.shellSidebar()) return false;
    if (this.shellFaces().length === 0) return false;
    const t = this.shellThickness();
    if (!Number.isFinite(t) || t <= 0) return false;
    return true;
  }

  commitShellSidebar(): void {
    const ctx = this.shellSidebar();
    if (!ctx || !this.canCommitShell()) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    const feature: import('../../../cad/lib/types').ShellFeature = {
      id,
      type: 'shell',
      faces: this.shellFaces().map(f => ({
        faceId: f.faceId,
        fallbackPlane: {
          origin: [f.fallbackPlane.origin[0], f.fallbackPlane.origin[1], f.fallbackPlane.origin[2]],
          normal: [f.fallbackPlane.normal[0], f.fallbackPlane.normal[1], f.fallbackPlane.normal[2]],
        },
        ...(typeof f.thickness === 'number' ? { thickness: f.thickness } : {}),
      })),
      thickness: this.shellThickness(),
      direction: this.shellDirection(),
      createdAt: Date.now(),
    };
    if (ctx.editingFeatureId) {
      this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    // Persist the thickness expression. Same equations-doc path as
    // other features so the Σ badge + global variables apply.
    let next = this.equations();
    const expr = this.shellThicknessExpression();
    next = expr === null
      ? removeEquation(next, `feature.${id}.thickness`)
      : setEquation(next, `feature.${id}.thickness`, expr);
    this.equations.set(next);
    this.cancelShellSidebar();
    this.save();
  }

  /** Re-open the Shell sidebar populated with an existing feature's
   * state. Rollback bar will move to before the shell (via the pattern
   * exclusion path in editRollbackTarget — extended below). */
  private _editShell(feature: import('../../../cad/lib/types').ShellFeature) {
    this._resetShellInputs();
    this.shellFaces.set(feature.faces.map(f => ({ ...f })));
    this.shellThickness.set(feature.thickness);
    this.shellThicknessExpression.set(this.featureEquation(`feature.${feature.id}.thickness`));
    this.shellDirection.set(feature.direction);
    this.facePickMode.set(true);
    this.shellSidebar.set({ editingFeatureId: feature.id });
  }

  // ── Pattern handlers — REQ 658 ─────────────────────────────────────

  onMirrorAction(): void { this._openPatternSidebar('mirror'); }
  onLinearPatternAction(): void { this._openPatternSidebar('linearPattern'); }
  onCircularPatternAction(): void { this._openPatternSidebar('circularPattern'); }

  private _openPatternSidebar(
    kind: 'mirror' | 'linearPattern' | 'circularPattern',
    editingFeatureId?: string,
  ): void {
    if (this.readonly()) return;
    const cur = this.patternSidebar();
    if (cur && cur.kind === kind && !editingFeatureId) {
      this.cancelPatternSidebar();
      return;
    }
    this._resetPatternInputs();
    // Features already selected in the tree become the seeds (SolidWorks).
    const patternable = new Set(this.patternableSeedFeatures().map(f => f.id));
    this.patternSeedFeatureIds.set([...this.selectedFeatures()].filter(id => patternable.has(id)));
    this.patternSidebar.set({ kind, editingFeatureId });
    this.setPatternPickTarget(kind === 'mirror' ? 'plane' : 'seeds');
  }

  /** Which pattern/mirror box the next viewer face click fills. */
  patternPickTarget = signal<'plane' | 'seeds'>('plane');
  setPatternPickTarget(t: 'plane' | 'seeds'): void {
    this.patternPickTarget.set(t);
    this.facePickMode.set(true);
  }
  setPatternSeedKind(kind: 'features' | 'bodies'): void {
    this.patternSeedKind.set(kind);
    if (this.patternSidebar()?.kind !== 'mirror' || this.patternPlaneRef()) this.setPatternPickTarget('seeds');
  }
  /** One row per seed feature, labelled like the seed list. */
  patternSeedRows = computed<SelectionRow[]>(() => {
    const info = new Map(this.patternableSeedFeatures().map(f => [f.id, f]));
    return this.patternSeedFeatureIds().map(id => ({ id, label: info.get(id)?.label ?? id, icon: info.get(id)?.icon ?? 'widgets' }));
  });
  /** A feature clicked in the tree or (through its face) in the viewer. */
  pickPatternSeed(featureId: string): void {
    if (!this.patternableSeedFeatures().some(f => f.id === featureId)) {
      this.errors.showError('That feature can\'t be mirrored or patterned here — pick an earlier feature that adds or removes material.');
      return;
    }
    this.togglePatternSeed(featureId);
  }

  private _resetPatternInputs(): void {
    this.patternPlaneRef.set(null);
    this.patternDir1AxisId.set('x_axis');
    this.patternDir1Spacing.set(10);
    this.patternDir1SpacingExpression.set(null);
    this.patternDir1Count.set(3);
    this.patternDir1CountExpression.set(null);
    this.patternDir1Flipped.set(false);
    this.patternDir2Enabled.set(false);
    this.patternDir2AxisId.set('y_axis');
    this.patternDir2Spacing.set(10);
    this.patternDir2SpacingExpression.set(null);
    this.patternDir2Count.set(2);
    this.patternDir2CountExpression.set(null);
    this.patternDir2Flipped.set(false);
    this.patternCircAxisId.set('z_axis');
    for (const slot of ['dir1', 'dir2', 'circ'] as const) this._clearAxisEdge(slot);
    this.patternCircCount.set(4);
    this.patternCircCountExpression.set(null);
    this.patternCircMode.set('equalSpacing');
    this.patternCircAngleDeg.set(360);
    this.patternCircAngleExpression.set(null);
    this.patternCircFlipped.set(false);
    this.patternSeedKind.set('features');
    this.patternSeedFeatureIds.set([]);
    this.patternGeometryPattern.set(true);
    this.mirrorBodyBodyIds.set([]);
    this.mirrorBodyKeepOriginals.set(true);
    this.mirrorBodyMerge.set(false);
  }

  cancelPatternSidebar(): void {
    this.patternSidebar.set(null);
    this.facePickMode.set(false);
    this._resetPatternInputs();
  }

  /** Set the mirror plane from a datum plane clicked in the viewer or tree. */
  setPatternPlaneFromDatum(datumId: string): void {
    this.patternPlaneRef.set({ kind: 'datum', datumId });
    this._advancePatternToSeeds();
  }
  /** Plane set → next clicks pick what to mirror, unless already picked. */
  private _advancePatternToSeeds(): void {
    const none = this.patternSeedKind() === 'features' ? this.patternSeedFeatureIds().length === 0 : this.mirrorBodyBodyIds().length === 0;
    if (none) this.setPatternPickTarget('seeds');
  }

  /** Route a face pick to the active pattern sidebar's plane slot.
   * Called from the editor's onFacePicked dispatch. Returns true when
   * the pick was consumed. */
  addPatternFacePick(faceId: string, fallbackPlane: Plane3): boolean {
    const ctx = this.patternSidebar();
    if (!ctx || ctx.kind !== 'mirror') return false;
    this.patternPlaneRef.set({ kind: 'face', faceId, fallbackPlane });
    this._advancePatternToSeeds();
    return true;
  }

  canCommitPattern(): boolean {
    const ctx = this.patternSidebar();
    if (!ctx) return false;
    // Feature mode needs at least one seed feature selected; Mirror's
    // Bodies mode needs at least one body.
    if (this.patternSeedKind() === 'features' && this.patternSeedFeatureIds().length === 0) return false;
    if (this.patternSeedKind() === 'bodies' && ctx.kind === 'mirror' && this.mirrorBodyBodyIds().length === 0) return false;
    if (ctx.kind === 'mirror') {
      const ref = this.patternPlaneRef();
      if (!ref) return false;
      const snap = this._resolvePlaneRefSnapshot(ref);
      return snap !== null;
    }
    if (ctx.kind === 'linearPattern') {
      if (!this.axisFor('dir1') || (this.patternDir2Enabled() && !this.axisFor('dir2'))) return false;
      const c1 = this.patternDir1Count();
      if (!Number.isInteger(c1) || c1 < 1) return false;
      if (c1 >= 2 && (!Number.isFinite(this.patternDir1Spacing()) || this.patternDir1Spacing() === 0)) return false;
      if (this.patternDir2Enabled()) {
        const c2 = this.patternDir2Count();
        if (!Number.isInteger(c2) || c2 < 1) return false;
        if (c2 >= 2 && (!Number.isFinite(this.patternDir2Spacing()) || this.patternDir2Spacing() === 0)) return false;
      }
      return true;
    }
    if (ctx.kind === 'circularPattern') {
      if (!this.axisFor('circ')) return false;
      const c = this.patternCircCount();
      if (!Number.isInteger(c) || c < 2) return false;
      if (!Number.isFinite(this.patternCircAngleDeg())) return false;
      return true;
    }
    return false;
  }

  /** Resolve a PlaneRef to its Plane3 snapshot using current geometry.
   * Returns null when the ref can't be resolved (face ID stale and no
   * fallback). For datum refs, falls back to the origin planes. */
  private _resolvePlaneRefSnapshot(ref: PlaneRef): Plane3 | null {
    const geom = this.geometry() ?? { datums: [], faces: [], topology: { vertices: [], edges: [] } };
    return resolvePlaneRef(ref, geom);
  }

  /** Snapshot for an origin axis. Phase 1 supports only the three
   * origin axes; edge-derived axes follow later. */
  private _originAxisSnapshot(axisId: 'x_axis' | 'y_axis' | 'z_axis'): { origin: [number, number, number]; direction: [number, number, number] } {
    const dir: [number, number, number] = axisId === 'x_axis' ? [1, 0, 0]
      : axisId === 'y_axis' ? [0, 1, 0]
      : [0, 0, 1];
    return { origin: [0, 0, 0], direction: dir };
  }

  /** Pattern / Move-Copy axis edges picked in the viewer, per slot. */
  axisEdges = signal<Partial<Record<AxisSlot, EdgeRef3D>>>({});
  /** Slot whose selection box is waiting for an edge or datum-axis click. */
  axisEdgePickSlot = signal<AxisSlot | null>(null);

  private _axisChoice(slot: AxisSlot) {
    return slot === 'dir1' ? this.patternDir1AxisId
      : slot === 'dir2' ? this.patternDir2AxisId
      : slot === 'circ' ? this.patternCircAxisId
      : this.moveCopyAxisId;
  }

  /** One selection-box row per axis slot: the picked datum axis or edge. */
  axisRows = computed<Record<AxisSlot, SelectionRow[]>>(() => {
    const edges = this.axisEdges();
    const row = (slot: AxisSlot): SelectionRow[] => {
      const choice = this._axisChoice(slot)();
      if (choice !== 'edge') return [{ id: slot, label: `${choice[0].toUpperCase()} axis`, icon: 'north_east' }];
      const e = edges[slot];
      if (!e) return [];
      const len = Math.hypot(e.end[0] - e.start[0], e.end[1] - e.start[1], e.end[2] - e.start[2]);
      return [{ id: slot, label: 'Edge', detail: `${len.toFixed(2)} mm`, icon: 'horizontal_rule' }];
    };
    return { dir1: row('dir1'), dir2: row('dir2'), circ: row('circ'), moveCopy: row('moveCopy') };
  });

  toggleAxisPick(slot: AxisSlot): void {
    if (this.axisEdgePickSlot() === slot) {
      this.axisEdgePickSlot.set(null);
      this.edgePickMode.set(false);
    } else {
      this.beginAxisEdgePick(slot);
    }
  }

  /** Remove the slot's axis and wait for a new one. */
  clearAxis(slot: AxisSlot): void {
    this._axisChoice(slot).set('edge');
    this._clearAxisEdge(slot);
    this.beginAxisEdgePick(slot);
  }

  beginAxisEdgePick(slot: AxisSlot): void {
    this.axisEdgePickSlot.set(slot);
    this.edgePickMode.set(true);
  }

  /** Routed from onEdgePicked. Returns true when an axis slot took it. */
  private addAxisEdgePick(rec: { isStraight: boolean; endpoints: [[number, number, number], [number, number, number]] }): boolean {
    const slot = this.axisEdgePickSlot();
    if (!slot) return false;
    if (!rec.isStraight) {
      this.errors.showError('Pick a straight edge for the axis.');
      return true;
    }
    this._axisChoice(slot).set('edge');
    this.axisEdges.set({ ...this.axisEdges(), [slot]: { start: rec.endpoints[0], end: rec.endpoints[1] } });
    this.axisEdgePickSlot.set(null);
    this.edgePickMode.set(false);
    return true;
  }

  private _clearAxisEdge(slot: AxisSlot): void {
    const { [slot]: _, ...rest } = this.axisEdges();
    this.axisEdges.set(rest);
    if (this.axisEdgePickSlot() === slot) {
      this.axisEdgePickSlot.set(null);
      this.edgePickMode.set(false);
    }
  }

  private _loadAxis(slot: AxisSlot, ref: AxisRef): void {
    if (ref.kind === 'edge') {
      this._axisChoice(slot).set('edge');
      this.axisEdges.set({ ...this.axisEdges(), [slot]: ref.edgeRef });
    } else {
      this._axisChoice(slot).set(ref.axisId);
    }
  }

  /** axisRef + snapshot for a slot, or null while it has no axis. */
  axisFor(slot: AxisSlot): { axisRef: AxisRef; axisSnapshot: AxisSnapshot } | null {
    const choice = this._axisChoice(slot)();
    if (choice !== 'edge') return { axisRef: { kind: 'originAxis', axisId: choice }, axisSnapshot: this._originAxisSnapshot(choice) };
    const e = this.axisEdges()[slot];
    if (!e) return null;
    const d = [e.end[0] - e.start[0], e.end[1] - e.start[1], e.end[2] - e.start[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-9) return null;
    return {
      axisRef: { kind: 'edge', edgeRef: { start: e.start, end: e.end } },
      axisSnapshot: { origin: e.start, direction: [d[0] / len, d[1] / len, d[2] / len] },
    };
  }

  commitPatternSidebar(): void {
    const ctx = this.patternSidebar();
    if (!ctx || !this.canCommitPattern()) return;
    const tree = this.featureTree();
    const seq = tree.nextFeatureSeq;
    const id = ctx.editingFeatureId || newFeatureId();
    let feature: import('../../../cad/lib/types').Feature | null = null;
    // REQ 822 — feature mode carries the seed selection; body mode omits it.
    const seedFields = this.patternSeedKind() === 'features'
      ? {
          seedKind: 'features' as const,
          seedFeatureIds: [...this.patternSeedFeatureIds()],
          // Geometry pattern only applies to feature-mode seeds (REQ 841).
          // Persist the explicit boolean — default is ON, so an opt-out must be
          // written as `false` (absent is treated as ON by the backend).
          geometryPattern: this.patternGeometryPattern(),
        }
      : {};

    if (ctx.kind === 'mirror' && this.patternSeedKind() === 'bodies') {
      // REQ 1031 — Bodies mode is a Mirror Body feature.
      const ref = this.patternPlaneRef()!;
      const keep = this.mirrorBodyKeepOriginals();
      const mb: import('../../../cad/lib/types').MirrorBodyFeature = {
        id, type: 'mirrorBody',
        bodyIds: [...this.mirrorBodyBodyIds()],
        planeRef: ref,
        planeSnapshot: this._resolvePlaneRefSnapshot(ref)!,
        keepOriginals: keep,
        ...(keep && this.mirrorBodyMerge() ? { merge: true } : {}),
        createdAt: Date.now(),
      };
      feature = mb;
    } else if (ctx.kind === 'mirror') {
      const ref = this.patternPlaneRef()!;
      const snap = this._resolvePlaneRefSnapshot(ref)!;
      const mirror: import('../../../cad/lib/types').MirrorFeatureFeature = {
        id,
        type: 'mirror',
        planeRef: ref,
        planeSnapshot: snap,
        ...seedFields,
        createdAt: Date.now(),
      };
      feature = mirror;
    } else if (ctx.kind === 'linearPattern') {
      const direction1: import('../../../cad/lib/types').LinearPatternDirection = {
        ...this.axisFor('dir1')!,
        spacing: this.patternDir1Spacing(),
        count: this.patternDir1Count(),
        flipped: this.patternDir1Flipped(),
      };
      let direction2: import('../../../cad/lib/types').LinearPatternDirection | undefined;
      if (this.patternDir2Enabled()) {
        direction2 = {
          ...this.axisFor('dir2')!,
          spacing: this.patternDir2Spacing(),
          count: this.patternDir2Count(),
          flipped: this.patternDir2Flipped(),
        };
      }
      const lin: import('../../../cad/lib/types').LinearPatternFeature = {
        id,
        type: 'linearPattern',
        direction1,
        direction2,
        ...seedFields,
        createdAt: Date.now(),
      };
      feature = lin;
    } else if (ctx.kind === 'circularPattern') {
      const circ: import('../../../cad/lib/types').CircularPatternFeature = {
        id,
        type: 'circularPattern',
        ...this.axisFor('circ')!,
        count: this.patternCircCount(),
        mode: this.patternCircMode(),
        angleDeg: this.patternCircAngleDeg(),
        flipped: this.patternCircFlipped(),
        ...seedFields,
        createdAt: Date.now(),
      };
      feature = circ;
    }
    if (!feature) return;

    if (ctx.editingFeatureId) {
      const prev = tree.features.find(f => f.id === id);
      if (prev && prev.type !== feature.type) {
        // Switching Mirror between Features and Bodies changes the feature
        // type: replace it in place, keeping its name and tree state.
        const keep = prev as { name?: string; visible?: boolean; suppressed?: boolean };
        const replaced = { ...feature, name: keep.name, visible: keep.visible, suppressed: keep.suppressed } as import('../../../cad/lib/types').Feature;
        this.featureTree.set({ ...tree, features: tree.features.map(f => f.id === id ? replaced : f) });
      } else {
        this.featureTree.set(updateFeatureParam<any>(this.featureTree(), id, feature as any));
      }
    } else {
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
    }
    this._writePatternEquations(id);
    this.cancelPatternSidebar();
    this.save();
  }

  /** Persist the in-flight pattern-sidebar expressions into the
   * equations doc. Linear has up to four expressions (dir1 spacing /
   * count + dir2 spacing / count); circular has two (angle + count).
   * Mirror has none. Removes entries for inputs the user cleared so
   * stale expressions don't linger when toggling dir 2 off / on. */
  private _writePatternEquations(featureId: string): void {
    let next = this.equations();
    const ctx = this.patternSidebar();
    const kind = ctx?.kind ?? null;
    const writeOrClear = (key: string, expr: string | null) => {
      next = expr === null ? removeEquation(next, key) : setEquation(next, key, expr);
    };
    if (kind === 'linearPattern') {
      writeOrClear(`feature.${featureId}.direction1.spacing`, this.patternDir1SpacingExpression());
      writeOrClear(`feature.${featureId}.direction1.count`, this.patternDir1CountExpression());
      if (this.patternDir2Enabled()) {
        writeOrClear(`feature.${featureId}.direction2.spacing`, this.patternDir2SpacingExpression());
        writeOrClear(`feature.${featureId}.direction2.count`, this.patternDir2CountExpression());
      } else {
        // Dir2 was disabled — strip any leftover dir2 equations from a
        // prior edit so they don't sit orphaned in the doc.
        next = removeEquation(next, `feature.${featureId}.direction2.spacing`);
        next = removeEquation(next, `feature.${featureId}.direction2.count`);
      }
    } else if (kind === 'circularPattern') {
      writeOrClear(`feature.${featureId}.angle`, this.patternCircAngleExpression());
      writeOrClear(`feature.${featureId}.count`, this.patternCircCountExpression());
    }
    this.equations.set(next);
  }

  /** Open the Measure sidebar (or close it if already open). Auto-
   * enters vertex + edge + face pick modes so the user's next click in
   * the viewer adds to the measurement set. Closing clears the picks. */
  onMeasureAction(): void {
    if (this.measureSidebar()) {
      this.closeMeasureSidebar();
      return;
    }
    this.measureItems.set([]);
    this.vertexPickMode.set(true);
    this.edgePickMode.set(true);
    this.facePickMode.set(true);
    this.measureSidebar.set(true);
  }

  closeMeasureSidebar(): void {
    this.measureSidebar.set(false);
    this.vertexPickMode.set(false);
    this.edgePickMode.set(false);
    this.facePickMode.set(false);
    this.measureItems.set([]);
  }

  /** Add a picked entity to the measurement set, or toggle-deselect if
   * the same entity is clicked again. */
  addMeasureItem(item: MeasureItem): void {
    const cur = this.measureItems();
    const sameKey = (a: MeasureItem, b: MeasureItem) => a.kind === b.kind && a.id === b.id;
    if (cur.some(c => sameKey(c, item))) {
      this.measureItems.set(cur.filter(c => !sameKey(c, item)));
      return;
    }
    this.measureItems.set([...cur, item]);
  }

  removeMeasureItem(rowId: string): void {
    // rowId is the item's `kind:id` composite (see measureSelectionRows).
    const [kind, ...rest] = rowId.split(':');
    const id = rest.join(':');
    this.measureItems.set(this.measureItems().filter(i => !(i.kind === kind && i.id === id)));
  }

  /** Picked face ids from any active picker (Measure or Fillet/
   * Chamfer / Shell). Drives the viewer's sticky `pickedFaceIds`
   * highlight so the user sees every face already in the selection
   * set without having to hover it.  */
  pickedFaceIdsForViewer = computed<Set<string>>(() => {
    const out = new Set<string>();
    if (this.measureSidebar()) {
      for (const it of this.measureItems()) {
        if (it.kind === 'face') out.add(it.id);
      }
    }
    if (this.edgeBlendSidebar()) {
      // Face-expanded edges carry the face id on each row; one face
      // → many edges in the underlying list but a single id in the
      // highlight set.
      for (const e of this.edgeBlendEdges()) {
        if (e.faceId) out.add(e.faceId);
      }
    }
    if (this.shellSidebar()) {
      for (const f of this.shellFaces()) out.add(f.faceId);
    }
    // When a face-hosted sketch is selected in the tree (and no face-pick
    // sidebar is taking over the highlight), light up its host face in 3D so
    // the user can SEE which face the sketch lives on. The resolved faceId
    // comes from regen (the host's structured name → current geometry face).
    // A sketch whose host face no longer exists has no entry, so it highlights
    // nothing — the missing highlight (plus the dangling row indicator) is the
    // signal that the reference is gone.
    if (!this.measureSidebar() && !this.edgeBlendSidebar() && !this.shellSidebar()) {
      const hostFaces = this.sketchHostFaces();
      for (const sid of this.sketchesToInspect()) {
        const faceId = hostFaces[sid];
        if (faceId) out.add(faceId);
      }
    }
    return out;
  });

  /** Sketches whose host face we highlight in the viewer. We DON'T highlight
   * while editing the sketch (the reference-face fill is distracting and the
   * Sketch Plane panel already names it) — only when inspecting a sketch via
   * the tree. */
  sketchesToInspect = computed<Set<string>>(() => {
    if (this.activeSketchId() !== null) return new Set<string>();
    return new Set(this.selectedSketches());
  });

  /** The sketch shown in the Sketch Plane panel — the one being edited. */
  inspectedSketchId = computed<string | null>(() => this.activeSketchId());

  /** One-row selection for the edited sketch's host plane or face, fed to the
   * standard `<cad-selection-list>`. Shows the face's feature label, and flags
   * "(missing)" when the host no longer exists (its feature was deleted). */
  inspectedSketchPlaneRows = computed<SelectionRow[]>(() => {
    const sid = this.inspectedSketchId();
    if (!sid) return [];
    const sk = this.doc().sketches[sid];
    if (!sk || !sk.hostId) return [];
    if (sk.hostId.startsWith('datum:')) {
      return [{
        id: sk.hostId,
        label: sk.hostId.substring('datum:'.length).replace(/_/g, ' '),
        icon: 'filter_none',
        tooltip: 'Change reference plane',
      }];
    }
    const missing = this.missingHostSketchIds().has(sid);
    return [{
      id: sk.hostId,
      label: this.hostPlaneLabel(sk.hostId) + (missing ? ' (missing)' : ''),
      icon: missing ? 'link_off' : 'crop_square',
      tooltip: missing ? 'This face no longer exists — click to re-pick' : 'Change reference face',
    }];
  });

  /** Sketch ids whose face host no longer exists. This mirrors the backend's
   * `danglingSketchIds` verbatim — the backend is authoritative because it
   * resolves each host face against the CUMULATIVE faceMap (every face id ever
   * produced during regen) plus a coincident-parallel geometric fallback.
   *
   * We do NOT re-derive this on the frontend from the final geometry. A
   * tempting heuristic — "the host feature's id base must appear among the
   * current faces" — is wrong: every fuse/merge re-tags the WHOLE resulting
   * body's faces under the composing feature's id, so an earlier feature's
   * base disappears from the final geometry even though its face physically
   * persists. That heuristic false-flagged every face-hosted sketch on any
   * multi-feature merged body. */
  missingHostSketchIds = computed<Set<string>>(() => new Set(this.danglingSketchIds()));

  /** Human label for a sketch hostId (`datum:xy_plane` or `face:{json}`). */
  private hostPlaneLabel(hostId: string): string {
    if (hostId.startsWith('datum:')) return hostId.substring('datum:'.length).replace(/_/g, ' ');
    if (hostId.startsWith('face:')) {
      try {
        const o = JSON.parse(hostId.substring('face:'.length)) as { feature_id?: string; role?: string; sub_index?: number };
        const feat = (o.feature_id || '?').split('#')[0];
        const role = o.role === 'cap_top' || o.role === 'cap-top' ? 'top'
          : o.role === 'cap_bottom' || o.role === 'cap-bottom' ? 'bottom'
          : (o.role || 'face');
        const sub = o.role === 'side' && o.sub_index !== undefined ? ` #${o.sub_index}` : '';
        return `Face ${feat} ${role}${sub}`;
      } catch { return 'Face'; }
    }
    return hostId;
  }

  /** Begin re-picking the edited sketch's reference plane/face from the Sketch
   * Plane panel. Re-uses the same pick flow as the tree context menu. */
  changeInspectedSketchHost() {
    const sid = this.inspectedSketchId();
    if (sid) this._beginChangeSketchHost(sid);
  }

  /** Clear-all handlers for the sketch-tool selection lists (templates can't
   * call `new Set()`). */
  clearFilletCorners() { this.sketchEditorRef()?.filletCorners.set(new Set()); }
  clearChamferCorners() { this.sketchEditorRef()?.chamferCorners.set(new Set()); }
  clearMirrorEntities() { this.sketchEditorRef()?.selected.set(new Set()); }

  /** Live preview for the Shell sidebar (REQ 659). Returns the set of
   * face IDs the user has picked so far so the viewer can paint them
   * in a distinct "removed" overlay color — visually communicates
   * "these faces will be cut away" before commit. Null clears the
   * overlay. */
  shellPreview = computed<{ faceIds: string[]; thickness: number; direction: 'inward' | 'outward' } | null>(() => {
    if (!this.shellSidebar()) return null;
    const faces = this.shellFaces();
    if (faces.length === 0) return null;
    return {
      faceIds: faces.map(f => f.faceId),
      thickness: this.shellThickness(),
      direction: this.shellDirection(),
    };
  });

  /** Picked edge ids — Measure picks AND Fillet/Chamfer picks. */
  pickedEdgeIdsForViewer = computed<Set<string>>(() => {
    const out = new Set<string>();
    if (this.measureSidebar()) {
      for (const it of this.measureItems()) {
        if (it.kind === 'edge') out.add(it.id);
      }
    }
    if (this.edgeBlendSidebar()) {
      for (const e of this.edgeBlendEdges()) {
        // Face-expanded edges already show as the highlighted face; we
        // skip individually highlighting them so the user sees the
        // face-blue tint rather than N edge overlays on top of it.
        if (!e.faceId) out.add(e.edgeId);
      }
    }
    // Select-mode model-edge relation target (coincident-to-edge) — keep it
    // highlighted so the user sees what Coincident will attach to.
    const selEdge = this.sketchEditorRef()?.selectedExternalEdgeId();
    if (selEdge) out.add(selEdge);
    return out;
  });

  /** Picked vertex ids — Measure only (other sidebars don't pick
   * vertices). */
  pickedVertexIdsForViewer = computed<Set<string>>(() => {
    const out = new Set<string>();
    if (this.measureSidebar()) {
      for (const it of this.measureItems()) {
        if (it.kind === 'vertex') out.add(it.id);
      }
    }
    return out;
  });

  /** SelectionRow projection of measureItems for `<cad-selection-list>`. */
  measureSelectionRows = computed<SelectionRow[]>(() => {
    return this.measureItems().map((i, idx) => {
      if (i.kind === 'vertex') return { id: `vertex:${i.id}`, label: `Vertex ${idx + 1}`, icon: 'place' };
      if (i.kind === 'edge') return { id: `edge:${i.id}`, label: `Edge ${idx + 1}`, icon: 'timeline' };
      return { id: `face:${i.id}`, label: `Face ${idx + 1}`, icon: 'crop_square' };
    });
  });

  /** Build a `MeasureItem` for a picked face: derive surface area
   * (sum of triangle areas from the mesh indices), centroid (mean of
   * mesh vertex positions), and outward normal for flat faces (from
   * the first triangle's vertex normals). */
  private _measureItemFromFace(faceId: string, face: { positions: Float32Array; normals: Float32Array; indices: Uint32Array; isFlat?: boolean }): MeasureItem {
    const positions = face.positions;
    const normals = face.normals;
    const indices = face.indices;
    const isFlat = face.isFlat === true;
    // Centroid: mean of all mesh vertices.
    let cx = 0, cy = 0, cz = 0, n = 0;
    for (let i = 0; i + 2 < positions.length; i += 3) {
      cx += positions[i];
      cy += positions[i + 1];
      cz += positions[i + 2];
      n++;
    }
    const centroid: [number, number, number] | undefined = n > 0
      ? [cx / n, cy / n, cz / n]
      : undefined;
    // Surface area: sum of triangle areas = 0.5 * |edge1 × edge2|.
    let area = 0;
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const i0 = indices[t] * 3, i1 = indices[t + 1] * 3, i2 = indices[t + 2] * 3;
      const ax = positions[i1] - positions[i0];
      const ay = positions[i1 + 1] - positions[i0 + 1];
      const az = positions[i1 + 2] - positions[i0 + 2];
      const bx = positions[i2] - positions[i0];
      const by = positions[i2 + 1] - positions[i0 + 1];
      const bz = positions[i2 + 2] - positions[i0 + 2];
      const cxn = ay * bz - az * by;
      const cyn = az * bx - ax * bz;
      const czn = ax * by - ay * bx;
      area += 0.5 * Math.hypot(cxn, cyn, czn);
    }
    // Outward normal: for flat faces, every vertex normal points the
    // same direction, so reading the first is fine. For curved faces
    // we leave it undefined so the compute knows not to emit plane
    // calculations.
    let normal: [number, number, number] | undefined;
    if (isFlat && normals.length >= 3) {
      normal = [normals[0], normals[1], normals[2]];
    }
    return {
      kind: 'face',
      id: faceId,
      isFlat,
      ...(typeof area === 'number' && isFinite(area) ? { area } : {}),
      ...(centroid ? { centroid } : {}),
      ...(normal ? { normal } : {}),
    };
  }

  private _openEdgeBlendSidebar(kind: 'fillet' | 'chamfer', editingFeatureId?: string): void {
    if (this.readonly()) return;
    if (!this.hasAdditiveBody()) {
      this.errors.showError(`${kind === 'fillet' ? 'Fillet' : 'Chamfer'} needs an existing body to operate on. Add an Extrude / Revolve / Sweep first.`);
      return;
    }
    this.edgeBlendValue.set(kind === 'fillet' ? 2 : 1);
    this.edgeBlendValueExpression.set(null);
    this.edgeBlendEdges.set([]);
    this.edgeBlendChamferMode.set('equal');
    this.edgeBlendDistance2.set(1);
    this.edgeBlendDistance2Expression.set(null);
    this.edgeBlendAngle.set(45);
    this.edgeBlendAngleExpression.set(null);
    // Auto-enter edge-pick mode so the user can start clicking edges
    // immediately without first hitting "Pick edges from viewer". When
    // editing an existing feature we keep pick mode off — the edges
    // are already populated and the user typically just wants to tweak
    // the value.
    this.edgePickMode.set(editingFeatureId === undefined);
    this.edgeBlendSidebar.set({ kind, editingFeatureId });
  }

  /** Toggle edge-pick mode. When on, edge clicks in the viewer route
   * through onEdgePicked → addEdgeBlendEdge instead of the default
   * debug-pick path. */
  beginEdgeBlendPick(): void {
    this.edgePickMode.set(!this.edgePickMode());
  }

  /** Add (or remove) a picked edge to/from the current blend's edge list.
   * - Click an unpicked edge → add it (and, with tangent propagation,
   *   its tangent-continuous neighbors).
   * - Click an already-picked edge → remove it (SolidWorks-style
   *   toggle deselection). When tangent propagation is on, the whole
   *   propagated chain that touches the clicked edge gets removed
   *   together, matching the way it was added. */
  addEdgeBlendEdge(rec: { edgeId: string; endpoints: [[number, number, number], [number, number, number]] }): void {
    const start = rec.endpoints[0];
    const end = rec.endpoints[1];
    const seed = { edgeId: rec.edgeId, start, end };
    const expanded = this.edgeBlendTangentPropagation()
      ? this._propagateTangentEdges(seed)
      : [seed];
    const cur = this.edgeBlendEdges();
    const sameSpan = (
      a: { start: [number, number, number]; end: [number, number, number] },
      b: { start: [number, number, number]; end: [number, number, number] },
    ) => {
      const d2 = (p: [number, number, number], q: [number, number, number]) =>
        (p[0]-q[0])*(p[0]-q[0]) + (p[1]-q[1])*(p[1]-q[1]) + (p[2]-q[2])*(p[2]-q[2]);
      const direct = d2(a.start, b.start) + d2(a.end, b.end);
      const swap   = d2(a.start, b.end)   + d2(a.end, b.start);
      return Math.min(direct, swap) < 1e-4;
    };
    // If the SEED edge is already in the list, treat the click as a
    // deselection of the whole propagated set that touches it.
    const seedAlreadyPicked = cur.some(c => sameSpan(c, seed));
    if (seedAlreadyPicked) {
      const next = cur.filter(c => !expanded.some(e => sameSpan(c, e)));
      this.edgeBlendEdges.set(next);
      return;
    }
    const toAdd = expanded.filter(e => !cur.some(c => sameSpan(c, e)));
    if (toAdd.length === 0) return;
    // When tangent propagation expanded one click into multiple edges,
    // tag every one with the seed's id so the sidebar shows them as a
    // single "Edge N" row. Single-edge picks (or solo seeds with no
    // tangent neighbors) stay ungrouped so they render one row each.
    const tagged = toAdd.length > 1
      ? toAdd.map(e => ({ ...e, edgeGroupId: seed.edgeId }))
      : toAdd;
    this.edgeBlendEdges.set([...cur, ...tagged]);
  }

  removeEdgeBlendEdge(i: number): void {
    const cur = this.edgeBlendEdges();
    this.edgeBlendEdges.set(cur.filter((_, idx) => idx !== i));
  }

  /** Remove every edge tagged with this faceId — used by the sidebar
   * "Face N" row's remove button. Reverses `addEdgeBlendFace`. */
  removeEdgeBlendFace(faceId: string): void {
    const cur = this.edgeBlendEdges();
    this.edgeBlendEdges.set(cur.filter(c => c.faceId !== faceId));
  }

  /** Remove every edge tagged with this edgeGroupId — used by the
   * sidebar "Edge N" row's remove button when tangent propagation
   * created a multi-edge group. Drops the seed + every tangent-
   * continuous neighbor that was added with it. */
  removeEdgeBlendEdgeGroup(edgeGroupId: string): void {
    const cur = this.edgeBlendEdges();
    this.edgeBlendEdges.set(cur.filter(c => c.edgeGroupId !== edgeGroupId));
  }

  /** SolidWorks-style face-to-edges expansion: when the user clicks a
   * face while the Fillet / Chamfer sidebar is open, add every boundary
   * edge of that face. Tangent propagation does NOT run on top of this
   * (face boundary already covers everything we want); de-dups against
   * the existing edge set so re-clicking a face re-adds anything that
   * had been individually removed since. */
  addEdgeBlendFace(faceId: string): void {
    const geom = this.geometry();
    const face = geom?.faces.find(f => f.faceId === faceId);
    if (!face) return;
    const boundaryIds = face.boundaryEdgeIds || [];
    if (boundaryIds.length === 0) {
      this.errors.showError(
        'No boundary edges on this face. If you just upgraded the kernel, regenerate the model (toggle a feature\'s visibility and back) to refresh the cache, then try again. Click individual edges as a workaround.',
      );
      return;
    }
    const edgeById = new Map(geom!.topology.edges.map(e => [e.id, e]));
    const cur = this.edgeBlendEdges();
    const sameSpan = (
      a: { start: [number, number, number]; end: [number, number, number] },
      b: { start: [number, number, number]; end: [number, number, number] },
    ) => {
      const d2 = (p: [number, number, number], q: [number, number, number]) =>
        (p[0]-q[0])*(p[0]-q[0]) + (p[1]-q[1])*(p[1]-q[1]) + (p[2]-q[2])*(p[2]-q[2]);
      const direct = d2(a.start, b.start) + d2(a.end, b.end);
      const swap   = d2(a.start, b.end)   + d2(a.end, b.start);
      return Math.min(direct, swap) < 1e-4;
    };
    // If this exact face was already picked, treat the click as a
    // deselection — remove every item tagged with this faceId. Matches
    // the toggle-on-reclick behaviour the edge picker has.
    if (cur.some(c => c.faceId === faceId)) {
      this.edgeBlendEdges.set(cur.filter(c => c.faceId !== faceId));
      return;
    }
    const toAdd: Array<{ edgeId: string; start: [number, number, number]; end: [number, number, number]; faceId: string }> = [];
    const missing: string[] = [];
    for (const id of boundaryIds) {
      const e = edgeById.get(id);
      if (!e) { missing.push(id); continue; }
      const span = { edgeId: id, start: e.endpoints[0], end: e.endpoints[1], faceId };
      if (cur.some(c => sameSpan(c, span))) continue;
      if (toAdd.some(c => sameSpan(c, span))) continue;
      toAdd.push(span);
    }
    // Diagnostic: log every edge added via face expansion so the user can
    // verify they're the right ones. Trim coords to 3 decimals to keep
    // the console readable.
    const fmt = (p: [number, number, number]) =>
      `(${p[0].toFixed(3)}, ${p[1].toFixed(3)}, ${p[2].toFixed(3)})`;
    // eslint-disable-next-line no-console
    console.log(
      '[edge-blend] face→edges expansion',
      JSON.stringify({
        faceId,
        boundaryCount: boundaryIds.length,
        missingFromTopology: missing,
        added: toAdd.map(e => ({ edgeId: e.edgeId, start: fmt(e.start), end: fmt(e.end) })),
      }, null, 2),
    );
    if (toAdd.length === 0) return;
    this.edgeBlendEdges.set([...cur, ...toAdd]);
  }

  /** Delegates to the pure `propagateTangentEdges` helper. Pass through
   * to keep the editor template / handlers free of topology imports. */
  private _propagateTangentEdges(
    seed: { edgeId: string; start: [number, number, number]; end: [number, number, number] },
  ): Array<{ edgeId: string; start: [number, number, number]; end: [number, number, number] }> {
    const topo = this.geometry()?.topology;
    if (!topo) return [seed];
    return propagateTangentEdges(seed, topo);
  }

  canCommitEdgeBlend(): boolean {
    const ctx = this.edgeBlendSidebar();
    if (!ctx) return false;
    if (this.edgeBlendEdges().length === 0) return false;
    const v = this.edgeBlendValue();
    if (!(isFinite(v) && v > 0)) return false;
    if (ctx.kind === 'chamfer') {
      const mode = this.edgeBlendChamferMode();
      if (mode === 'twoDistance') {
        const d2 = this.edgeBlendDistance2();
        if (!(isFinite(d2) && d2 > 0)) return false;
      } else if (mode === 'distanceAngle') {
        const ang = this.edgeBlendAngle();
        // Strict (0, 90) range: 0 or 90 collapses the chamfer face
        // (rolling-ball degenerate cases the kernel will reject anyway).
        if (!(isFinite(ang) && ang > 0 && ang < 90)) return false;
      }
    }
    return true;
  }

  onEdgeBlendSidebarEnter(): void {
    queueMicrotask(() => { if (this.canCommitEdgeBlend()) this.commitEdgeBlendSidebar(); });
  }

  commitEdgeBlendSidebar(): void {
    const ctx = this.edgeBlendSidebar();
    if (!ctx || !this.canCommitEdgeBlend()) return;
    // Picked edges all share the feature-level value (radius for fillet,
    // distance for chamfer). The per-edge override on EdgeRef3D remains
    // in the data model for backwards-compat with stored payloads but
    // isn't exposed in the UI. `faceId` is persisted so re-opening for
    // edit restores the "Face N" row grouping in the sidebar.
    // REQ 1051 — each edge also saves the faces that meet at it, so regen
    // finds it by those faces after upstream edits move it.
    const geomFaces = this.displayedGeometry()?.faces ?? [];
    const edges = this.edgeBlendEdges().map(e => {
      const faces = e.faces ?? geomFaces.filter(f => f.boundaryEdgeIds?.includes(e.edgeId)).map(f => f.faceId);
      return {
        start: e.start,
        end: e.end,
        ...(e.faceId ? { faceId: e.faceId } : {}),
        ...(e.edgeGroupId ? { edgeGroupId: e.edgeGroupId } : {}),
        ...(faces.length ? { faces } : {}),
      };
    });
    const value = this.edgeBlendValue();
    // Chamfer-only extras: pack mode + secondary fields. Skipped on
    // fillet (single radius is the whole story).
    const chamferExtras: { mode?: ChamferFeature['mode']; distance2?: number; angle?: number } = {};
    if (ctx.kind === 'chamfer') {
      const mode = this.edgeBlendChamferMode();
      chamferExtras.mode = mode;
      if (mode === 'twoDistance') chamferExtras.distance2 = this.edgeBlendDistance2();
      else if (mode === 'distanceAngle') chamferExtras.angle = this.edgeBlendAngle();
    }
    this.edgeBlendSidebar.set(null);
    this.edgePickMode.set(false);
    if (ctx.editingFeatureId) {
      const patch: any = ctx.kind === 'fillet'
        ? { edges, radius: value }
        : { edges, distance: value, ...chamferExtras };
      this.featureTree.set(updateFeatureParam<any>(
        this.featureTree(), ctx.editingFeatureId, patch,
      ));
      this.save();
    } else {
      const tree = this.featureTree();
      const seq = tree.nextFeatureSeq;
      const id = newFeatureId();
      const feature: any = ctx.kind === 'fillet'
        ? { id, type: 'fillet', edges, radius: value, name: `Fillet ${this._countFeaturesByType('fillet') + 1}`, createdAt: Date.now() }
        : { id, type: 'chamfer', edges, distance: value, ...chamferExtras, name: `Chamfer ${this._countFeaturesByType('chamfer') + 1}`, createdAt: Date.now() };
      this.featureTree.set(this._commitNewFeature(tree, feature, seq));
      this.save();
    }
  }

  cancelEdgeBlendSidebar(): void {
    this.edgeBlendSidebar.set(null);
    this.edgePickMode.set(false);
    this.edgeBlendEdges.set([]);
  }

  private _countFeaturesByType(type: string): number {
    return this.featureTree().features.filter(f => f.type === type).length;
  }

  /** Cut-extrude shortcut. Same flow as Extrude but the resulting
   * feature is a CutExtrudeFeature. Errors early if there's no body
   * to cut FROM (no prior additive features — extrude OR revolve). */
  onCutExtrudeRequested() {
    const sid = this.activeSketchId();
    if (!sid) return;
    if (!this.hasAdditiveBody()) {
      this.errors.showError('Cut Extrude needs an existing body to cut from. Add an Extrude or Revolve first.');
      return;
    }
    this.activeSketchId.set(null);
    this.openExtrudeDialog(sid, 'cutExtrude');
  }

  /** Features ribbon "Cut" action. Same shortcut pattern as
   * onExtrudeAction / onRevolveAction: jump straight into the sidebar
   * when exactly one sketch is selected in the tree, otherwise enter
   * pick-cut-extrude-target mode so the user can pick a sketch from
   * the tree or viewer. */
  onCutExtrudeAction() {
    if (this.readonly()) return;
    if (!this.hasAdditiveBody()) {
      this.errors.showError('Cut Extrude needs an existing body to cut from. Add an Extrude or Revolve first.');
      return;
    }
    const selected = this.selectedSketches();
    if (selected.size === 1) {
      const sid = [...selected][0];
      this.openExtrudeDialog(sid, 'cutExtrude');
      return;
    }
    this.setMode('pick-cut-extrude-target');
  }

  private openExtrudeDialog(sketchId: string, mode: 'extrude' | 'cutExtrude' = 'extrude') {
    const sketch = this.doc().sketches[sketchId];
    if (!sketch) {
      this.errors.showError(`Sketch ${sketchId} not found`);
      this.setMode('idle');
      return;
    }
    const { regions, errors } = extractRegions(sketch.state, this.textResolver());
    if (regions.length === 0) {
      this.errors.showError(friendlyError(errors[0] || 'no closed loops in sketch'));
      this.setMode('idle');
      return;
    }
    // Open the Extrude sidebar (replaces the old MatDialog). Reset inputs
    // to defaults; the OK button reads them back on commit.
    this.extrudeDistance.set(10);
    this.extrudeDistanceExpression.set(null);
    this.extrudeDir2DistanceExpression.set(null);
    this.extrudeStartOffsetExpression.set(null);
    this.extrudeFlipped.set(false);
    this.extrudeMerge.set(true);
    this.extrudeEndKind.set('blind');
    this.extrudeUpToVertexId.set(null);
    this.extrudeUpToFaceId.set(null);
    this.extrudeUpToFaceFallback.set(null);
    this.vertexPickMode.set(false);
    this.facePickMode.set(false);
    // Text sketches: auto-select every top-level (letter) region so a whole
    // word extrudes in one click, each letter's counter kept as a hole. The
    // box sides are construction (see addTextBoxByCorners) so only glyph
    // loops form regions — extruding yields raised letters. Non-text sketches
    // keep the historical single-profile default (region 0).
    const hasText = sketch.state.entities.some(e => e.kind === 'text');
    const defaultRegions = hasText ? topLevelRegionIndices(sketch.state, this.textResolver()) : [0];
    this.extrudeSelectedRegions.set(new Set(defaultRegions));
    this.extrudeHoveredRegion.set(null);
    this.extrudeStartKind.set('sketchPlane');
    this.extrudeStartOffset.set(0);
    this.extrudeStartOffsetFlipped.set(false);
    this.extrudeStartUpToVertexId.set(null);
    this.extrudeStartUpToFaceId.set(null);
    this.extrudeStartUpToFaceFallback.set(null);
    this.extrudeOffsetFromFaceDistance.set(10);
    this.extrudeOffsetFromFaceFlipped.set(false);
    this.extrudeOffsetFromFaceExpression.set(null);
    this.extrudeStartOffsetFromFaceDistance.set(0);
    this.extrudeStartOffsetFromFaceFlipped.set(false);
    this.extrudeStartOffsetFromFaceExpression.set(null);
    this.extrudePickTarget.set('end');
    this.extrudeDir2Enabled.set(false);
    this.extrudeDir2Distance.set(10);
    this.extrudeDir2EndKind.set('blind');
    this.extrudeDir2UpToVertexId.set(null);
    this.extrudeDir2UpToFaceId.set(null);
    this.extrudeDir2UpToFaceFallback.set(null);
    this.extrudeDir2OffsetFromFaceDistance.set(10);
    this.extrudeDir2OffsetFromFaceFlipped.set(false);
    this.extrudeDir2OffsetFromFaceExpression.set(null);
    this.extrudeSidebar.set({ sketchId, regionCount: regions.length, mode });
  }

  /** End-condition dropdown handler. Switching kinds resets the
   * target-picking state so an old vertex pick doesn't carry across
   * (and so the disabled-OK button logic re-evaluates).
   *
   * Accepts the synthetic 'throughAllBoth' value (Cut-only preset that
   * sets direction 1 = Through All AND direction 2 enabled + Through
   * All in one click — a "punch the body in both directions" shortcut). */
  setExtrudeEndKind(kind: ExtrudeEndCondition['kind'] | 'throughAllBoth'): void {
    if (kind === 'throughAllBoth') {
      this.extrudeEndKind.set('throughAll');
      this.extrudeFlipped.set(false);
      this.extrudeDir2Enabled.set(true);
      this.extrudeDir2EndKind.set('throughAll');
      this.extrudeUpToVertexId.set(null);
      this.extrudeUpToFaceId.set(null);
      this.extrudeUpToFaceFallback.set(null);
      this.vertexPickMode.set(false);
      this.facePickMode.set(false);
      return;
    }
    this.extrudeEndKind.set(kind);
    if (kind !== 'upToVertex') this.extrudeUpToVertexId.set(null);
    // upToSurface, offsetFromSurface and upToBody share the same face picker
    // (upToBody picks a face to identify the target body) — only clear the
    // picked face when switching to a non-face kind.
    const facePickerKind = kind === 'upToSurface' || kind === 'offsetFromSurface' || kind === 'upToBody';
    if (!facePickerKind) { this.extrudeUpToFaceId.set(null); this.extrudeUpToFaceFallback.set(null); }
    if (kind !== 'upToVertex') this.vertexPickMode.set(false);
    if (!facePickerKind) this.facePickMode.set(false);
    // Arm the picker straight away when the new kind still needs a target.
    if (kind === 'upToVertex' && !this.extrudeUpToVertexId()) this.beginVertexPick('end');
    if (facePickerKind && !this.extrudeUpToFaceId()) this.beginFacePick('end');
  }

  /** Mirror of setExtrudeEndKind for the start side. Clears the face pick
   * only when the new kind no longer uses the face picker. */
  setExtrudeStartKind(kind: 'sketchPlane' | 'offset' | 'upToVertex' | 'upToSurface' | 'offsetFromSurface'): void {
    this.extrudeStartKind.set(kind);
    if (kind !== 'upToVertex') this.extrudeStartUpToVertexId.set(null);
    const facePickerKind = kind === 'upToSurface' || kind === 'offsetFromSurface';
    if (!facePickerKind) { this.extrudeStartUpToFaceId.set(null); this.extrudeStartUpToFaceFallback.set(null); }
    if (kind !== 'upToVertex') this.vertexPickMode.set(false);
    if (!facePickerKind) this.facePickMode.set(false);
    if (kind === 'upToVertex' && !this.extrudeStartUpToVertexId()) this.beginVertexPick('start');
    if (facePickerKind && !this.extrudeStartUpToFaceId()) this.beginFacePick('start');
  }

  /** Magnitude setter for the end-side "Offset from face" distance — the
   * flip toggle owns the sign, so clamp typed negatives up to zero. */
  setOffsetFromFaceMagnitude(v: number): void {
    this.extrudeOffsetFromFaceDistance.set(isFinite(v) ? Math.abs(v) : 0);
  }
  /** Same, but for the start-side offset distance. */
  setStartOffsetFromFaceMagnitude(v: number): void {
    this.extrudeStartOffsetFromFaceDistance.set(isFinite(v) ? Math.abs(v) : 0);
  }

  /** Enter-key handlers for each feature sidebar. queueMicrotask defers
   * the canCommit check until after any in-flight input value-commits
   * (e.g. the dim-input flushing its typed text on Enter) so the
   * just-typed value participates in the validity check. */
  onExtrudeSidebarEnter(): void {
    queueMicrotask(() => { if (this.canCommitExtrude()) this.commitExtrudeSidebar(); });
  }
  onRevolveSidebarEnter(): void {
    queueMicrotask(() => { if (this.canCommitRevolve()) this.commitRevolveSidebar(); });
  }
  onSweepSidebarEnter(): void {
    queueMicrotask(() => { if (this.canCommitSweep()) this.commitSweepSidebar(); });
  }

  /** What value the End-condition dropdown should DISPLAY. When the
   * three signals match the 'throughAllBoth' preset (dir1 = throughAll,
   * dir2 enabled, dir2 = throughAll), the dropdown sticks on that
   * synthetic option; otherwise it shows the actual direction-1 kind.
   * Lets the user pick the preset and have it round-trip cleanly until
   * they edit one of the underlying values. */
  extrudeEndKindDisplay = computed<string>(() => {
    if (
      this.extrudeEndKind() === 'throughAll' &&
      this.extrudeDir2Enabled() &&
      this.extrudeDir2EndKind() === 'throughAll'
    ) {
      return 'throughAllBoth';
    }
    return this.extrudeEndKind();
  });

  /** Build the ExtrudeEndCondition from the sidebar's current state. */
  private resolveEndCondition(): ExtrudeEndCondition | null {
    const kind = this.extrudeEndKind();
    switch (kind) {
      case 'blind':       return { kind: 'blind' };
      case 'midPlane':    return { kind: 'midPlane' };
      case 'throughAll':  return { kind: 'throughAll' };
      case 'upToVertex': {
        const vid = this.extrudeUpToVertexId();
        if (!vid) return null;  // OK button is disabled until a vertex is picked
        return { kind: 'upToVertex', vertexId: vid };
      }
      case 'upToSurface': {
        const fid = this.extrudeUpToFaceId();
        if (!fid) return null;
        const fallback = this.extrudeUpToFaceFallback();
        return fallback
          ? { kind: 'upToSurface', faceId: fid, fallbackPlane: fallback }
          : { kind: 'upToSurface', faceId: fid };
      }
      case 'offsetFromSurface': {
        const fid = this.extrudeUpToFaceId();
        if (!fid) return null;
        const fallback = this.extrudeUpToFaceFallback();
        const mag = Math.abs(this.extrudeOffsetFromFaceDistance());
        const sign = this.extrudeOffsetFromFaceFlipped() ? -1 : 1;
        const offset = sign * mag;
        return fallback
          ? { kind: 'offsetFromSurface', faceId: fid, offset, fallbackPlane: fallback }
          : { kind: 'offsetFromSurface', faceId: fid, offset };
      }
      case 'upToBody': {
        // Resolve the picked face to its OWNING BODY now (the viewer has the
        // full geometry). Storing the bodyId — not the faceId — is what makes
        // this robust: the target may be the very body this feature merges
        // into, whose faceids shift when this feature is recomputed.
        const fid = this.extrudeUpToFaceId();
        if (!fid) return null;  // OK disabled until a body face is picked
        const bodyId = this.bodyIdForFaceId(fid);
        if (!bodyId) return null;
        return { kind: 'upToBody', bodyId, faceId: fid };
      }
      case 'upToNext': return { kind: 'upToNext' };
      default: return null;
    }
  }

  /** Frontend mirror of cadRegenService._resolveStartOffset — projects
   * the start condition's target onto the sketch normal so the live
   * preview can show the right offset for Up-To-Vertex / Up-To-Surface
   * starts. Returns undefined to let the preview fall through to the
   * startCondition's own distance (offset / sketchPlane). */
  private resolveStartOffsetForPreview(
    sc: import('../../../cad/lib/types').ExtrudeStartCondition,
    plane: { origin: [number, number, number]; normal: [number, number, number] },
  ): number | undefined {
    if (sc.kind === 'upToVertex') {
      const g = this.geometry();
      const v = g?.topology?.vertices.find(x => x.id === sc.vertexId);
      if (!v) return undefined;
      return (v.position[0] - plane.origin[0]) * plane.normal[0]
           + (v.position[1] - plane.origin[1]) * plane.normal[1]
           + (v.position[2] - plane.origin[2]) * plane.normal[2];
    }
    if (sc.kind === 'upToSurface') {
      // Prefer the live geometry; fall back to the captured plane if
      // the persistent faceId has been re-tagged by a boolean merge.
      const fb = sc.fallbackPlane;
      const g = this.geometry();
      let centroid: [number, number, number] | null = null;
      if (g) {
        const f = g.faces.find(face => face.faceId === sc.faceId);
        if (f && f.positions.length >= 3) {
          const n = f.positions.length / 3;
          let cx = 0, cy = 0, cz = 0;
          for (let i = 0; i < n; i++) {
            cx += f.positions[i * 3];
            cy += f.positions[i * 3 + 1];
            cz += f.positions[i * 3 + 2];
          }
          centroid = [cx / n, cy / n, cz / n];
        }
      }
      if (!centroid && fb) centroid = fb.origin;
      if (!centroid) return undefined;
      return (centroid[0] - plane.origin[0]) * plane.normal[0]
           + (centroid[1] - plane.origin[1]) * plane.normal[1]
           + (centroid[2] - plane.origin[2]) * plane.normal[2];
    }
    return undefined;  // sketchPlane / offset use the startCondition's own value
  }

  /** Setter for the start-offset magnitude that clamps negative typed
   * values up to zero — the flip toggle owns the sign instead. */
  setStartOffsetMagnitude(v: number): void {
    this.extrudeStartOffset.set(isFinite(v) ? Math.abs(v) : 0);
  }

  /** Build the ExtrudeStartCondition from the sidebar's current state.
   * The flip toggle gets baked into the sign of `distance` so the
   * persisted feature stays single-field. Returns null when the user
   * picked an Up-To target but hasn't actually picked anything yet —
   * commit is gated until they do. */
  private resolveStartCondition(): import('../../../cad/lib/types').ExtrudeStartCondition | null {
    const kind = this.extrudeStartKind();
    if (kind === 'offset') {
      const magnitude = Math.abs(this.extrudeStartOffset());
      const sign = this.extrudeStartOffsetFlipped() ? -1 : 1;
      return { kind: 'offset', distance: sign * magnitude };
    }
    if (kind === 'upToVertex') {
      const vid = this.extrudeStartUpToVertexId();
      if (!vid) return null;
      return { kind: 'upToVertex', vertexId: vid };
    }
    if (kind === 'upToSurface') {
      const fid = this.extrudeStartUpToFaceId();
      if (!fid) return null;
      const fallback = this.extrudeStartUpToFaceFallback();
      return fallback
        ? { kind: 'upToSurface', faceId: fid, fallbackPlane: fallback }
        : { kind: 'upToSurface', faceId: fid };
    }
    if (kind === 'offsetFromSurface') {
      const fid = this.extrudeStartUpToFaceId();
      if (!fid) return null;
      const fallback = this.extrudeStartUpToFaceFallback();
      const mag = Math.abs(this.extrudeStartOffsetFromFaceDistance());
      const sign = this.extrudeStartOffsetFromFaceFlipped() ? -1 : 1;
      const offset = sign * mag;
      return fallback
        ? { kind: 'offsetFromSurface', faceId: fid, offset, fallbackPlane: fallback }
        : { kind: 'offsetFromSurface', faceId: fid, offset };
    }
    return { kind: 'sketchPlane' };
  }

  /** Build the Direction 2 ExtrudeEndCondition from the sidebar state.
   * Mirrors `resolveEndCondition` for direction 1, minus midPlane which
   * doesn't make sense in a 2nd direction (the whole feature would be
   * symmetric and the dir-2 toggle wouldn't be exposed). */
  private resolveDir2EndCondition(): ExtrudeEndCondition | null {
    const kind = this.extrudeDir2EndKind();
    switch (kind) {
      case 'blind':       return { kind: 'blind' };
      case 'throughAll':  return { kind: 'throughAll' };
      case 'upToVertex': {
        const vid = this.extrudeDir2UpToVertexId();
        if (!vid) return null;
        return { kind: 'upToVertex', vertexId: vid };
      }
      case 'upToSurface': {
        const fid = this.extrudeDir2UpToFaceId();
        if (!fid) return null;
        const fallback = this.extrudeDir2UpToFaceFallback();
        return fallback
          ? { kind: 'upToSurface', faceId: fid, fallbackPlane: fallback }
          : { kind: 'upToSurface', faceId: fid };
      }
      case 'offsetFromSurface': {
        const fid = this.extrudeDir2UpToFaceId();
        if (!fid) return null;
        const fallback = this.extrudeDir2UpToFaceFallback();
        const mag = Math.abs(this.extrudeDir2OffsetFromFaceDistance());
        const sign = this.extrudeDir2OffsetFromFaceFlipped() ? -1 : 1;
        const offset = sign * mag;
        return fallback
          ? { kind: 'offsetFromSurface', faceId: fid, offset, fallbackPlane: fallback }
          : { kind: 'offsetFromSurface', faceId: fid, offset };
      }
      case 'upToBody': {
        // Same body-id resolution as direction 1 — store the owning body, not
        // the faceid, so the target survives regen-time face renumbering.
        const fid = this.extrudeDir2UpToFaceId();
        if (!fid) return null;
        const bodyId = this.bodyIdForFaceId(fid);
        if (!bodyId) return null;
        return { kind: 'upToBody', bodyId, faceId: fid };
      }
      case 'upToNext': return { kind: 'upToNext' };
      default: return { kind: 'blind' };
    }
  }

  /** Disabled-state for the OK button. Distance-based kinds need a
   * positive distance; Up to Vertex/Surface need a pick; Through All
   * needs neither. */
  canCommitExtrude(): boolean {
    if (this.extrudeSelectedRegions().size === 0) return false;
    if (!this.scopeValid()) return false;
    const kind = this.extrudeEndKind();
    let endOk: boolean;
    if (kind === 'blind' || kind === 'midPlane') {
      endOk = isFinite(this.extrudeDistance()) && this.extrudeDistance() > 0;
    } else if (kind === 'upToVertex') endOk = this.extrudeUpToVertexId() !== null;
    else if (kind === 'upToSurface') endOk = this.extrudeUpToFaceId() !== null;
    else if (kind === 'upToBody') {
      const fid = this.extrudeUpToFaceId();
      endOk = fid !== null && this.bodyIdForFaceId(fid) !== null;
    }
    else if (kind === 'upToNext') endOk = true;  // no pick — caps at the next body
    else if (kind === 'offsetFromSurface') {
      endOk = this.extrudeUpToFaceId() !== null
           && isFinite(this.extrudeOffsetFromFaceDistance());
    }
    else if (kind === 'throughAll') endOk = true;
    else endOk = false;
    if (!endOk) return false;
    // Start-condition gating: upToVertex / upToSurface / offsetFromSurface
    // each require a pick before commit.
    const sk = this.extrudeStartKind();
    if (sk === 'upToVertex' && !this.extrudeStartUpToVertexId()) return false;
    if (sk === 'upToSurface' && !this.extrudeStartUpToFaceId()) return false;
    if (sk === 'offsetFromSurface') {
      if (!this.extrudeStartUpToFaceId()) return false;
      if (!isFinite(this.extrudeStartOffsetFromFaceDistance())) return false;
    }
    // Direction-2 gating: when dir 2 is enabled (and dir 1 isn't
    // midPlane, which would already disable the toggle), validate the
    // dir-2 pick / distance the same way dir 1 is validated.
    if (this.extrudeDir2Enabled() && kind !== 'midPlane') {
      const d2 = this.extrudeDir2EndKind();
      if (d2 === 'blind') {
        if (!isFinite(this.extrudeDir2Distance()) || this.extrudeDir2Distance() <= 0) return false;
      } else if (d2 === 'upToVertex') {
        if (!this.extrudeDir2UpToVertexId()) return false;
      } else if (d2 === 'upToSurface') {
        if (!this.extrudeDir2UpToFaceId()) return false;
      } else if (d2 === 'upToBody') {
        const fid = this.extrudeDir2UpToFaceId();
        if (!fid || this.bodyIdForFaceId(fid) === null) return false;
      } else if (d2 === 'offsetFromSurface') {
        if (!this.extrudeDir2UpToFaceId()) return false;
        if (!isFinite(this.extrudeDir2OffsetFromFaceDistance())) return false;
      }
      // 'upToNext' needs no pick — caps at the next body.
    }
    return true;
  }

  /** Enter vertex-pick mode. The viewer renders a sphere at each
   * topology vertex and restricts click hit-testing to those spheres.
   * On click, onVertexPicked stores the id and exits the mode. Pressing
   * Esc or clicking Cancel exits without a pick.
   *
   * `target` says which signal the click result feeds — direction 1's
   * end condition (default) or the start condition. */
  beginVertexPick(target: 'start' | 'end' | 'end2' = 'end'): void {
    this.scopePicking.set(false);
    this.facePickMode.set(false);  // mutually exclusive with face pick
    this.extrudePickTarget.set(target);
    this.vertexPickMode.set(true);
  }

  /** Called by the viewer when the user clicks a vertex marker. Routes
   * to start / direction-1 / direction-2 signal based on extrudePickTarget. */
  /** Topology the viewer's vertex ids refer to: the composed assembly in
   * assembly mode, else the part. */
  private pickTopology() {
    return this.assemblyMode() ? this.asm.geometry().topology : this.geometry()?.topology;
  }

  onVertexPicked(vertexId: string): void {
    // Datum Plane sidebar gets first crack — its methods consume
    // vertex picks for three-points / parallel-through-point / etc.
    if (this.datumPlaneSidebar()) {
      const v = this.pickTopology()?.vertices.find(vx => vx.id === vertexId);
      const pos: [number, number, number] = v ? (v.position as [number, number, number]) : [0, 0, 0];
      if (this.addDatumPlaneVertexPick({ vertexId, fallbackPosition: pos })) return;
    }
    // REQ 660/661 — datum axis + datum point vertex routing.
    if (this.datumAxisSidebar()) {
      const v = this.pickTopology()?.vertices.find(vx => vx.id === vertexId);
      const pos: [number, number, number] = v ? (v.position as [number, number, number]) : [0, 0, 0];
      if (this.addDatumAxisVertexPick({ vertexId, fallbackPosition: pos })) return;
    }
    if (this.datumPointSidebar()) {
      const v = this.pickTopology()?.vertices.find(vx => vx.id === vertexId);
      const pos: [number, number, number] = v ? (v.position as [number, number, number]) : [0, 0, 0];
      if (this.addDatumPointVertexPick({ vertexId, fallbackPosition: pos })) return;
    }
    // Measure sidebar: add the vertex to the measurement set and stay
    // in pick mode for chained picks. Looks up world position from the
    // active geometry's topology so the measure compute has 3D coords.
    if (this.measureSidebar()) {
      const v = this.geometry()?.topology.vertices.find(vx => vx.id === vertexId);
      if (v) this.addMeasureItem({ kind: 'vertex', id: vertexId, position: v.position });
      return;
    }
    // Only the Extrude sidebar's up-to-vertex picker consumes a bare vertex
    // pick here. Otherwise (Hole wizard via vertexPickedAt, or a footer
    // selection-filter pick) leave the filter ARMED so the user can keep
    // picking — the filter no longer self-clears on every selection.
    if (!this.extrudeSidebar()) return;
    const t = this.extrudePickTarget();
    if (t === 'start') this.extrudeStartUpToVertexId.set(vertexId);
    else if (t === 'end2') this.extrudeDir2UpToVertexId.set(vertexId);
    else this.extrudeUpToVertexId.set(vertexId);
    this.vertexPickMode.set(false);
  }

  /** Enter face-pick mode — same exclusive pattern as vertex picking. */
  beginFacePick(target: 'start' | 'end' | 'end2' = 'end'): void {
    this.scopePicking.set(false);
    this.vertexPickMode.set(false);
    this.extrudePickTarget.set(target);
    this.facePickMode.set(true);
  }

  onFacePicked(faceId: string): void {
    // Assembly mode: measure picks (if the Measure tool is armed) read the
    // composed geometry; otherwise face picks drive the mate-creation flow.
    if (this.assemblyMode()) {
      // REQ 920 — child-origin pick consumes the click via facePickedAt
      // (which carries the exact 3D point); don't also start a mate.
      if (this.mode() === 'pick-child-origin') return;
      if (this.measureSidebar()) {
        const face = this.displayedGeometry()?.faces.find(f => f.faceId === faceId);
        this.addMeasureItem(face ? this._measureItemFromFace(faceId, face) : { kind: 'face', id: faceId, isFlat: false });
        return;
      }
      if (this.asm.patternPick()) { this._asmPatternFacePick(faceId); return; }
      // REQ 1004 — component faces feed skeleton datum planes. Snapshot from
      // the un-exploded composed mesh; the plane re-resolves live on regen.
      if (this.datumPlaneSidebar()) {
        const f = this.asm.regen()?.bodies.flatMap(b => b.faces).find(x => x.faceId === faceId);
        const fb = f && meshFacePlane(f.positions, f.normals);
        if (fb) this.addDatumPlaneFacePick(faceId, { ...fb, xAxis: [1, 0, 0], yAxis: [0, 1, 0] });
        return;
      }
      // REQ 1005 — skeleton reference point at a component face center.
      if (this.datumPointSidebar()) {
        const f = this.asm.regen()?.bodies.flatMap(b => b.faces).find(x => x.faceId === faceId);
        const fb = f && meshFacePlane(f.positions, f.normals);
        if (!fb) return;
        if (this.datumPointSidebar()!.method === 'threePlanes') {
          const cur = this.datumPointPlanes();
          if (cur.length < 3) this.datumPointPlanes.set([...cur, { kind: 'face', faceId, fallbackPlane: { ...fb, xAxis: [1, 0, 0], yAxis: [0, 1, 0] } }]);
        } else this.addDatumPointFacePick(faceId, fb.origin, null);
        return;
      }
      this.asm.onFacePicked(faceId);
      return;
    }
    // REQ 1029 — feature scope box armed: the clicked face picks its body.
    if (this.scopePicking() && this.scopeKind()) {
      const bodyId = this.bodyIdForFaceId(faceId);
      if (bodyId) this.toggleScopeBody(bodyId);
      return;
    }
    // Convert Entities: project every boundary edge of the picked face
    // into the active sketch. Tool stays armed so the user can chain
    // face/edge clicks.
    const sid = this.activeSketchId();
    if (sid && this.sketchEditorRef()?.tool() === 'convert-entities') {
      this.projectFaceBoundaryToActiveSketch(sid, faceId);
      return;
    }
    // Datum Plane sidebar: route face picks into the active method's
    // open slot. Captures a fallbackPlane snapshot so the feature
    // survives upstream regen-time face renumbering.
    if (this.datumPlaneSidebar()) {
      const fb = this.faceFallbackPlane(faceId);
      if (fb) {
        const plane: Plane3 = {
          origin: fb.origin,
          normal: fb.normal,
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
        };
        if (this.addDatumPlaneFacePick(faceId, plane)) return;
      }
    }
    // REQ 660 — datum axis face routing (plane intersection / cyl
    // face / point + perp face). Same fallback-plane snapshot path.
    if (this.datumAxisSidebar()) {
      const fb = this.faceFallbackPlane(faceId);
      if (fb) {
        const plane: Plane3 = { origin: fb.origin, normal: fb.normal, xAxis: [1, 0, 0], yAxis: [0, 1, 0] };
        if (this.addDatumAxisFacePick(faceId, plane)) return;
      }
    }
    // REQ 661 — datum point face routing (center of face, center of mass).
    if (this.datumPointSidebar()) {
      const face = this.geometry()?.faces.find(f => f.faceId === faceId);
      let centroid: [number, number, number] = [0, 0, 0];
      if (face) {
        let sx = 0, sy = 0, sz = 0, n = 0;
        const pos = face.positions as Float32Array | number[];
        for (let i = 0; i + 2 < pos.length; i += 3) {
          sx += pos[i]; sy += pos[i + 1]; sz += pos[i + 2]; n++;
        }
        if (n > 0) centroid = [sx / n, sy / n, sz / n];
      }
      const bodyId = face?.featureId ?? null;
      if (this.addDatumPointFacePick(faceId, centroid, bodyId)) return;
    }
    // Pattern sidebar (Mirror only): route face picks to the mirror
    // plane slot. Snapshot captured for the same renumber-survival
    // reason as the datum-plane case above.
    if (this.patternSidebar()?.kind === 'mirror' && this.patternPickTarget() === 'plane') {
      const fb = this.faceFallbackPlane(faceId);
      if (fb) {
        const plane: Plane3 = {
          origin: fb.origin,
          normal: fb.normal,
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
        };
        if (this.addPatternFacePick(faceId, plane)) return;
      }
    }
    // REQ 1031 — features/bodies box: a face picks the feature that made it
    // (Features mode) or its body (Mirror, Bodies mode).
    if (this.patternSidebar() && this.patternPickTarget() === 'seeds') {
      if (this.patternSeedKind() === 'features') {
        const owner = this.geometry()?.faces.find(f => f.faceId === faceId)?.featureId;
        if (owner) this.pickPatternSeed(owner);
      } else if (this.patternSidebar()!.kind === 'mirror') {
        const bodyId = this.bodyIdForFaceId(faceId);
        if (bodyId) this.toggleMirrorBody(bodyId);
      }
      return;
    }
    // REQ 662 — Combine: route the face pick to the active body slot
    // (target or tool). Owning body id is on the face record.
    if (this.combineSidebar()) {
      if (this.addCombineFacePick(faceId)) return;
    }
    // REQ 667 — Move/Copy Body: face-click picks owning body.
    if (this.moveCopyBodySidebar()) {
      if (this.addMoveCopyBodyFromFace(faceId)) return;
    }
    // Shell sidebar: collect picked faces with their centroid + normal
    // snapshot. Picking the same face again toggles it off so the user
    // can correct a misclick without opening the selection list.
    if (this.shellSidebar()) {
      const fb = this.faceFallbackPlane(faceId);
      if (fb) {
        const plane: Plane3 = {
          origin: fb.origin,
          normal: fb.normal,
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
        };
        if (this.addShellFacePick(faceId, plane)) return;
      }
    }
    // Fillet / Chamfer sidebar: expand the face to its boundary edges
    // (SolidWorks-style). Stays in pick mode so the user can chain.
    if (this.edgeBlendSidebar() && this.edgePickMode()) {
      this.addEdgeBlendFace(faceId);
      return;
    }
    // Measure sidebar: derive area / centroid / normal from the face's
    // mesh and add it as a MeasureItem so the compute can produce
    // face-area, face-to-face angle/distance, face-to-vertex/edge
    // perpendicular distance, etc.
    if (this.measureSidebar()) {
      const face = this.geometry()?.faces.find(f => f.faceId === faceId);
      if (face) {
        this.addMeasureItem(this._measureItemFromFace(faceId, face));
      } else {
        this.addMeasureItem({ kind: 'face', id: faceId, isFlat: false });
      }
      return;
    }
    const target = this.extrudePickTarget();
    const fallback = this.faceFallbackPlane(faceId);
    if (target === 'start') {
      this.extrudeStartUpToFaceId.set(faceId);
      this.extrudeStartUpToFaceFallback.set(fallback);
    } else if (target === 'end2') {
      this.extrudeDir2UpToFaceId.set(faceId);
      this.extrudeDir2UpToFaceFallback.set(fallback);
    } else {
      this.extrudeUpToFaceId.set(faceId);
      this.extrudeUpToFaceFallback.set(fallback);
    }
    this.facePickMode.set(false);
  }

  /** Dropdown handler for Direction 2's end-condition kind. Mirrors
   * setExtrudeEndKind's logic: clears the face/vertex pick state when
   * switching to a non-pick kind so the OK button re-evaluates. */
  setExtrudeDir2EndKind(kind: ExtrudeEndCondition['kind']): void {
    this.extrudeDir2EndKind.set(kind);
    if (kind !== 'upToVertex') this.extrudeDir2UpToVertexId.set(null);
    const facePickerKind = kind === 'upToSurface' || kind === 'offsetFromSurface' || kind === 'upToBody';
    if (!facePickerKind) {
      this.extrudeDir2UpToFaceId.set(null);
      this.extrudeDir2UpToFaceFallback.set(null);
    }
    // Bail out of any in-flight pick session that targets dir 2 if we
    // switched to a kind that no longer wants it.
    if (this.extrudePickTarget() === 'end2') {
      if (kind !== 'upToVertex') this.vertexPickMode.set(false);
      if (!facePickerKind) this.facePickMode.set(false);
    }
    if (kind === 'upToVertex' && !this.extrudeDir2UpToVertexId()) this.beginVertexPick('end2');
    if (facePickerKind && !this.extrudeDir2UpToFaceId()) this.beginFacePick('end2');
  }

  /** Magnitude setter for Direction 2's "Offset from face" distance. */
  setDir2OffsetFromFaceMagnitude(v: number): void {
    this.extrudeDir2OffsetFromFaceDistance.set(isFinite(v) ? Math.abs(v) : 0);
  }

  /** Project every boundary edge of the given face into the active
   * sketch. Walks the face mesh's vertices for the unique set of edge
   * ids that share at least one face-mesh triangle's vertex with this
   * face, then runs each through the same projection logic that the
   * single-edge convert handler uses.
   *
   * Note: this doesn't truly walk the face's BRep boundary — that's a
   * kernel-side operation we haven't surfaced to the frontend yet.
   * Instead it finds every topology edge whose endpoints sit on this
   * face's mesh plane (the standard "edges of this face" approximation
   * that works for the common case of planar faces). For curved faces
   * the result may include extra/missing edges; users can fall back to
   * picking edges individually. */
  private projectFaceBoundaryToActiveSketch(sid: SketchId, faceId: string): void {
    const sketch = this.doc().sketches[sid];
    const geom = this.geometry();
    if (!sketch || !geom) return;
    const face = geom.faces.find(f => f.faceId === faceId);
    if (!face) {
      this.errors.showError('Convert Entities: face not found in current geometry.');
      return;
    }
    // Collect 3D positions of every vertex in the face mesh and build a
    // spatial lookup. Each topology edge whose BOTH endpoints land on
    // this face's vertex cloud counts as a boundary edge.
    const facePoints: Array<[number, number, number]> = [];
    for (let i = 0; i + 2 < face.positions.length; i += 3) {
      facePoints.push([face.positions[i], face.positions[i + 1], face.positions[i + 2]]);
    }
    const TOL = 1e-3;
    const isOnFace = (p: [number, number, number]) =>
      facePoints.some(fp =>
        Math.abs(fp[0] - p[0]) < TOL &&
        Math.abs(fp[1] - p[1]) < TOL &&
        Math.abs(fp[2] - p[2]) < TOL,
      );
    const boundary: typeof geom.topology.edges = [];
    // The kernel's TopExp_Explorer yields each BRep edge once per
    // owning face, so manifold-solid edges appear twice in
    // geom.topology.edges with different scope ids but identical
    // geometry. Dedupe by quantized geometric key (rounded start +
    // mid + end) so we project each boundary edge exactly once.
    const seen = new Set<string>();
    const keyOf = (e: typeof geom.topology.edges[number]) => {
      const q = (v: number) => Math.round(v * 1e4);
      const a = e.endpoints[0] as [number, number, number];
      const b = e.endpoints[1] as [number, number, number];
      // Mid sample disambiguates two edges that share endpoints (e.g.
      // semicircle + chord between the same vertices).
      const mid = (e.polyline && e.polyline.length > 2)
        ? (e.polyline[Math.floor(e.polyline.length / 2)] as [number, number, number])
        : a;
      // Endpoint order invariant — sort so reverse traversals match.
      const lo: [number, number, number] = a <= b ? a : b;
      const hi: [number, number, number] = a <= b ? b : a;
      return `${q(lo[0])},${q(lo[1])},${q(lo[2])}|${q(mid[0])},${q(mid[1])},${q(mid[2])}|${q(hi[0])},${q(hi[1])},${q(hi[2])}`;
    };
    for (const edge of geom.topology.edges) {
      // Match by 3D endpoints — straight edges have just the two
      // endpoints; curves rely on the polyline samples landing on the
      // face mesh, so we test both endpoints AND check a midpoint
      // sample lies on the face for confidence.
      const a = edge.endpoints[0] as [number, number, number];
      const b = edge.endpoints[1] as [number, number, number];
      let onFace = isOnFace(a) && isOnFace(b);
      if (onFace && edge.polyline && edge.polyline.length > 2) {
        const mid = edge.polyline[Math.floor(edge.polyline.length / 2)] as [number, number, number];
        onFace = isOnFace(mid);
      }
      if (!onFace) continue;
      const k = keyOf(edge);
      if (seen.has(k)) continue;
      seen.add(k);
      boundary.push(edge);
    }
    if (boundary.length === 0) {
      this.errors.showError('Convert Entities: no edges found on this face.');
      return;
    }
    let nextState = sketch.state;
    let added = 0;
    const created: string[] = [];
    const dupes: string[] = [];
    for (const edge of boundary) {
      // REQ 939 — re-clicking a face converts only the edges it hasn't already.
      const dup = this._alreadyProjected(nextState, this._localEdgeRef(edge.id));
      if (dup) { dupes.push(dup); continue; }
      const result = this._projectOneEdgeIntoState(nextState, sketch.plane, edge);
      if (result) {
        nextState = result.state;
        created.push(result.id);
        added++;
      }
    }
    if (added > 0) {
      this.doc.set(updateSketchState(this.doc(), sid, nextState));
      this._recordConverted(created);
      this.save();
    } else if (dupes.length) {
      this._reportAlreadyProjected(dupes[0]);
    } else {
      this.errors.showError('Convert Entities: none of this face\'s edges could be projected (all perpendicular to the sketch plane?).');
    }
  }

  /** REQ 921 — convert the WHOLE chain of body edges connected to the
   * picked edge (shared 3D endpoints, walked transitively) in one commit. */
  private convertEdgeChain(sid: SketchId, seedEdgeId: string): void {
    const sketch = this.doc().sketches[sid];
    const edges = this.geometry()?.topology?.edges ?? [];
    if (!sketch) return;
    // Chain within the SKETCH PLANE only: 3D vertex connectivity would
    // crawl through corners onto perpendicular and parallel-offset loops
    // (a box seed collects all 12 edges). In-plane edges are the face
    // loop the user means; off-plane edges convert individually.
    const { origin: o, normal: n } = sketch.plane;
    const inPlane = (p: [number, number, number]) =>
      Math.abs((p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1] + (p[2] - o[2]) * n[2]) < 1e-3;
    const planar = edges.filter(e => {
      const pts = (e.polyline?.length ? e.polyline : e.endpoints) as Array<[number, number, number]>;
      return pts.every(inPlane);
    });
    const candidates = planar.some(e => e.id === seedEdgeId)
      ? planar
      : edges.filter(e => e.id === seedEdgeId);  // off-plane seed → convert alone
    const ids = chainEdgeIds(candidates, seedEdgeId, 1e-4);
    const byId = new Map(candidates.map(e => [e.id, e]));
    let next = sketch.state;
    const created: string[] = [];
    const dupes: string[] = [];
    for (const eid of ids) {
      const edge = byId.get(eid);
      if (!edge) continue;
      // REQ 939 — note the already-projected members so an entirely-duplicate
      // chain reports that, rather than a bogus "couldn't project" error.
      const dup = this._alreadyProjected(next, this._localEdgeRef(edge.id));
      if (dup) { dupes.push(dup); continue; }
      const r = this._projectOneEdgeIntoState(next, sketch.plane, edge);
      if (r) { next = r.state; created.push(r.id); }
    }
    if (!created.length) {
      if (dupes.length) { this._reportAlreadyProjected(dupes[0]); return; }
      this.errors.showError('Convert Entities: no edge in the chain could be projected onto the sketch plane.');
      return;
    }
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this._recordConverted(created);
    this.save();
  }

  /** REQ 939 — the entity already projected from `ref` in `state`, or null.
   * ALWAYS pass the in-flight state: face and chain projection accumulate many
   * entities before a single commit, so checking the committed document would
   * let duplicates through within one batch. */
  private _alreadyProjected(state: SketchState, ref: import('../../../cad/lib/types').ExternalRef | null | undefined): string | null {
    return findProjectedBySource(state, ref);
  }

  /** Select an existing entity and say why nothing new was created (REQ 939). */
  private _reportAlreadyProjected(entityId: string): void {
    this.sketchEditorRef()?.selected.set(new Set([entityId]));
    this.errors.showInfo('That geometry is already projected into this sketch.', 4000);
  }

  /** Single-edge projection that mutates a SketchState and returns the
   * new state (or null on degenerate / unsupported / already projected).
   * Pulled out of projectEdgeToActiveSketch so face-boundary projection can
   * chain many edges into one commit. */
  private _projectOneEdgeIntoState(
    state: SketchState,
    plane: { origin: [number, number, number]; xAxis: [number, number, number]; yAxis: [number, number, number]; normal: [number, number, number] },
    edge: ModelTopology['edges'][number],
  ): { state: SketchState; id: string } | null {
    // Per-member dedupe: a re-clicked face or chain skips the members it
    // already projected and still creates the ones it hasn't.
    if (this._alreadyProjected(state, this._localEdgeRef(edge.id))) return null;
    return this._projectEdgeWithTag(state, plane, edge, (s, id) => this._tagProjected(s, id, edge.id));
  }

  /** The local external ref for a topology edge — the same shape `_tagProjected`
   * stores, so dedupe keys match what was written. */
  private _localEdgeRef(edgeId: string): import('../../../cad/lib/types').ExternalRef {
    return { scope: 'local', featureId: edgeId.split('/')[0], edgeId };
  }

  /** Project a 3D edge (straight → line, circular → circle, arc → arc) into the
   * sketch plane and attach an on-edge constraint via `tag`. `tag` decides
   * whether the link is LOCAL (`_tagProjected`) or CROSS-PART (the in-context
   * Convert path), so both share the same straight/circle/arc projection. */
  private _projectEdgeWithTag(
    state: SketchState,
    plane: { origin: [number, number, number]; xAxis: [number, number, number]; yAxis: [number, number, number]; normal: [number, number, number] },
    edge: { isStraight: boolean; endpoints: [[number, number, number], [number, number, number]]; polyline?: Array<[number, number, number]> },
    tag: (state: SketchState, entityId: string) => SketchState,
  ): { state: SketchState; id: string } | null {
    // REQ 921 — sidebar option (OR'd with the ribbon's Draw Cons. toggle):
    // the converted CURVE comes in flagged construction; supporting points
    // stay as-is (matches projectEdgeToActiveSketch).
    const asConstruction = this.convertToConstruction() || (this.sketchEditorRef()?.drawConstruction() ?? false);
    const mark = (s: SketchState, id: string): SketchState => !asConstruction ? s : {
      ...s, entities: s.entities.map(e => e.id === id ? { ...e, construction: true } : e),
    };
    if (edge.isStraight) {
      const p1 = projectFrom3D(plane, edge.endpoints[0]);
      const p2 = projectFrom3D(plane, edge.endpoints[1]);
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 1e-6) return null;
      let next = state;
      // Shared endpoints: chained/face-boundary edges meeting at a 3D
      // vertex reuse the same projected sketch point (see _acquirePointAtCoord).
      const a = this._acquirePointAtCoord(next, p1.x, p1.y); next = a.state;
      const b = this._acquirePointAtCoord(next, p2.x, p2.y); next = b.state;
      if (a.id === b.id) return null;
      const ln = addLine(next, a.id, b.id); next = ln.state;
      return { state: tag(mark(next, ln.id), ln.id), id: ln.id };
    }
    if (!edge.polyline) return null;
    const poly = edge.polyline;
    const circleProj = this._circleFromPolyline(poly, plane);
    if (circleProj) {
      const r = addCircle(state, circleProj.cx, circleProj.cy, circleProj.radius);
      return { state: tag(mark(r.state, r.id), r.id), id: r.id };
    }
    const arcProj = this._arcFromPolyline(poly, plane);
    if (arcProj) {
      const r = addArc(state, arcProj.cx, arcProj.cy, arcProj.startX, arcProj.startY, arcProj.endX, arcProj.endY, arcProj.ccw);
      return { state: tag(mark(r.state, r.id), r.id), id: r.id };
    }
    return null;
  }

  /** Append a cross-part on-edge constraint (built ref) to a sketch entity. */
  private _addCrossPartOnEdge(state: SketchState, entityId: string, ref: import('../../../cad/lib/types').ExternalRef): SketchState {
    const id = `on-edge-xp-${entityId}-${Date.now()}`;
    return { ...state, constraints: [...state.constraints, { id, type: 'on-edge', targets: [{ entityId }], externalRef: ref }] };
  }

  private _crossPartEdgeRef(e: OverlayEdge): import('../../../cad/lib/types').ExternalRef | null {
    const aid = this.inContextAssemblyId() ?? this.contextViewAssemblyId();
    if (aid === null) return null;
    return crossPartEdgeRef({
      definingAssemblyId: aid, definingAssemblyRepoId: String(aid),
      sourceInstanceId: e.instanceId, sourcePartId: e.partID,
      sourceStart: e.sourceStart, sourceEnd: e.sourceEnd, stableId: e.stableId,
      // REQ 916 — skeleton refs snapshot host-local geometry at pick time.
      ...(e.instanceId === SKELETON_INSTANCE_ID
        ? { hostLocalPolyline: [e.polyline[0], e.polyline[e.polyline.length - 1]] }
        : {}),
    });
  }

  private _crossPartVertexRef(v: OverlayVertex): import('../../../cad/lib/types').ExternalRef | null {
    const aid = this.inContextAssemblyId() ?? this.contextViewAssemblyId();
    if (aid === null) return null;
    return crossPartVertexRef({
      definingAssemblyId: aid, definingAssemblyRepoId: String(aid),
      sourceInstanceId: v.instanceId, sourcePartId: v.partID,
      sourcePosition: v.sourcePosition, stableId: v.stableId,
    });
  }

  /** Cross-part Convert Entities — project ANOTHER component's edge into the
   * active sketch as a line/arc/circle, tied by a cross-part on-edge ref. */
  onCrossPartEdgePicked(e: OverlayEdge): void {
    const sid = this.activeSketchId();
    if (!sid) return;
    // Convert ONLY when the Convert Entities tool is armed. edge picking is
    // also live in Select mode (relation targets), where a click on ghost
    // geometry must not silently project it into the sketch.
    if (this.sketchEditorRef()?.tool() !== 'convert-entities') return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    // REQ 921 — chained selection walks connected overlay edges of the SAME
    // source instance; each converted piece carries its own cross-part ref.
    const picked = this.convertChain()
      ? (() => {
          // Same-instance edges lying IN the sketch plane (see
          // convertEdgeChain for why chains don't cross out of plane).
          const { origin: po, normal: pn } = sketch.plane;
          const inPlane = (p: [number, number, number]) =>
            Math.abs((p[0] - po[0]) * pn[0] + (p[1] - po[1]) * pn[1] + (p[2] - po[2]) * pn[2]) < 1e-3;
          const sameInst = (this.referenceOverlay()?.edges ?? []).filter(o => o.instanceId === e.instanceId);
          const planar = sameInst.filter(o => o.polyline.every(inPlane));
          const candidates = planar.some(o => o.stableId === e.stableId) ? planar : [e];
          const ids = chainEdgeIds(candidates.map(o => ({ id: o.stableId, polyline: o.polyline })), e.stableId, 1e-4);
          return ids.map(sidKey => candidates.find(o => o.stableId === sidKey)).filter((o): o is OverlayEdge => !!o);
        })()
      : [e];
    let next = sketch.state;
    const created: string[] = [];
    const dupes: string[] = [];
    for (const oe of picked) {
      const ref = this._crossPartEdgeRef(oe);
      if (!ref) continue;
      // REQ 939 — per-member, against the in-flight state.
      const dup = this._alreadyProjected(next, ref);
      if (dup) { dupes.push(dup); continue; }
      const edge = { isStraight: oe.isStraight, endpoints: [oe.polyline[0], oe.polyline[oe.polyline.length - 1]] as [[number, number, number], [number, number, number]], polyline: oe.polyline };
      const r = this._projectEdgeWithTag(next, sketch.plane, edge, (s, id) => this._addCrossPartOnEdge(s, id, ref));
      if (r) { next = r.state; created.push(r.id); }
    }
    if (!created.length) {
      // Everything picked was already projected — that's not an error, so say
      // so plainly instead of claiming the edge couldn't be projected.
      if (dupes.length) { this._reportAlreadyProjected(dupes[0]); return; }
      this.errors.showError('Convert Entities: this edge could not be projected (perpendicular to the plane, or not a line/circle/arc).'); return;
    }
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this._recordConverted(created);
    this.save();
  }

  /** Cross-part Convert Entities on a FACE — project every boundary edge of
   * another component's face (each as its own cross-part edge ref). */
  onCrossPartFacePicked(f: OverlayFace): void {
    const sid = this.activeSketchId();
    if (!sid) return;
    if (this.sketchEditorRef()?.tool() !== 'convert-entities') return;  // see onCrossPartEdgePicked
    const sketch = this.doc().sketches[sid];
    const overlay = this.referenceOverlay();
    if (!sketch || !overlay) return;
    const facePts: Array<[number, number, number]> = [];
    for (let i = 0; i + 2 < f.positions.length; i += 3) facePts.push([f.positions[i], f.positions[i + 1], f.positions[i + 2]]);
    const TOL = 1e-3;
    const onFace = (p: [number, number, number]) =>
      facePts.some(q => Math.abs(q[0] - p[0]) < TOL && Math.abs(q[1] - p[1]) < TOL && Math.abs(q[2] - p[2]) < TOL);
    let next = sketch.state, added = 0;
    const created: string[] = [];
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const e of overlay.edges) {
      if (e.instanceId !== f.instanceId) continue;
      const a = e.polyline[0], b = e.polyline[e.polyline.length - 1];
      if (!onFace(a) || !onFace(b)) continue;
      if (seen.has(e.stableId)) continue;
      seen.add(e.stableId);
      const ref = this._crossPartEdgeRef(e);
      if (!ref) continue;
      // REQ 939 — skip boundary edges already projected, keep the rest.
      const dup = this._alreadyProjected(next, ref);
      if (dup) { dupes.push(dup); continue; }
      const edge = { isStraight: e.isStraight, endpoints: [a, b] as [[number, number, number], [number, number, number]], polyline: e.polyline };
      const r = this._projectEdgeWithTag(next, sketch.plane, edge, (s, id) => this._addCrossPartOnEdge(s, id, ref));
      if (r) { next = r.state; created.push(r.id); added++; }
    }
    if (added > 0) { this.doc.set(updateSketchState(this.doc(), sid, next)); this._recordConverted(created); this.save(); }
    else if (dupes.length) this._reportAlreadyProjected(dupes[0]);
    else this.errors.showError('Convert Entities: no projectable boundary edges found on this face.');
  }

  /** Cross-part Convert Entities on a VERTEX — drop a sketch point at another
   * component's vertex, pinned to it by a cross-part vertex ref. */
  onCrossPartVertexPicked(v: OverlayVertex): void {
    const sid = this.activeSketchId();
    if (!sid) return;
    if (this.sketchEditorRef()?.tool() !== 'convert-entities') return;  // see onCrossPartEdgePicked
    const sketch = this.doc().sketches[sid];
    const ref = this._crossPartVertexRef(v);
    if (!sketch || !ref) return;
    // REQ 939 — a vertex is projected once; a second pick selects the point
    // that's already there.
    const dup = this._alreadyProjected(sketch.state, ref);
    if (dup) { this._reportAlreadyProjected(dup); return; }
    const p = projectFrom3D(sketch.plane, v.position);
    const r = addPoint(sketch.state, p.x, p.y);
    const next = this._addCrossPartOnEdge(r.state, r.id, ref);
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this._recordConverted([r.id]);
    this.save();
  }

  /** Companion signal for `extrudeUpToFaceId`: centroid + outward normal
   * of the picked face, captured from the rendered geometry. Used as a
   * fallback target plane when the upstream-faceMap lookup misses. */
  extrudeUpToFaceFallback = signal<{ origin: [number, number, number]; normal: [number, number, number] } | null>(null);

  /** Compute a representative plane (centroid + average normal) for the
   * face mesh with the given id. Returns null when the face isn't in
   * the rendered geometry. */
  private faceFallbackPlane(faceId: string): { origin: [number, number, number]; normal: [number, number, number] } | null {
    const g = this.geometry();
    if (!g) return null;
    const f = g.faces.find(face => face.faceId === faceId);
    return f ? meshFacePlane(f.positions, f.normals) : null;
  }

  /** Enter axis-pick mode for the Revolve sidebar. Mutually exclusive with
   * vertex / face pick so the viewer's click handler only routes to one
   * picker at a time. */
  beginAxisPick(): void {
    this.vertexPickMode.set(false);
    this.facePickMode.set(false);
    this.axisPickMode.set(true);
  }

  /** Clear the picked axis from the Revolve sidebar's X button. The
   * commit button disables itself when axis is null so this also gates
   * the OK button — gives the user a way out when they've picked a bad
   * axis and want to start over without committing. */
  clearAxisPick(): void {
    this.revolveAxisLineId.set(null);
    this.axisPickMode.set(false);
  }

  /** Called by the viewer when the user clicks an axis-candidate line in
   * the Revolve sidebar's pick mode. */
  onAxisPicked(lineId: string): void {
    this.revolveAxisLineId.set(lineId);
    this.axisPickMode.set(false);
  }

  /** Selection filter — when no sidebar is driving the picker, the
   * three filter buttons in the footer let the user choose which
   * entity kind clicks select. Each call is a mutually-exclusive
   * toggle: clicking the active filter turns it off (default
   * unfiltered behavior); clicking another switches to that kind. */
  toggleSelectionFilter(kind: 'face' | 'edge' | 'vertex'): void {
    const isActive =
      (kind === 'face'   && this.facePickMode()) ||
      (kind === 'edge'   && this.edgePickMode()) ||
      (kind === 'vertex' && this.vertexPickMode());
    // Turn everything off first, then re-enable only the chosen kind
    // (or nothing, if the user clicked the currently-active filter).
    this.facePickMode.set(false);
    this.edgePickMode.set(false);
    this.vertexPickMode.set(false);
    this.axisPickMode.set(false);
    if (isActive) return;
    if (kind === 'face')   this.facePickMode.set(true);
    if (kind === 'edge')   this.edgePickMode.set(true);
    if (kind === 'vertex') this.vertexPickMode.set(true);
  }

  /** Viewer's edgePickMode goes hot when EITHER the debug toggle is on
   * OR a sketch is open with the "Convert Entities" tool active —
   * lets the user click an edge to project it into the sketch plane. */
  edgePickActive = computed<boolean>(() => {
    if (this.edgePickMode()) return true;
    if (!this.activeSketchId()) return false;
    const tool = this.sketchEditorRef()?.tool();
    // Convert Entities projects the picked edge; Select mode picks it as a
    // relation target (SolidWorks/OnShape-style coincident-to-edge). The
    // edge-pick raycast threshold is zoom-adaptive (constant on-screen size,
    // see cad-viewer) so projected edges no longer shadow nearby sketch
    // points/entities when zoomed in.
    return tool === 'convert-entities' || tool === 'select';
  });

  /** In Select mode, when a SKETCH entity is the current hover winner, a click
   * should select that entity rather than picking an overlapping projected edge
   * as a relation target — keeps the click consistent with what's highlighted.
   * Convert Entities is excluded (it always wants the edge). */
  readonly sketchEntityClickWins = computed<boolean>(() => {
    const ed = this.sketchEditorRef();
    return !!ed && ed.tool() === 'select' && ed.sketchHoverWins();
  });

  /** Face-pick on top of the existing dim-picker case. While Convert
   * Entities is active in a sketch the user can also click a face to
   * project its entire boundary (every edge of the face becomes a
   * projected entity in the sketch). */
  /** True while the editor is waiting for the user to pick a sketch plane
   *  (New Sketch or change-host). Drives the viewer's plane-pick hover
   *  highlight (flat faces + datum planes only). */
  sketchPlanePickActive = computed<boolean>(() =>
    this.mode() === 'pick-plane' || this.mode() === 'pick-sketch-host');

  facePickActive = computed<boolean>(() => {
    if (this.facePickMode()) return true;
    // Fillet / Chamfer sidebar accepts face picks too — click a face,
    // expand to its boundary edges. onFacePicked routes to the blend
    // handler when the sidebar is open.
    if (this.edgeBlendSidebar() !== null && this.edgePickMode()) return true;
    // Measure sidebar accepts every entity kind simultaneously.
    if (this.measureSidebar()) return true;
    if (!this.activeSketchId()) return false;
    return this.sketchEditorRef()?.tool() === 'convert-entities';
  });

  onEdgePicked(rec: { edgeId: string; isStraight: boolean; endpoints: [[number, number, number], [number, number, number]]; polylineLength: number }): void {
    // Convert Entities: project the picked edge onto the active
    // sketch's plane as a new sketch entity. Tool stays active so the
    // user can chain conversions.
    const sid = this.activeSketchId();
    if (sid && this.sketchEditorRef()?.tool() === 'convert-entities') {
      if (this.convertChain()) {
        this.convertEdgeChain(sid, rec.edgeId);
      } else {
        const id = this.projectEdgeToActiveSketch(sid, rec);
        if (id) this._recordConverted([id]);
      }
      return;
    }
    // Select mode: a clicked model edge is referenced for a point-on-edge
    // relation, WITHOUT projecting it into the sketch as a new (converted) line
    // — clicking an edge used to auto-convert it, which was unwanted. Use the
    // Convert Entities tool explicitly to project an edge into the sketch.
    if (sid && this.sketchEditorRef()?.tool() === 'select') {
      this.sketchEditorRef()?.toggleExternalEdge(rec.edgeId);
      return;
    }
    // Datum Plane sidebar: route edge picks to the active method's
    // open slot (angleThroughEdge / lineAndPerpFace / pointAndPerpEdge).
    if (this.datumPlaneSidebar()) {
      const edgeRef: EdgeRef3D = { start: rec.endpoints[0], end: rec.endpoints[1] };
      if (this.addDatumPlaneEdgePick(edgeRef)) return;
    }
    // REQ 660 — datum axis edge routing.
    if (this.datumAxisSidebar()) {
      const edgeRef: EdgeRef3D = { start: rec.endpoints[0], end: rec.endpoints[1] };
      if (this.addDatumAxisEdgePick(edgeRef)) return;
    }
    // REQ 661 — datum point edge routing.
    if (this.datumPointSidebar()) {
      const edgeRef: EdgeRef3D = { start: rec.endpoints[0], end: rec.endpoints[1] };
      if (this.addDatumPointEdgePick(edgeRef)) return;
    }
    if (this.addAxisEdgePick(rec)) return;
    // 3D Fillet / Chamfer: add the picked edge to the current blend's
    // edge list. Stays in pick mode so the user can chain clicks across
    // multiple edges before committing.
    if (this.edgePickMode() && this.edgeBlendSidebar()) {
      this.addEdgeBlendEdge(rec);
      return;
    }
    // Measure sidebar: add edge as a MeasureItem and stay in pick mode.
    if (this.measureSidebar()) {
      // Approximate analytic length from the polyline sample for curved
      // edges. For straight edges the length stays undefined and the
      // compute uses the chord distance.
      let length: number | undefined;
      let circle: ReturnType<typeof fitCircle> | null = null;
      if (!rec.isStraight) {
        const topoEdge = this.geometry()?.topology.edges.find(e => e.id === rec.edgeId);
        if (topoEdge?.polyline && topoEdge.polyline.length >= 2) {
          let total = 0;
          for (let i = 0; i + 1 < topoEdge.polyline.length; i++) {
            const a = topoEdge.polyline[i];
            const b = topoEdge.polyline[i + 1];
            total += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          }
          length = total;
          // Try fitting a circle to the polyline. Returns null when
          // the curve is not circular (spline / ellipse / etc.).
          circle = fitCircle(topoEdge.polyline);
        }
      }
      this.addMeasureItem({
        kind: 'edge', id: rec.edgeId,
        start: rec.endpoints[0], end: rec.endpoints[1],
        isStraight: rec.isStraight,
        ...(typeof length === 'number' ? { length } : {}),
        ...(circle ? { circle } : {}),
      });
      return;
    }
    // No sidebar consumed the pick — nothing more to do. The general
    // selection state is handled by the viewer's `selectionChange`
    // path; this handler only fires when the viewer routes an edge
    // pick TO the editor (Convert Entities / Datum Plane / Fillet /
    // Chamfer / Measure). Anything else is intentionally a no-op.
  }

  /** Add a new sketch entity for the projected edge. Straight edges
   * become a single LineEntity between the projected endpoints.
   * Closed circular edges (full circles, e.g. the rim of a cylinder)
   * become a CircleEntity. Other curves are surfaced as an error for
   * now — polyline approximation would create dozens of entities and
   * confuse the picker; the user can break the source down into
   * primitives instead. */
  /** Returns the projected entity's id (null when the edge can't convert) so
   * select-mode edge clicks can add the converted entity to the selection.
   * `silent` suppresses the "can't convert" error toast — used by the implicit
   * select-mode auto-convert, which falls back to an external-edge relation
   * when the edge isn't a straight/circle/arc (only the EXPLICIT Convert
   * Entities tool should surface that as an error). */
  private projectEdgeToActiveSketch(
    sid: SketchId,
    rec: { edgeId: string; isStraight: boolean; endpoints: [[number, number, number], [number, number, number]]; polylineLength: number },
    silent = false,
  ): string | null {
    const sketch = this.doc().sketches[sid];
    if (!sketch) return null;
    // REQ 939 — the same source edge is never projected twice. Select what's
    // already there so it's obvious why no new geometry appeared. `silent` is
    // the select-mode auto-convert path, which reuses the existing entity
    // without commentary.
    const dup = this._alreadyProjected(sketch.state, this._localEdgeRef(rec.edgeId));
    if (dup) {
      if (!silent) this._reportAlreadyProjected(dup);
      return dup;
    }
    // The sidebar's "Convert as construction" option (REQ 921) OR the
    // ribbon's "Draw Cons." toggle flags the converted curve as a
    // construction (dashed reference) entity. Only the CURVE itself is
    // flagged construction — its supporting points stay as-is so shared /
    // reused points don't inadvertently flip other entities.
    const asConstruction = this.convertToConstruction() || (this.sketchEditorRef()?.drawConstruction() ?? false);
    const markConstruction = (state: SketchState, entityId: string): SketchState => {
      if (!asConstruction) return state;
      return {
        ...state,
        entities: state.entities.map(e =>
          e.id === entityId ? { ...e, construction: true } : e),
      };
    };
    if (rec.isStraight) {
      const p1 = projectFrom3D(sketch.plane, rec.endpoints[0]);
      const p2 = projectFrom3D(sketch.plane, rec.endpoints[1]);
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 1e-6) {
        if (!silent) this.errors.showError('Convert Entities: edge projects to a point on the sketch plane (edge is perpendicular to the plane).');
        return null;
      }
      // SolidWorks Convert Entities snaps each projected endpoint onto
      // any existing sketch point at the same coordinate (within
      // POINT_TOL). Two converted edges meeting at a 3D vertex therefore
      // share the projected sketch point — no duplicate endpoint, no
      // degree-1 dangling vertex, no fight with the profile walker.
      // The line carries a projectedFrom link to the source edge; the
      // re-projection effect re-applies the source coords each regen.
      let next = sketch.state;
      const a = this._acquirePointAtCoord(next, p1.x, p1.y); next = a.state;
      const b = this._acquirePointAtCoord(next, p2.x, p2.y); next = b.state;
      const ln = addLine(next, a.id, b.id); next = ln.state;
      next = markConstruction(next, ln.id);
      next = this._tagProjected(next, ln.id, rec.edgeId);
      this.doc.set(updateSketchState(this.doc(), sid, next));
      this.save();
      return ln.id;
    }
    // Curved edge — look up the topology entry to inspect the polyline.
    const topoEdge = this.geometry()?.topology?.edges.find(e => e.id === rec.edgeId);
    if (!topoEdge || !topoEdge.polyline || topoEdge.polyline.length < 2) {
      if (!silent) this.errors.showError('Convert Entities: edge has no polyline data available.');
      return null;
    }
    const polyline = topoEdge.polyline as Array<[number, number, number]>;
    const circleProj = this._circleFromPolyline(polyline, sketch.plane);
    if (circleProj) {
      // Circle center reuses any existing point at the same coord — a
      // circular boss whose center already has a construction point will
      // anchor cleanly on it.
      let next = sketch.state;
      const c = this._acquirePointAtCoord(next, circleProj.cx, circleProj.cy); next = c.state;
      const r = addCircleByPoint(next, c.id, circleProj.radius); next = r.state;
      next = markConstruction(next, r.id);
      next = this._tagProjected(next, r.id, rec.edgeId);
      this.doc.set(updateSketchState(this.doc(), sid, next));
      this.save();
      return r.id;
    }
    const arcProj = this._arcFromPolyline(polyline, sketch.plane);
    if (arcProj) {
      // Each of center / start / end shares with an existing sketch
      // point at the same coord. Fillets on a body that touch a flat
      // edge will share endpoints with the adjacent converted line.
      let next = sketch.state;
      const cp = this._acquirePointAtCoord(next, arcProj.cx, arcProj.cy); next = cp.state;
      const sp = this._acquirePointAtCoord(next, arcProj.startX, arcProj.startY); next = sp.state;
      const ep = this._acquirePointAtCoord(next, arcProj.endX, arcProj.endY); next = ep.state;
      const r = addArcByPoints(next, cp.id, sp.id, ep.id, arcProj.ccw); next = r.state;
      next = markConstruction(next, r.id);
      next = this._tagProjected(next, r.id, rec.edgeId);
      this.doc.set(updateSketchState(this.doc(), sid, next));
      this.save();
      return r.id;
    }
    if (!silent) this.errors.showError('Convert Entities: edge is neither a straight line, a full circle, nor a circular arc. Splines / ellipses: coming soon.');
    return null;
  }

  /** Find-or-create a sketch point at the given coord. Mirrors how SW's
   * Convert Entities treats projected endpoints: if a point already
   * exists within POINT_TOL=1e-4 of the target, reuse its id (so the new
   * line/arc shares that vertex with whatever else references it);
   * otherwise add a fresh point. POINT_TOL matches the arrangement
   * canonicalisation tolerance, so points considered the same by the
   * profile walker are also considered the same here. */
  private _acquirePointAtCoord(
    state: SketchState, x: number, y: number, tol = 1e-4,
  ): { state: SketchState; id: string } {
    const tol2 = tol * tol;
    for (const e of state.entities) {
      if (e.kind !== 'point') continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy <= tol2) return { state, id: e.id };
    }
    return addPoint(state, x, y);
  }

  /** Open polyline → arc detection. Three-point circumcircle (first /
   * middle / last sample), verified against every other sample. Returns
   * null when the polyline isn't an arc on the sketch plane. */
  private _arcFromPolyline(
    polyline: Array<[number, number, number]>,
    plane: { origin: [number, number, number]; xAxis: [number, number, number]; yAxis: [number, number, number]; normal: [number, number, number] },
  ): { cx: number; cy: number; radius: number; startX: number; startY: number; endX: number; endY: number; ccw: boolean } | null {
    if (polyline.length < 3) return null;
    const pts2d = polyline.map(p => projectFrom3D(plane, p));
    const first = pts2d[0], last = pts2d[pts2d.length - 1];
    const closed = Math.hypot(last.x - first.x, last.y - first.y) < 1e-4;
    if (closed) return null;  // _circleFromPolyline handles closed
    const mid = pts2d[Math.floor(pts2d.length / 2)];
    const c = _circumcircle2d(first, mid, last);
    if (!c) return null;
    const ok = pts2d.every(p =>
      Math.abs(Math.hypot(p.x - c.cx, p.y - c.cy) - c.radius) < c.radius * 0.01 + 1e-3,
    );
    if (!ok) return null;
    // CCW direction inferred from the angular ordering of (first, mid,
    // last) around the center. The earlier cross-product test on the
    // chord chose the LONG way around the circle for a quarter-circle
    // fillet — wrong. Going around CCW from start, the mid sample
    // must be encountered before end; otherwise the traversal is CW.
    const angA = Math.atan2(first.y - c.cy, first.x - c.cx);
    const angM = Math.atan2(mid.y - c.cy, mid.x - c.cx);
    const angB = Math.atan2(last.y - c.cy, last.x - c.cx);
    const norm = (x: number) => { let v = x; while (v < 0) v += 2 * Math.PI; while (v >= 2 * Math.PI) v -= 2 * Math.PI; return v; };
    const ccw = norm(angM - angA) < norm(angB - angA);
    return {
      cx: c.cx, cy: c.cy, radius: c.radius,
      startX: first.x, startY: first.y,
      endX: last.x, endY: last.y,
      ccw,
    };
  }

  /** Attach a SolidWorks-style on-edge constraint linking the entity
   * to a body edge. The entity itself stays a plain line/arc/circle;
   * the constraint carries the externalRef and is what re-projection,
   * solver, and break-link all read from. */
  private _tagProjected(state: SketchState, entityId: string, edgeId: string): SketchState {
    const featureId = edgeId.split('/')[0] ?? '';
    const id = `on-edge-${entityId}-${Date.now()}`;
    return {
      ...state,
      constraints: [
        ...state.constraints,
        {
          id, type: 'on-edge',
          targets: [{ entityId }],
          externalRef: { scope: 'local', featureId, edgeId },
        },
      ],
    };
  }

  /** Cross-part Convert Entities (REQ 775): attach an on-edge constraint linking a
   * sketch entity to ANOTHER component's edge, picked in the assembly. `scopedId`
   * is the composed-geometry id `instanceId::edgeId`; `sourcePartId` is that
   * instance's Part. The relative transform is resolved live from the active
   * assembly at regen (Phase B.5); standalone regen uses the cached snapshot.
   * Returns the state unchanged if not in an assembly or the pick isn't
   * cross-instance. This is the integration point for the in-context pick flow. */
  tagCrossPartEdge(state: SketchState, entityId: string, scopedId: string, sourcePartId: number, fallback?: CrossPartFallback): SketchState {
    // When editing a part IN-CONTEXT, the defining assembly is the in-context
    // one — NOT `this.asm.assembly()` (which is the assembly being viewed in
    // assembly mode, absent here). Fall back to assembly mode for that path.
    const aid = this.inContextAssemblyId() ?? this.asm.assembly()?.id ?? null;
    if (aid === null) return state;
    const externalRef = buildCrossPartExternalRef({
      scopedId, sourcePartId,
      definingAssemblyId: aid,
      definingAssemblyRepoId: String(aid),
      fallback,
    });
    if (!externalRef) return state; // same-part pick — caller should use _tagProjected
    const id = `on-edge-xp-${entityId}-${Date.now()}`;
    return { ...state, constraints: [...state.constraints, { id, type: 'on-edge', targets: [{ entityId }], externalRef }] };
  }

  /** Detect "closed circular polyline lying on (or near) the sketch
   * plane" — returns null when not circular. Reused by the convert
   * handler and the re-projection effect. */
  private _circleFromPolyline(
    polyline: Array<[number, number, number]>, plane: { origin: [number, number, number]; xAxis: [number, number, number]; yAxis: [number, number, number]; normal: [number, number, number] },
  ): { cx: number; cy: number; radius: number } | null {
    if (polyline.length < 8) return null;
    const pts2d = polyline.map(p => projectFrom3D(plane, p));
    const first = pts2d[0], last = pts2d[pts2d.length - 1];
    const closed = Math.hypot(last.x - first.x, last.y - first.y) < 1e-4;
    if (!closed) return null;
    let cx = 0, cy = 0;
    for (let i = 0; i < pts2d.length - 1; i++) { cx += pts2d[i].x; cy += pts2d[i].y; }
    cx /= (pts2d.length - 1); cy /= (pts2d.length - 1);
    const radius = Math.hypot(pts2d[0].x - cx, pts2d[0].y - cy);
    if (radius < 1e-6) return null;
    const ok = pts2d.every(p => Math.abs(Math.hypot(p.x - cx, p.y - cy) - radius) < radius * 0.01 + 1e-3);
    if (!ok) return null;
    return { cx, cy, radius };
  }

  /** Re-project every projected sketch entity from its current source
   * edge in the regen topology. Called as an effect whenever the
   * geometry signal updates. Mutates `doc` in place WITHOUT triggering
   * save (the changes are derived; persisting them would feed back
   * into another regen and loop). */
  private _reprojectAllSketches(): void {
    const geom = this.geometry();
    if (!geom || !geom.topology) return;
    // Vertex lookup for implicit point references (vertexId on-edge refs).
    // Final-state topology is sufficient for the live editor display; the
    // backend re-projection is authoritative per-feature at kernel time.
    const vertexIndex = new Map<string, ModelTopology['vertices'][number]>();
    for (const v of geom.topology.vertices) vertexIndex.set(v.id, v);
    // Per-sketch upstream-state cutoff: when a sketch S is consumed
    // by feature F, its converted entities should reference body
    // state RIGHT BEFORE F composes — not the final body state. The
    // backend's projection already does this (each feature's regen
    // sees a `bodies` array built only from upstream features). The
    // frontend must mirror or the visible sketch state diverges
    // from the kernel and saves write post-F coords against pre-F
    // topology, producing the cyclic-reference symptom: sketch is
    // determining F yet seems to reference edges f11 itself
    // created.
    //
    // Build the cutoff map once: sketchId → tree index of the
    // FIRST feature that uses it. Sketches not consumed by any
    // feature get no cutoff (project against everything).
    const tree = this.featureTree();
    const sketchCutoffIdx = new Map<string, number>();
    for (let i = 0; i < tree.features.length; i++) {
      const f = tree.features[i] as { sketchId?: string };
      const sid = f.sketchId;
      if (!sid) continue;
      if (!sketchCutoffIdx.has(sid)) sketchCutoffIdx.set(sid, i);
    }
    // Per-feature regen emissions give us each feature's resulting
    // body topology. To produce the body state "upstream of feature
    // at index F", we take the LATEST emission per body whose
    // feature-index is < F. The frontend response was structured by
    // featureId; map back to tree indices via the feature tree.
    const featureIdToIdx = new Map<string, number>();
    for (let i = 0; i < tree.features.length; i++) featureIdToIdx.set(tree.features[i].id, i);
    const perFeatureEdges: Array<{ idx: number; bodyId: string | null; edges: ModelTopology['edges'] }> = [];
    for (const cf of this.latestRegenFeatures()) {
      const idx = featureIdToIdx.get(cf.featureId);
      if (idx === undefined) continue;
      perFeatureEdges.push({ idx, bodyId: cf.bodyId, edges: cf.topology.edges });
    }
    perFeatureEdges.sort((a, b) => a.idx - b.idx);
    // Reusable: build the edge index for "everything strictly before cutoffIdx".
    const buildEdgeIndexUpTo = (cutoffIdx: number | undefined): Map<string, ModelTopology['edges'][number]> => {
      if (cutoffIdx === undefined) {
        // No cutoff — project against final state.
        const out = new Map<string, ModelTopology['edges'][number]>();
        for (const e of geom.topology.edges) out.set(e.id, e);
        return out;
      }
      // For each body, take the LATEST emission with idx < cutoffIdx.
      const latestPerBody = new Map<string | null, ModelTopology['edges']>();
      for (const ent of perFeatureEdges) {
        if (ent.idx >= cutoffIdx) break;  // sorted by idx ascending
        latestPerBody.set(ent.bodyId, ent.edges);
      }
      const out = new Map<string, ModelTopology['edges'][number]>();
      for (const edges of latestPerBody.values()) {
        for (const e of edges) out.set(e.id, e);
      }
      return out;
    };
    const doc = this.doc();
    let docChanged = false;
    const nextSketches: Record<string, typeof doc.sketches[string]> = {};
    for (const [sid, sketch] of Object.entries(doc.sketches)) {
      const cutoff = sketchCutoffIdx.get(sid);
      const edgeIndex = buildEdgeIndexUpTo(cutoff);
      // Source of truth for "what's projected" is now the on-edge
      // constraint list. Build [entity, externalRef] pairs from the
      // constraints so the rest of this loop can stay unchanged in
      // shape (just iterate pairs instead of entity.projectedFrom).
      const entitiesById = new Map(sketch.state.entities.map(e => [e.id, e]));
      const projectedPairs: Array<{
        entity: typeof sketch.state.entities[number]; edgeId?: string; vertexId?: string;
      }> = [];
      for (const c of sketch.state.constraints) {
        if (c.type !== 'on-edge' || !c.externalRef) continue;
        // Cross-part refs are resolved by the in-context resolver, not this
        // intra-part edge-index re-projection. Narrows to the local variant.
        if (c.externalRef.scope === 'cross-part') continue;
        const edgeId = c.externalRef.edgeId;
        const vertexId = c.externalRef.vertexId;
        for (const t of c.targets) {
          const e = entitiesById.get(t.entityId);
          if (e) projectedPairs.push({ entity: e, edgeId, vertexId });
        }
      }
      // Coradial-to-model-edge (REQ 830-832): a `coradial` constraint carries a
      // local center ref (sub:'center') on a single sketch circle/arc. Unlike
      // Convert-Entities (on-edge) the entity stays the user's own curve, so it
      // isn't in projectedPairs — but its center + radius must still track the
      // referenced circular edge each regen. Collect those here.
      const coradialPairs: Array<{ entity: typeof sketch.state.entities[number]; edgeId: string }> = [];
      for (const c of sketch.state.constraints) {
        if (c.type !== 'coradial' || !c.externalRef) continue;
        if (c.externalRef.scope === 'cross-part' || c.externalRef.sub !== 'center') continue;
        const eid = c.externalRef.edgeId;
        if (!eid) continue;
        const e = entitiesById.get(c.targets[0]?.entityId);
        if (e && (e.kind === 'circle' || e.kind === 'arc')) coradialPairs.push({ entity: e, edgeId: eid });
      }
      if (projectedPairs.length === 0 && coradialPairs.length === 0) {
        nextSketches[sid] = sketch;
        continue;
      }
      // Build a working copy of entities, mutating points referenced
      // by projected lines/circles to their fresh 2D coords.
      let sketchChanged = false;
      const newEntities = sketch.state.entities.map(e => e);
      // A projected endpoint is "pinned" only when a POSITION-
      // determining constraint references it — coincident with
      // another curve / point, fixed, or midpoint. Dimensions
      // (distance / hdist / vdist) and orientation constraints
      // (horizontal / parallel / equal / …) constrain relationships,
      // NOT absolute 2D position, so they shouldn't block on-edge
      // re-projection. Without this distinction, adding a smart dim
      // that references the source endpoint silently kills the
      // on-edge link.
      const isPointPinned = (pointId: string): boolean => {
        for (const c of sketch.state.constraints) {
          if (c.type !== 'coincident' && c.type !== 'fixed' && c.type !== 'midpoint') continue;
          if (!c.targets.some(t => t.entityId === pointId)) continue;
          if (c.type !== 'coincident' || coincidentOnCurve(sketch.state, c, pointId)) return true;
        }
        return false;
      };
      const updatePoint = (pid: string, x: number, y: number) => {
        if (isPointPinned(pid)) return;
        const idx = newEntities.findIndex(en => en.id === pid && en.kind === 'point');
        if (idx < 0) return;
        const cur = newEntities[idx] as PointEntity;
        if (Math.abs(cur.x - x) < 1e-9 && Math.abs(cur.y - y) < 1e-9) return;
        newEntities[idx] = { ...cur, x, y };
        sketchChanged = true;
      };
      for (const { entity: pe, edgeId, vertexId } of projectedPairs) {
        // Implicit point references (REQ 792–794): a single sketch point glued
        // to a model vertex (pin to its projection) or riding a model edge
        // (project onto the edge line, preserving where it sits).
        if (pe.kind === 'point' && vertexId) {
          const v = vertexIndex.get(vertexId);
          if (v) { const q = projectFrom3D(sketch.plane, v.position); updatePoint(pe.id, q.x, q.y); }
          continue;
        }
        if (pe.kind === 'point' && edgeId) {
          const e = edgeIndex.get(edgeId);
          if (e && e.isStraight) {
            const a = projectFrom3D(sketch.plane, e.endpoints[0]);
            const b = projectFrom3D(sketch.plane, e.endpoints[1]);
            const cur = pe as PointEntity;
            const q = closestPointOnSegment(a, b, { x: cur.x, y: cur.y });
            updatePoint(pe.id, q.x, q.y);
          }
          continue;
        }
        if (!edgeId) continue;  // vertex ref on a non-point entity — nothing to do
        const src = edgeIndex.get(edgeId);
        if (!src) continue;  // source missing — leave entity at last-known coords
        if (pe.kind === 'line' && src.isStraight) {
          const p1 = projectFrom3D(sketch.plane, src.endpoints[0]);
          const p2 = projectFrom3D(sketch.plane, src.endpoints[1]);
          // Endpoint correspondence isn't fixed: the kernel may
          // reorder a body edge's endpoints across regens, and a
          // trimmed sub-segment's startId / endId map to the source
          // endpoints based on geometric proximity, not insertion
          // order. Pick the assignment that minimises total travel
          // — without this, the FREE end of a trimmed sub-segment
          // can jump to the OPPOSITE source endpoint on rebuild,
          // visually flipping the kept side.
          const ln = pe as LineEntity;
          const sPt = newEntities.find(en => en.id === ln.startId && en.kind === 'point') as PointEntity | undefined;
          const ePt = newEntities.find(en => en.id === ln.endId && en.kind === 'point') as PointEntity | undefined;
          if (sPt && ePt) {
            const d2 = (a: PointEntity | { x: number; y: number }, b: { x: number; y: number }) =>
              (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
            const directCost = d2(sPt, p1) + d2(ePt, p2);
            const swapCost   = d2(sPt, p2) + d2(ePt, p1);
            const swap = swapCost < directCost;
            const startPinned = isPointPinned(ln.startId);
            const endPinned = isPointPinned(ln.endId);
            const startTarget = swap ? p2 : p1;
            const endTarget = swap ? p1 : p2;
            // Diagnostic log for "trim flips on rebuild". Enable with
            // `window.__cadDebug = true` in DevTools, exit the sketch,
            // and the console will print every projected line's
            // before/after along with whether each endpoint was
            // pinned, which target was chosen, and what coords actually
            // got written. Silent when the flag is off.
            if (typeof globalThis !== 'undefined'
                && (globalThis as { __cadDebug?: boolean }).__cadDebug) {
              const payload = {
                entityId: ln.id,
                edgeId,
                source_p1: p1, source_p2: p2,
                start: { id: ln.startId, coord: { x: sPt.x, y: sPt.y }, pinned: startPinned },
                end:   { id: ln.endId,   coord: { x: ePt.x, y: ePt.y }, pinned: endPinned },
                directCost, swapCost, swap,
                wouldWriteStart: startTarget,
                wouldWriteEnd:   endTarget,
              };
              // eslint-disable-next-line no-console
              console.log('[cad-reproject:line]\n' + JSON.stringify(payload, null, 2));
            }
            updatePoint(ln.startId, startTarget.x, startTarget.y);
            updatePoint(ln.endId,   endTarget.x,   endTarget.y);
          } else {
            // Defensive fallback when the endpoint records are gone
            // (shouldn't happen under normal flow).
            updatePoint(ln.startId, p1.x, p1.y);
            updatePoint(ln.endId, p2.x, p2.y);
          }
        } else if (pe.kind === 'circle' && src.polyline) {
          const proj = this._circleFromPolyline(src.polyline as Array<[number, number, number]>, sketch.plane);
          if (!proj) continue;
          const ce = pe as CircleEntity;
          updatePoint(ce.centerId, proj.cx, proj.cy);
          if (Math.abs(ce.radius - proj.radius) > 1e-9) {
            const idx = newEntities.findIndex(en => en.id === ce.id);
            newEntities[idx] = { ...ce, radius: proj.radius } as CircleEntity;
            sketchChanged = true;
          }
        } else if (pe.kind === 'arc' && src.polyline) {
          const proj = this._arcFromPolyline(src.polyline as Array<[number, number, number]>, sketch.plane);
          if (!proj) continue;
          const ae = pe as import('../../../cad/lib/types').ArcEntity;
          updatePoint(ae.centerId, proj.cx, proj.cy);
          updatePoint(ae.startId, proj.startX, proj.startY);
          updatePoint(ae.endId, proj.endX, proj.endY);
          if (Math.abs(ae.radius - proj.radius) > 1e-9 || ae.ccw !== proj.ccw) {
            const idx = newEntities.findIndex(en => en.id === ae.id);
            newEntities[idx] = { ...ae, radius: proj.radius, ccw: proj.ccw };
            sketchChanged = true;
          }
        }
      }
      // Coradial center refs: re-derive the referenced edge's center + radius
      // and move the sketch curve onto it. The edge is a full circle (closed
      // polyline → _circleFromPolyline) or an arc edge (open → _arcFromPolyline,
      // whose cx/cy/radius give the underlying circle). The sketch arc keeps its
      // own angular span — only its center + radius follow the model edge.
      for (const { entity: pe, edgeId } of coradialPairs) {
        const src = edgeIndex.get(edgeId);
        if (!src || !src.polyline) continue;
        const poly = src.polyline as Array<[number, number, number]>;
        const fit = this._circleFromPolyline(poly, sketch.plane)
          ?? this._arcFromPolyline(poly, sketch.plane);
        if (!fit) continue;
        if (pe.kind === 'circle') {
          const ce = pe as CircleEntity;
          updatePoint(ce.centerId, fit.cx, fit.cy);
          if (Math.abs(ce.radius - fit.radius) > 1e-9) {
            const idx = newEntities.findIndex(en => en.id === ce.id);
            newEntities[idx] = { ...ce, radius: fit.radius };
            sketchChanged = true;
          }
        } else if (pe.kind === 'arc') {
          const ae = pe as import('../../../cad/lib/types').ArcEntity;
          const c = newEntities.find((en): en is PointEntity => en.id === ae.centerId && en.kind === 'point');
          const sp = newEntities.find((en): en is PointEntity => en.id === ae.startId && en.kind === 'point');
          const ep = newEntities.find((en): en is PointEntity => en.id === ae.endId && en.kind === 'point');
          if (c && sp && ep) {
            const a0 = Math.atan2(sp.y - c.y, sp.x - c.x);
            const a1 = Math.atan2(ep.y - c.y, ep.x - c.x);
            updatePoint(ae.centerId, fit.cx, fit.cy);
            updatePoint(ae.startId, fit.cx + fit.radius * Math.cos(a0), fit.cy + fit.radius * Math.sin(a0));
            updatePoint(ae.endId, fit.cx + fit.radius * Math.cos(a1), fit.cy + fit.radius * Math.sin(a1));
          }
          if (Math.abs(ae.radius - fit.radius) > 1e-9) {
            const idx = newEntities.findIndex(en => en.id === ae.id);
            newEntities[idx] = { ...ae, radius: fit.radius };
            sketchChanged = true;
          }
        }
      }
      nextSketches[sid] = sketchChanged
        ? { ...sketch, state: { ...sketch.state, entities: newEntities } }
        : sketch;
      if (sketchChanged) docChanged = true;
    }
    if (docChanged) {
      // Update doc without calling save() — projected coords are
      // derived, not user-edited, and saving here triggers the next
      // regen, whose response triggers projection again, looping
      // indefinitely if anything (regen failure / floating-point
      // drift / source-body shift) keeps producing changes. The DB
      // may carry stale coords until the user makes a manual edit
      // that triggers save; backend re-projection handles the
      // staleness at kernel time so the running geometry is still
      // correct.
      this.doc.set({ ...doc, sketches: nextSketches });
    }
  }

  /** Label for the currently-picked revolve axis, derived from its
   * endpoint coordinates so the button reads like the sidebar's prior
   * list rows ("Vertical at x=5", "(0,0) → (10,5)"). Falls back to a
   * generic "axis picked" if endpoints aren't found. */
  revolveAxisLabel = computed<string | null>(() => {
    const id = this.revolveAxisLineId();
    if (!id) return null;
    const ctx = this.revolveSidebar();
    if (!ctx) return null;
    const sketch = this.doc().sketches[ctx.sketchId];
    if (!sketch) return null;
    const ln = sketch.state.entities.find(e => e.id === id);
    if (!ln || ln.kind !== 'line') return null;
    const findPt = (pid: string) => sketch.state.entities.find(
      (e): e is import('../../../cad/lib/types').PointEntity => e.id === pid && e.kind === 'point',
    );
    const a = findPt(ln.startId), b = findPt(ln.endId);
    if (!a || !b) return null;
    const fmt = (n: number) => Number.isInteger(n) ? `${n}` : n.toFixed(2);
    const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
    if (dx < 1e-4) return `Vertical at x=${fmt(a.x)}`;
    if (dy < 1e-4) return `Horizontal at y=${fmt(a.y)}`;
    return `(${fmt(a.x)}, ${fmt(a.y)}) → (${fmt(b.x)}, ${fmt(b.y)})`;
  });

  /** Apply the Extrude sidebar's current inputs. Branches on whether the
   * sidebar was opened to create a new extrude or to edit an existing one. */
  commitExtrudeSidebar() {
    const ctx = this.extrudeSidebar();
    if (!ctx) return;
    if (!this.canCommitExtrude()) return;
    const endCondition = this.resolveEndCondition();
    if (!endCondition) return;
    const distance = this.extrudeDistance();
    const flipped = this.extrudeFlipped();
    const merge = this.extrudeMerge();
    const bodyIds = this._scopeBodyIds();
    const regionIndices = this._liveRegionIndices(ctx.sketchId);
    const startCondition = this.resolveStartCondition();
    if (!startCondition) return;  // canCommitExtrude already gates this
    const d2End = this.resolveDir2EndCondition();
    const direction2 = (this.extrudeDir2Enabled() && this.extrudeEndKind() !== 'midPlane' && d2End)
      ? { distance: this.extrudeDir2Distance(), endCondition: d2End }
      : undefined;
    this.extrudeSidebar.set(null);
    this.extrudeHoveredRegion.set(null);
    this.vertexPickMode.set(false);
    this.facePickMode.set(false);
    this.setMode('idle');
    if (ctx.editingFeatureId) {
      // merge only applies to additive Extrude; updateFeatureParam ignores
      // it for cutExtrude (the field doesn't exist there).
      const patch: Partial<ExtrudeFeature> = {
        distance, flipped, regionIndices, endCondition,
        startCondition, direction2, bodyIds,
      };
      if (ctx.mode !== 'cutExtrude') patch.merge = merge;
      this.featureTree.set(setExtrudeKind(
        updateFeatureParam<ExtrudeFeature>(this.featureTree(), ctx.editingFeatureId, patch),
        ctx.editingFeatureId, ctx.mode,
      ));
      this._writeExtrudeEquations(ctx.editingFeatureId, !!direction2, startCondition.kind === 'offset');
      this.save();
    } else {
      this._applyExtrude(ctx.sketchId, {
        distance, flipped, regionIndices, endCondition, mode: ctx.mode, merge,
        startCondition, direction2, bodyIds,
      });
    }
  }

  /** Persist the active dim-input expressions to the equations doc
   * under the appropriate target keys. Called after addFeature /
   * updateFeatureParam so we know the feature id. Clears entries when
   * the corresponding expression is null (user typed a literal). */
  private _writeExtrudeEquations(featureId: string, hasDir2: boolean, hasOffset: boolean): void {
    let next = this.equations();
    const apply = (target: string, expression: string | null) => {
      next = expression === null ? removeEquation(next, target) : setEquation(next, target, expression);
    };
    apply(`feature.${featureId}.distance`, this.extrudeDistanceExpression());
    apply(
      `feature.${featureId}.direction2.distance`,
      hasDir2 ? this.extrudeDir2DistanceExpression() : null,
    );
    apply(
      `feature.${featureId}.startCondition.distance`,
      hasOffset ? this.extrudeStartOffsetExpression() : null,
    );
    this.equations.set(next);
  }

  private _writeRevolveEquations(featureId: string): void {
    let next = this.equations();
    const expr = this.revolveAngleExpression();
    next = expr === null
      ? removeEquation(next, `feature.${featureId}.angle`)
      : setEquation(next, `feature.${featureId}.angle`, expr);
    this.equations.set(next);
  }

  /** Toggle the open Extrude sidebar between Boss (additive 'extrude') and Cut
   * (subtractive 'cutExtrude'). The preview + commit both read the sidebar's
   * mode, so the change applies live. Switching mode also flips the extrude
   * direction — a boss extrudes away from the body, a cut goes into it, so the
   * same profile should reverse so it cuts inward instead of bossing outward. */
  setExtrudeSidebarMode(mode: 'extrude' | 'cutExtrude') {
    const cur = this.extrudeSidebar();
    if (!cur || cur.mode === mode) return;  // no-op if already in this mode
    this.extrudeSidebar.set({ ...cur, mode });
    this.extrudeFlipped.update(f => !f);
  }

  cancelExtrudeSidebar() {
    this.extrudeSidebar.set(null);
    this.extrudeHoveredRegion.set(null);
    this.extrudeUpToVertexId.set(null);
    this.extrudeUpToFaceId.set(null);
    this.extrudeUpToFaceFallback.set(null);
    this.extrudeStartUpToVertexId.set(null);
    this.extrudeStartUpToFaceId.set(null);
    this.extrudeStartUpToFaceFallback.set(null);
    this.vertexPickMode.set(false);
    this.facePickMode.set(false);
    this.setMode('idle');
  }

  isExtrudeRegionSelected(i: number): boolean {
    return this.extrudeSelectedRegions().has(i);
  }
  toggleExtrudeRegion(i: number) {
    const next = new Set(this.extrudeSelectedRegions());
    if (next.has(i)) next.delete(i); else next.add(i);
    this.extrudeSelectedRegions.set(next);
  }
  extrudeRegionIndices(): number[] {
    const ctx = this.extrudeSidebar();
    return ctx ? Array.from({ length: ctx.regionCount }, (_, i) => i) : [];
  }

  /** Commit the extrude feature to the feature tree. Pulled out of the
   * sidebar flow so both paths share the same finalisation logic
   * (auto-extrude after sketch-on-datum, manual extrude via sidebar). */
  private _applyExtrude(
    sketchId: string,
    result: {
      distance: number; flipped: boolean; regionIndices: number[];
      endCondition?: ExtrudeEndCondition;
      mode?: 'extrude' | 'cutExtrude';
      merge?: boolean;
      startCondition?: import('../../../cad/lib/types').ExtrudeStartCondition;
      direction2?: import('../../../cad/lib/types').ExtrudeDirection;
      bodyIds?: string[];
    },
  ) {
    const type = result.mode === 'cutExtrude' ? 'cutExtrude' : 'extrude';
    const featurePayload: any = {
      type, sketchId,
      distance: result.distance,
      flipped: result.flipped,
      regionIndices: result.regionIndices,
      endCondition: result.endCondition ?? { kind: 'blind' },
    };
    if (type === 'extrude' && result.merge === false) featurePayload.merge = false;
    if (result.bodyIds) featurePayload.bodyIds = result.bodyIds;
    // Persist startCondition only when it differs from the default —
    // keeps the JSON tidy for the common case.
    if (result.startCondition && result.startCondition.kind !== 'sketchPlane') {
      featurePayload.startCondition = result.startCondition;
    }
    if (result.direction2) featurePayload.direction2 = result.direction2;
    const { tree: nextTree, id: newFeatureId } = this._addFeatureAtRollback(this.featureTree(), featurePayload);
    this.featureTree.set(nextTree);
    // Persist any pending equation bindings under the new feature's id.
    if (newFeatureId) {
      this._writeExtrudeEquations(
        newFeatureId,
        !!result.direction2,
        result.startCondition?.kind === 'offset',
      );
    }
    // REQ 618 — extruded sketches auto-hide their 2D overlay. The user can
    // re-show via the feature-tree eye toggle if they need to inspect the
    // source profile.
    this.doc.set(setSketchVisibility(this.doc(), sketchId, false));
    this.save();
  }

  // Tree context-menu actions (REQs 607, 609, 610, 611) and sketch deletion (REQ 608).
  onTreeAction(action: FeatureTreeAction) {
    // View-only visibility toggles are allowed WITHOUT checkout — they don't
    // change the design geometry (sketch visibility is a render-layer flag,
    // cosmetic-threads visibility is a client-only signal). When the part is
    // checked out they persist; otherwise they apply as a transient view toggle.
    switch (action.action) {
      case 'toggle-sketch-visibility': return this.toggleSketchVisibility(action.sketchId);
      case 'toggle-cosmetic-threads-visibility': return this.cosmeticThreadsVisible.set(!this.cosmeticThreadsVisible());
    }
    // REQ 1040 — a read-only part can still open a sketch or feature to view
    // it: the sketch editor disables its tools, feature panels go inert
    // (cad-view-only host class), and save() refuses to persist.
    // REQ 1100 — copying never changes the model, so it needs no checkout.
    if (action.action === 'copy-items') return this.copyTreeItems(action);
    if (action.action === 'paste-items') return this.pasteFromMenu();
    if (this.readonly()) {
      if (action.action === 'edit-sketch') this.editSketch(action.sketchId);
      if (action.action === 'edit-feature') {
        this.editFeature(action.featureId);
        this.vertexPickMode.set(false);
        this.facePickMode.set(false);
        this.axisPickMode.set(false);
        this.edgePickMode.set(false);
      }
      return;
    }
    switch (action.action) {
      case 'edit-feature': return this.editFeature(action.featureId);
      case 'delete-feature': return this.deleteFeature(action.featureId);
      case 'toggle-feature-visibility': return this.toggleFeatureVisibility(action.featureId);
      case 'toggle-feature-suppression': return this.toggleFeatureSuppression(action.featureId);
      case 'rename-feature': return this.renameFeature(action.featureId, action.name);
      case 'edit-sketch': return this.editSketch(action.sketchId);
      case 'delete-sketch': return this.requestDeleteSketch(action.sketchId);
      case 'rename-sketch': return this.renameSketch(action.sketchId, action.name);
      case 'change-sketch-host': return this._beginChangeSketchHost(action.sketchId);
    }
  }

  /** REQ 1106 — `name` comes from the tree's inline rename editor. */
  private renameFeature(featureId: string, name: string) {
    const feature = this.featureTree().features.find(f => f.id === featureId);
    // Every kind except Origin carries `name` (REQ 624) — Origin has no
    // context menu, but guard anyway since this is reachable by id.
    if (!feature || feature.type === 'origin' || this.readonly()) return;
    const trimmed = name.trim();
    this.featureTree.set(updateFeatureParam<Exclude<Feature, OriginFeature>>(this.featureTree(), featureId, {
      name: trimmed || undefined,  // clearing the name reverts to default label
    }));
    // Metadata only — no geometry change, skip regen (same as renameSketch).
    this.save({ skipRegen: true });
  }

  private renameSketch(sketchId: string, name: string) {
    const sketch = this.doc().sketches[sketchId];
    if (!sketch || this.readonly()) return;
    const trimmed = name.trim();
    this.doc.set(setSketchName(this.doc(), sketchId, trimmed));
    // Renaming a sketch is metadata only — no geometry change, skip regen.
    this.save({ skipRegen: true });
  }

  private toggleSketchVisibility(sketchId: string) {
    const ids = this.batchSketchTargets(sketchId);
    const anchor = this.doc().sketches[sketchId];
    if (!anchor) return;
    // Anchor the next visibility off the right-clicked sketch so every batch
    // member lands in the same visible/hidden state (predictable bulk toggle).
    const nextVisible = anchor.visible === false;
    let doc = this.doc();
    for (const id of ids) {
      if (!doc.sketches[id]) continue;
      doc = setSketchVisibility(doc, id, nextVisible);
    }
    this.doc.set(doc);
    // Sketch visibility is a render-layer flag only — it never changes the
    // solid geometry. Persist it (no regenerate) while the part is checked out;
    // otherwise leave it as a transient view toggle so show/hide works without
    // checking the part out (mirrors how body visibility behaves).
    if (this.isLockedByMe()) this.save({ skipRegen: true });
  }

  // Same rule as batchTargets but for the selectedSketches signal.
  private batchSketchTargets(sketchId: string): string[] {
    const sel = this.selectedSketches();
    return sel.has(sketchId) && sel.size > 1 ? Array.from(sel) : [sketchId];
  }

  private editFeature(featureId: string) {
    const feature = this.featureTree().features.find(f => f.id === featureId);
    if (!feature) return;
    if (feature.type === 'revolve' || feature.type === 'cutRevolve') {
      this._editRevolve(feature);
      return;
    }
    if (feature.type === 'sweep' || feature.type === 'cutSweep') {
      this._editSweep(feature);
      return;
    }
    if (feature.type === 'datumPlane') {
      this._editDatumPlane(feature);
      return;
    }
    if (feature.type === 'datumAxis') {
      this._editDatumAxis(feature);
      return;
    }
    if (feature.type === 'datumPoint') {
      this._editDatumPoint(feature);
      return;
    }
    if (feature.type === 'mirror' || feature.type === 'linearPattern' || feature.type === 'circularPattern') {
      this._editPattern(feature);
      return;
    }
    if (feature.type === 'shell') {
      this._editShell(feature);
      return;
    }
    if (feature.type === 'combine') {
      this._editCombine(feature);
      return;
    }
    if (feature.type === 'hole') {
      this._editHole(feature);
      return;
    }
    if (feature.type === 'loft') {
      // Rehydrate the Loft sidebar in editing mode (REQ 854) — commit
      // already handles editingFeatureId in commitLoftSidebar.
      this.activeSketchId.set(null);
      this.setMode('idle');
      this.loftSketchIds.set([...feature.sketchIds]);
      this.loftMerge.set(feature.merge !== false);
      this.loftSidebar.set({ editingFeatureId: featureId });
      return;
    }
    if (feature.type === 'mirrorBody') {
      this._editPattern(feature);
      return;
    }
    if (feature.type === 'moveCopyBody') {
      this._editMoveCopyBody(feature);
      return;
    }
    if (feature.type === 'fillet' || feature.type === 'chamfer') {
      const f = feature as any;
      this.edgeBlendValue.set(feature.type === 'fillet' ? Number(f.radius) : Number(f.distance));
      this.edgeBlendValueExpression.set(null);
      this.edgeBlendEdges.set((f.edges || []).map((e: any, idx: number) => ({
        edgeId: `edit#${idx}`,  // synthetic id — kernel re-matches by endpoints
        start: e.start,
        end: e.end,
        ...(typeof e.value === 'number' ? { value: e.value } : {}),
        ...(typeof e.faceId === 'string' ? { faceId: e.faceId } : {}),
        ...(typeof e.edgeGroupId === 'string' ? { edgeGroupId: e.edgeGroupId } : {}),
        ...(Array.isArray(e.faces) ? { faces: e.faces } : {}),
      })));
      // Restore chamfer-specific mode + extras. Legacy chamfer records
      // without `mode` set count as 'equal' so they keep rendering the
      // same way they always did.
      if (feature.type === 'chamfer') {
        this.edgeBlendChamferMode.set((f.mode as ChamferFeature['mode']) || 'equal');
        this.edgeBlendDistance2.set(typeof f.distance2 === 'number' ? f.distance2 : 1);
        this.edgeBlendDistance2Expression.set(null);
        this.edgeBlendAngle.set(typeof f.angle === 'number' ? f.angle : 45);
        this.edgeBlendAngleExpression.set(null);
      }
      // Edges usually just need a value tweak; arm picking only when there's
      // nothing usable — no edges, or the feature failed (edges lost in regen).
      this.edgePickMode.set(this.edgeBlendEdges().length === 0 || this.mergedFeatureErrors().has(featureId));
      this.edgeBlendSidebar.set({ kind: feature.type, editingFeatureId: featureId });
      return;
    }
    if (feature.type !== 'extrude' && feature.type !== 'cutExtrude') return;
    const sketch = this.doc().sketches[feature.sketchId];
    const regionCount = sketch ? extractRegions(sketch.state, this.textResolver()).regions.length : 1;
    // Reuse the same Extrude sidebar in "editing" mode: commit updates the
    // existing feature rather than appending a new one.
    this.extrudeDistance.set(feature.distance);
    // Populate expression signals from the equations doc — if this
    // feature is driven by an equation the user sees the expression
    // text + Σ badge in the dim-input. Null when there's no binding.
    this.extrudeDistanceExpression.set(this.featureEquation(`feature.${featureId}.distance`));
    this.extrudeDir2DistanceExpression.set(this.featureEquation(`feature.${featureId}.direction2.distance`));
    this.extrudeStartOffsetExpression.set(this.featureEquation(`feature.${featureId}.startCondition.distance`));
    this.extrudeFlipped.set(feature.flipped === true);
    // merge only on additive extrude — cut features don't carry the flag.
    this.extrudeMerge.set(feature.type === 'extrude' ? (feature as ExtrudeFeature).merge !== false : true);
    this.extrudeSelectedRegions.set(new Set(feature.regionIndices ?? [0]));
    const ec = feature.endCondition ?? { kind: 'blind' };
    this.extrudeEndKind.set(ec.kind);
    this.extrudeUpToVertexId.set(ec.kind === 'upToVertex' ? ec.vertexId : null);
    // upToSurface and offsetFromSurface share the face picker — populate
    // extrudeUpToFaceId for either kind. Offset distance + flip are
    // split for the UI (magnitude + flip), mirroring the offset start.
    const ecFaceId = ec.kind === 'upToSurface' || ec.kind === 'offsetFromSurface' ? ec.faceId
      : ec.kind === 'upToBody' ? (ec.faceId ?? null)
      : null;
    const ecFallback = (ec.kind === 'upToSurface' || ec.kind === 'offsetFromSurface') && ec.fallbackPlane
      ? ec.fallbackPlane : null;
    this.extrudeUpToFaceId.set(ecFaceId);
    this.extrudeUpToFaceFallback.set(ecFallback);
    this.extrudeOffsetFromFaceDistance.set(ec.kind === 'offsetFromSurface' ? Math.abs(ec.offset) : 10);
    this.extrudeOffsetFromFaceFlipped.set(ec.kind === 'offsetFromSurface' && ec.offset < 0);
    this.extrudeOffsetFromFaceExpression.set(this.featureEquation(`feature.${featureId}.endCondition.offset`));
    // Hydrate start condition + direction 2 from the stored feature.
    // For offset start, split the signed distance into magnitude + flip
    // so the UI can present them as separate controls.
    const sc = (feature as ExtrudeFeature).startCondition ?? { kind: 'sketchPlane' as const };
    this.extrudeStartKind.set(sc.kind);
    this.extrudeStartOffset.set(sc.kind === 'offset' ? Math.abs(sc.distance) : 0);
    this.extrudeStartOffsetFlipped.set(sc.kind === 'offset' && sc.distance < 0);
    this.extrudeStartUpToVertexId.set(sc.kind === 'upToVertex' ? sc.vertexId : null);
    const scFaceId = sc.kind === 'upToSurface' || sc.kind === 'offsetFromSurface' ? sc.faceId : null;
    const scFallback = (sc.kind === 'upToSurface' || sc.kind === 'offsetFromSurface') && sc.fallbackPlane
      ? sc.fallbackPlane : null;
    this.extrudeStartUpToFaceId.set(scFaceId);
    this.extrudeStartUpToFaceFallback.set(scFallback);
    this.extrudeStartOffsetFromFaceDistance.set(sc.kind === 'offsetFromSurface' ? Math.abs(sc.offset) : 0);
    this.extrudeStartOffsetFromFaceFlipped.set(sc.kind === 'offsetFromSurface' && sc.offset < 0);
    this.extrudeStartOffsetFromFaceExpression.set(this.featureEquation(`feature.${featureId}.startCondition.offset`));
    const d2 = (feature as ExtrudeFeature).direction2;
    this.extrudeDir2Enabled.set(!!d2);
    this.extrudeDir2Distance.set(d2 ? d2.distance : 10);
    const d2ec = d2 ? d2.endCondition : { kind: 'blind' as const };
    this.extrudeDir2EndKind.set(d2ec.kind);
    this.extrudeDir2UpToVertexId.set(d2ec.kind === 'upToVertex' ? d2ec.vertexId : null);
    const d2FaceId = d2ec.kind === 'upToSurface' || d2ec.kind === 'offsetFromSurface' ? d2ec.faceId : null;
    const d2Fallback = (d2ec.kind === 'upToSurface' || d2ec.kind === 'offsetFromSurface') && d2ec.fallbackPlane
      ? d2ec.fallbackPlane : null;
    this.extrudeDir2UpToFaceId.set(d2FaceId);
    this.extrudeDir2UpToFaceFallback.set(d2Fallback);
    this.extrudeDir2OffsetFromFaceDistance.set(d2ec.kind === 'offsetFromSurface' ? Math.abs(d2ec.offset) : 10);
    this.extrudeDir2OffsetFromFaceFlipped.set(d2ec.kind === 'offsetFromSurface' && d2ec.offset < 0);
    this.extrudeDir2OffsetFromFaceExpression.set(this.featureEquation(`feature.${featureId}.direction2.endCondition.offset`));
    this.extrudeSidebar.set({
      sketchId: feature.sketchId,
      regionCount,
      mode: feature.type === 'cutExtrude' ? 'cutExtrude' : 'extrude',
      editingFeatureId: featureId,
    });
  }

  /** Rehydrate the Sweep sidebar from an existing SweepFeature or
   * CutSweepFeature. Same pattern as _editRevolve. */
  private _editSweep(feature: import('../../../cad/lib/types').SweepFeature | import('../../../cad/lib/types').CutSweepFeature) {
    this.sweepProfileSketchId.set(feature.profileSketchId);
    this.sweepPathSketchId.set(feature.pathSketchId);
    this.sweepMerge.set(feature.type === 'sweep' ? (feature.merge !== false) : true);
    this.sweepSidebar.set({
      mode: feature.type,
      editingFeatureId: feature.id,
    });
  }

  /** Rehydrate the Revolve sidebar from an existing RevolveFeature or
   * CutRevolveFeature. The mode is preserved on commit so the right
   * feature kind gets written back. */
  private _editRevolve(feature: import('../../../cad/lib/types').RevolveFeature | import('../../../cad/lib/types').CutRevolveFeature) {
    const sketch = this.doc().sketches[feature.sketchId];
    const regionCount = sketch ? extractRegions(sketch.state, this.textResolver()).regions.length : 1;
    this.revolveAxisLineId.set(feature.axisLineId);
    this.revolveAngle.set(feature.angle);
    this.revolveAngleExpression.set(this.featureEquation(`feature.${feature.id}.angle`));
    this.revolveFlipped.set(feature.flipped === true);
    this.revolveMerge.set(feature.type === 'revolve' ? feature.merge !== false : true);
    this.extrudeSelectedRegions.set(new Set(feature.regionIndices ?? [0]));
    this.revolveSidebar.set({
      sketchId: feature.sketchId,
      regionCount,
      mode: feature.type === 'cutRevolve' ? 'cutRevolve' : 'revolve',
      editingFeatureId: feature.id,
    });
  }

  /** Re-open the Datum Plane sidebar populated with this feature's
   * stored picks + scalars. Sidebar sits in "editing" mode so commit
   * updates the existing feature instead of appending a new one. */
  private _editDatumPlane(feature: DatumPlaneFeature) {
    this._resetDatumPlaneInputs();
    const m = feature.method;
    switch (m.kind) {
      case 'offset':
        this.datumPlaneRefA.set(m.planeRef);
        this.datumPlaneDistance.set(m.distance);
        this.datumPlaneFlipped.set(m.flipped === true);
        break;
      case 'parallelThroughPoint':
        this.datumPlaneRefA.set(m.planeRef);
        this.datumPlaneVertices.set([m.vertexRef]);
        break;
      case 'angleThroughEdge':
        this.datumPlaneRefA.set(m.planeRef);
        this.datumPlaneEdge.set(m.edgeRef);
        this.datumPlaneAngle.set(m.angleDeg);
        break;
      case 'threePoints':
        this.datumPlaneVertices.set([m.vertexRefs[0], m.vertexRefs[1], m.vertexRefs[2]]);
        break;
      case 'midPlane':
        this.datumPlaneRefA.set(m.planeRefA);
        this.datumPlaneRefB.set(m.planeRefB);
        break;
      case 'lineAndPerpFace':
        this.datumPlaneEdge.set(m.edgeRef);
        this.datumPlaneRefA.set(m.planeRef);
        break;
      case 'pointAndPerpEdge':
        this.datumPlaneVertices.set([m.vertexRef]);
        this.datumPlaneEdge.set(m.edgeRef);
        break;
      case 'tangentCylinder':
        this.datumPlaneCylinderFaceId.set(m.cylinderFaceId);
        this.datumPlaneRefA.set(m.planeRef);
        this.datumPlaneFlipped.set(m.flipped === true);
        break;
    }
    this.datumPlaneSidebar.set({ method: m.kind, editingFeatureId: feature.id });
    this._armDatumPlanePicks();
  }

  /** Re-open the Pattern sidebar populated with a Mirror / Linear /
   * Circular feature's state. REQ 658. */
  private _editPattern(
    feature: import('../../../cad/lib/types').MirrorFeatureFeature
          | import('../../../cad/lib/types').LinearPatternFeature
          | import('../../../cad/lib/types').CircularPatternFeature
          | import('../../../cad/lib/types').MirrorBodyFeature,
  ) {
    this._resetPatternInputs();
    // Legacy feature-less patterns repeat the body (Bodies mode).
    this.patternSeedKind.set('bodies');
    if (feature.type === 'mirrorBody') {
      this.patternPlaneRef.set(feature.planeRef);
      this.mirrorBodyBodyIds.set([...feature.bodyIds]);
      this.mirrorBodyKeepOriginals.set(feature.keepOriginals !== false);
      this.mirrorBodyMerge.set(feature.merge === true);
      this.patternSidebar.set({ kind: 'mirror', editingFeatureId: feature.id });
      this.setPatternPickTarget('seeds');
      return;
    }
    if (feature.type === 'mirror') {
      this.patternPlaneRef.set(feature.planeRef);
      if (feature.seedKind !== 'features') {
        // A body-mode Mirror fused the most recent body with its mirror —
        // the same as Mirror Body with Keep originals + Merge.
        const idx = this.featureTree().features.findIndex(f => f.id === feature.id);
        const before = this.bodiesForTree().filter(b => {
          const i = this.featureTree().features.findIndex(f => f.id === b.id.split('#')[0]);
          return i >= 0 && i < idx;
        });
        const last = before.at(-1);
        this.mirrorBodyBodyIds.set(last ? [last.id] : []);
        this.mirrorBodyMerge.set(true);
      }
    } else if (feature.type === 'linearPattern') {
      const d1 = feature.direction1;
      this._loadAxis('dir1', d1.axisRef);
      this.patternDir1Spacing.set(d1.spacing);
      this.patternDir1SpacingExpression.set(this.featureEquation(`feature.${feature.id}.direction1.spacing`));
      this.patternDir1Count.set(d1.count);
      this.patternDir1CountExpression.set(this.featureEquation(`feature.${feature.id}.direction1.count`));
      this.patternDir1Flipped.set(d1.flipped === true);
      const d2 = feature.direction2;
      if (d2) {
        this.patternDir2Enabled.set(true);
        this._loadAxis('dir2', d2.axisRef);
        this.patternDir2Spacing.set(d2.spacing);
        this.patternDir2SpacingExpression.set(this.featureEquation(`feature.${feature.id}.direction2.spacing`));
        this.patternDir2Count.set(d2.count);
        this.patternDir2CountExpression.set(this.featureEquation(`feature.${feature.id}.direction2.count`));
        this.patternDir2Flipped.set(d2.flipped === true);
      }
    } else if (feature.type === 'circularPattern') {
      this._loadAxis('circ', feature.axisRef);
      this.patternCircCount.set(feature.count);
      this.patternCircCountExpression.set(this.featureEquation(`feature.${feature.id}.count`));
      this.patternCircMode.set(feature.mode);
      this.patternCircAngleDeg.set(feature.angleDeg);
      this.patternCircAngleExpression.set(this.featureEquation(`feature.${feature.id}.angle`));
      this.patternCircFlipped.set(feature.flipped === true);
    }
    // REQ 822 — restore feature-mode seed selection.
    if (feature.seedKind === 'features') {
      this.patternSeedKind.set('features');
      this.patternSeedFeatureIds.set([...(feature.seedFeatureIds ?? [])]);
      // Default ON: only an explicit false unchecks it (matches the backend).
      this.patternGeometryPattern.set(feature.geometryPattern !== false);
    }
    this.patternSidebar.set({ kind: feature.type, editingFeatureId: feature.id });
    this.setPatternPickTarget('seeds');
  }

  // REQ 626 — if the right-clicked feature is part of the current selection
  // (size > 1), batch the action across the whole selection. Otherwise act
  // on just the clicked feature and leave the selection alone.
  private batchTargets(featureId: string): string[] {
    const sel = this.selectedFeatures();
    return sel.has(featureId) && sel.size > 1 ? Array.from(sel) : [featureId];
  }

  private deleteFeature(featureId: string) {
    // Route the context-menu delete through the SAME confirm dialog as the Del
    // key (with the "also delete linked sketch" checkbox). Make the
    // right-clicked feature (and its batch) the active selection first.
    const ids = this.batchTargets(featureId);
    this.selectedFeatures.set(new Set(ids));
    this.deleteSelectedFeatures();
  }

  /** Del-key deletion of the current feature-tree selection, via a confirm
   * dialog that also offers to delete linked sketches that no surviving feature
   * uses. Origin is never deletable; skips when nothing deletable is selected
   * or the part is read-only. */
  private deleteSelectedFeatures() {
    if (this.readonly()) return;
    const tree = this.featureTree();
    const featById = new Map(tree.features.map(f => [f.id, f]));
    const ids = [...this.selectedFeatures()].filter(id => {
      const f = featById.get(id);
      return f && f.type !== 'origin';
    });
    if (ids.length === 0) return;
    const delSet = new Set(ids);
    const featureNames = ids.map(id => {
      const f = featById.get(id) as { name?: string; type?: string } | undefined;
      return f?.name?.trim() || f?.type || id;
    });

    // Linked sketches eligible to also delete: referenced by a deleted feature
    // AND by no surviving (non-deleted) feature.
    const deletedSketchIds = new Set<string>();
    for (const id of ids) {
      const sid = (featById.get(id) as { sketchId?: string } | undefined)?.sketchId;
      if (sid) deletedSketchIds.add(sid);
    }
    const doc = this.doc();
    const eligibleSketchIds = [...deletedSketchIds].filter(sid =>
      doc.sketches[sid] &&
      !tree.features.some(f => !delSet.has(f.id) && (f as { sketchId?: string }).sketchId === sid));
    const deletableSketchLabels = eligibleSketchIds.map(sid => {
      const s = doc.sketches[sid] as { name?: string } | undefined;
      return s?.name?.trim() || sid;
    });

    this.dialog.open(CadFeatureDeleteDialogComponent, {
      data: { featureNames, deletableSketchLabels },
      width: '420px',
    }).afterClosed().subscribe((res: FeatureDeleteResult | undefined) => {
      if (!res || !res.confirmed) return;
      let nextTree = this.featureTree();
      for (const id of ids) nextTree = removeFeature(nextTree, id);
      this.featureTree.set(nextTree);
      if (res.deleteSketches && eligibleSketchIds.length > 0) {
        let nextDoc = this.doc();
        for (const sid of eligibleSketchIds) nextDoc = deleteSketch(nextDoc, sid);
        this.doc.set(nextDoc);
      }
      this.selectedFeatures.set(new Set());
      this._selAnchor = null;
      this.save();
    });
  }

  private toggleFeatureVisibility(featureId: string) {
    const ids = this.batchTargets(featureId);
    // Anchor the new visibility off the right-clicked feature's current state
    // so every batch member ends in the same visibility (intuitive bulk toggle).
    const anchor = this.featureTree().features.find(f => f.id === featureId);
    if (!anchor || anchor.type === 'origin') return;
    // REQ 610/840: only datum features keep a render-only visible flag.
    // Solid features route to suppression — the explicit regen exclusion.
    const isDatum = (t: string) => t === 'datumPlane' || t === 'datumAxis' || t === 'datumPoint';
    if (!isDatum(anchor.type)) { this.toggleFeatureSuppression(featureId); return; }
    const nextVisible = anchor.visible === false;
    let tree = this.featureTree();
    for (const id of ids) {
      const f = tree.features.find(ft => ft.id === id);
      if (!f || !isDatum(f.type)) continue;
      tree = updateFeatureParam<DatumPlaneFeature>(tree, id, { visible: nextVisible });
    }
    this.featureTree.set(tree);
    // Visibility is a view preference — allow toggling on a locked part, but
    // only persist when checked out.
    if (!this.readonly()) this.save();
  }

  /** SolidWorks-style suppression. Skips the feature entirely in regen
   * (distinct from hiding which only affects rendering). Bulk applies
   * when the right-clicked feature is part of a multi-select. */
  private toggleFeatureSuppression(featureId: string) {
    const ids = this.batchTargets(featureId);
    const anchor = this.featureTree().features.find(f => f.id === featureId);
    if (!anchor || anchor.type === 'origin') return;
    const nextSuppressed = !((anchor as ExtrudeFeature).suppressed === true);
    let tree = this.featureTree();
    for (const id of ids) {
      const f = tree.features.find(ft => ft.id === id);
      if (!f || f.type === 'origin') continue;
      tree = updateFeatureParam<ExtrudeFeature>(tree, id, { suppressed: nextSuppressed });
    }
    this.featureTree.set(tree);
    this.save();
  }

  editSketch(sketchId: string) {
    const sketch = this.doc().sketches[sketchId];
    if (!sketch) return;
    // Force the sketch visible while editing. Save the pre-edit
    // visibility so onExitSketch can restore it — users frequently
    // hide a sketch after the parent feature is created, but still
    // need to see it while editing. Transient + per-editor-session.
    this._sketchVisibilityBeforeEdit = {
      sketchId,
      wasVisible: sketch.visible !== false,
    };
    if (sketch.visible === false) {
      this.doc.set(setSketchVisibility(this.doc(), sketchId, true));
    }
    this.activeSketchId.set(sketchId);
    this.setMode('idle');
  }

  /** Pre-edit visibility snapshot — see editSketch / onExitSketch. */
  private _sketchVisibilityBeforeEdit: { sketchId: string; wasVisible: boolean } | null = null;

  /** Per-(featureId,bodyId) hash map of the last body state we
   * actually applied to `perBodyGeometry`. Lets us drop redundant
   * cache-hit feature-result events from the regen stream — the
   * geometry didn't change, no point rebuilding meshes. Not cleared
   * between regen passes: a feature whose paramHash genuinely changed
   * arrives with a new hash and applies normally; cache-hit re-emits
   * keep their old hash and silently no-op. */
  private _lastEmittedBodyHashes = new Map<string, string>();

  /** Saved rollback bar position while an edit sidebar is open. Set
   * to `undefined` outside of edit mode; carries the user's pre-edit
   * value while editing so the restore-on-exit effect can put it back.
   * `null` (no prior bar) is a meaningful saved value. */
  private _savedRollbackForEdit: number | null | undefined = undefined;
  private _savedRollbackSketchCaForEdit: number | null | undefined = undefined;

  /** Computed: which feature index the rollback bar should sit at while
   * the user is editing something. Returns null when no edit sidebar
   * is open and no sketch is being edited (rollback stays user-driven).
   *
   * - Editing a feature → bar drops AFTER that feature (so the user
   *   sees the feature being edited but no downstream features).
   * - Editing a sketch → bar drops BEFORE the first feature that
   *   consumes the sketch (so the user sees the model state the
   *   sketch is layered onto without the consuming feature or any
   *   downstream features). Sketches not consumed by any feature
   *   leave the bar alone.
   */
  editRollbackTarget = computed<number | null>(() => {
    const features = this.featureTree().features;
    // Sketch edit — find the consumer feature index.
    const sid = this.activeSketchId();
    if (sid) {
      const idx = features.findIndex(f => {
        switch (f.type) {
          case 'extrude':
          case 'cutExtrude':
          case 'revolve':
          case 'cutRevolve':
            return (f as any).sketchId === sid;
          case 'sweep':
          case 'cutSweep':
            return (f as any).profileSketchId === sid || (f as any).pathSketchId === sid;
          case 'loft':
            return Array.isArray((f as any).sketchIds) && (f as any).sketchIds.includes(sid);
          default:
            return false;
        }
      });
      return idx >= 0 ? idx : null;
    }
    // Feature edit — read editingFeatureId off whichever sidebar owns
    // it. Each sidebar uses the same field name when in edit mode.
    const editingId =
      this.extrudeSidebar()?.editingFeatureId ??
      this.revolveSidebar()?.editingFeatureId ??
      this.sweepSidebar()?.editingFeatureId ??
      this.edgeBlendSidebar()?.editingFeatureId ??
      this.datumPlaneSidebar()?.editingFeatureId ??
      this.datumAxisSidebar()?.editingFeatureId ??
      this.datumPointSidebar()?.editingFeatureId ??
      this.patternSidebar()?.editingFeatureId ??
      this.shellSidebar()?.editingFeatureId ??
      this.combineSidebar()?.editingFeatureId ??
      this.holeSidebar()?.editingFeatureId ??
      this.loftSidebar()?.editingFeatureId ??
      this.moveCopyBodySidebar()?.editingFeatureId ?? null;
    if (editingId) {
      const idx = features.findIndex(f => f.id === editingId);
      if (idx < 0) return null;
      // Pattern + Shell edits need the edited feature EXCLUDED from
      // the displayed geometry — otherwise the live preview / face
      // picks reference the already-modified body, which produces
      // "pattern of a pattern" (REQ 658) or makes it impossible to
      // pick the un-shelled cap (REQ 659). Extrude/revolve/sweep are
      // excluded too (REQ 1018): their live preview stands in for the
      // saved body, which would otherwise hide faces/vertices the start
      // and end conditions need to pick. Other kinds keep the legacy
      // include-self behavior (rollback at idx+1).
      const feature = features[idx];
      const isBodyModifier = feature && (
        feature.type === 'extrude' ||
        feature.type === 'cutExtrude' ||
        feature.type === 'revolve' ||
        feature.type === 'cutRevolve' ||
        feature.type === 'sweep' ||
        feature.type === 'cutSweep' ||
        feature.type === 'mirror' ||
        feature.type === 'linearPattern' ||
        feature.type === 'circularPattern' ||
        feature.type === 'shell' ||
        feature.type === 'combine' ||
        feature.type === 'mirrorBody' ||
        feature.type === 'moveCopyBody'
      );
      return isBodyModifier ? idx : idx + 1;
    }
    return null;
  });

  private requestDeleteSketch(sketchId: string) {
    const ids = this.batchSketchTargets(sketchId);
    // Collect every dependent feature across the whole delete batch — one
    // warning dialog for the lot, not N dialogs that the user has to dismiss
    // one by one.
    const features = this.featureTree().features;
    // Shared predicate with the cascade (REQ 608) — covers extrude/revolve
    // variants, sweep profile+path, and loft profiles, so no dependent kind
    // can slip past the warning dialog.
    const dependents = features
      .filter(f => ids.some(id => featureReferencesSketch(f, id)))
      .map(f => f.id);
    if (dependents.length === 0) {
      // No references — just delete all selected.
      for (const id of ids) this.applySketchDelete(id, 'break');
      this.selectedSketches.set(new Set());
      return;
    }
    const ref = this.dialog.open(SketchDeleteWarningDialogComponent, {
      data: { sketchId, dependentFeatureIds: dependents },
      width: '420px',
    });
    ref.afterClosed().subscribe((choice: SketchDeleteAction | null) => {
      if (!choice || choice === 'cancel') return;
      for (const id of ids) this.applySketchDelete(id, choice);
      this.selectedSketches.set(new Set());
    });
  }

  /** Open the equations panel. Every commit inside the dialog pushes
   * the new doc back via the onChange callback; the parent's save()
   * is debounced so rapid edits batch into a single PATCH+regen. */
  openEquationsPanel(): void {
    const ro = this.readonly();
    // Built-in part variables (the same ones `#{...}` text substitution uses) —
    // sourced from textVariables() so partRevision shows the draft rev, matching
    // the sketch. Shown read-only so the user sees what's available.
    const tv = this.textVariables();
    const defaultVariables = ['partName', 'partNumber', 'partRevision', 'manufacturerPN']
      .filter(n => n in tv)
      .map(n => ({ name: n, value: tv[n] }));
    this.dialog.open(CadEquationsPanelComponent, {
      data: {
        doc: this.equations(),
        defaultVariables,
        // View-only when the part isn't checked out — the user can see the
        // variables but can't edit them.
        readonly: ro,
        onChange: ro ? undefined : (next: EquationDoc) => {
          this.equations.set(next);
          this.save();
        },
      },
      width: '720px',
      maxHeight: '85vh',
    });
  }

  /** Open the configurations / design-table panel (REQ: configurations).
   * Mutations push back live via onChange — the parent writes them onto
   * featureTree (where they ride saves + the VCS automatically) and the
   * debounced save() triggers a regen at the new active configuration. */
  openConfigurationsPanel(): void {
    const ro = this.readonly();
    const tree = this.featureTree();
    const features = tree.features
      .filter(f => f.type !== 'origin')
      .map((f, i) => ({
        id: f.id,
        label: (f as { name?: string }).name?.trim() || `${f.type} ${i + 1}`,
        suppressed: (f as { suppressed?: boolean }).suppressed === true,
      }));
    this.dialog.open(CadConfigurationsPanelComponent, {
      data: {
        configurations: tree.configurations ?? [],
        activeConfigurationId: tree.activeConfigurationId,
        equations: this.equations(),
        features,
        readonly: ro,
        onChange: ro ? undefined : (configs: import('../../../cad/lib/types').CadConfiguration[], activeId: string | undefined) => {
          const cur = this.featureTree();
          const next = { ...cur, configurations: configs } as typeof cur;
          if (activeId) next.activeConfigurationId = activeId;
          else delete (next as { activeConfigurationId?: string }).activeConfigurationId;
          this.featureTree.set(next);
          this.save();
        },
      },
      width: 'auto',
      maxWidth: '95vw',
      maxHeight: '85vh',
    });
  }

  /** Bind a feature parameter to an equation (or unbind it). Called by
   * the dim-input components when the user commits an `=expr` entry or
   * clears it. `target` is the equations-doc key (e.g.
   * `feature.f20.distance`); expression=null removes the entry. */
  setFeatureEquation(target: string, expression: string | null): void {
    const next = expression === null
      ? removeEquation(this.equations(), target)
      : setEquation(this.equations(), target, expression);
    this.equations.set(next);
  }

  /** Returns the expression currently bound to a target key, or null
   * if the target isn't equation-driven. Used by dim-input templates
   * to populate their `expression` input. */
  featureEquation(target: string): string | null {
    return this.equations().entries[target]?.expression ?? null;
  }

  private applySketchDelete(sketchId: string, action: 'cascade' | 'break') {
    // If we're currently editing the sketch we're about to delete, exit sketch mode.
    if (this.activeSketchId() === sketchId) this.activeSketchId.set(null);
    this.doc.set(deleteSketch(this.doc(), sketchId));
    if (action === 'cascade') {
      this.featureTree.set(removeFeaturesReferencingSketch(this.featureTree(), sketchId));
    }
    this.save();
  }

  private loadModel(id: number) {
    const wantBranch = this.pendingUrlBranch;
    this.pendingUrlBranch = null;
    this.loading.set(true);
    this.cadApi.getById(id).subscribe({
      next: m => {
        // If the URL targets a specific branch and the shared working copy is
        // on a different one, switch it before bootstrapping. This is what makes
        // a per-branch URL actually land on that branch (and lets two windows
        // open distinct branches of the same part by their distinct URLs).
        if (wantBranch && (m.branchName || 'main') !== wantBranch) {
          this.vcsApi.switchBranch(m.id, wantBranch).subscribe({
            next: sm => this.bootstrap(sm),
            error: () => this.bootstrap(m),  // branch gone / dirty — fall back to current
          });
          return;
        }
        this.bootstrap(m);
      },
      error: err => { this.loading.set(false); this.errors.showError(err?.error?.error || 'Failed to load CAD model'); },
    });
  }

  /**
   * REQ 743 — open a historical commit read-only. Loads the working-copy row
   * only for context (part, defaultView), then overlays the commit's doc +
   * geometry. Deliberately bypasses checkout/lock/stream/save/regenerate: this
   * is a non-mutating view of frozen history, so `readonly()` is forced true
   * via the `viewingCommit` signal and the live working copy is untouched.
   */
  private loadCommitView(modelId: number, hash: string) {
    this.loading.set(true);
    this.cadApi.getById(modelId).subscribe({
      next: m => {
        // If the working copy is checked out by THIS user, they're editing —
        // a stale ?commit= (e.g. left in the URL across a refresh) must not trap
        // them in a read-only historical view. Drop it and load the live doc.
        if (m.lockedByUserID != null && m.lockedByUserID === this.auth.currentUser()?.id) {
          this.loadedKey = `${modelId}:`;  // skip the reload the upcoming nav would trigger
          this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { revisionID: modelId, branch: m.branchName || 'main' },
            replaceUrl: true,
          });
          this.bootstrap(m);
          return;
        }
        this.model.set(m);
        this.cadApi.getCommitDoc(modelId, hash).subscribe({
          next: docResp => {
            this.viewingCommit.set({ hash, message: docResp.message });
            this.featureTree.set(migrateFeatureTree(docResp.featureTree as FeatureTree));
            this.doc.set(migrateSketchDocument(docResp.sketchDoc as SketchDocument));
            this.equations.set(
              docResp.equations && typeof docResp.equations === 'object' && (docResp.equations as EquationDoc).entries
                ? (docResp.equations as EquationDoc)
                : { entries: {} },
            );
            this.activeSketchId.set(null);
            this.setMode('idle');
            this.loading.set(false);
            // Single-entry history so undo can't escape the read-only view.
            this.history.set({ snapshots: [{ featureTree: this.featureTree(), doc: this.doc(), equations: this.equations() }], index: 0 });
            this.loadCommitGeometry(modelId, hash);
          },
          error: err => { this.loading.set(false); this.errors.showError(err?.error?.error || 'Failed to load version'); },
        });
      },
      error: err => { this.loading.set(false); this.errors.showError(err?.error?.error || 'Failed to load CAD model'); },
    });
  }

  /** Render a historical commit's geometry (frozen or regenerated server-side)
   * read-only. Builds per-body geometry from the endpoint's `bodies` so the
   * Bodies panel populates and per-body show/hide works — and so the final
   * per-body state renders (not every feature's cumulative faces overlaid). */
  private loadCommitGeometry(modelId: number, hash: string) {
    this.regenLoading.set(true);
    this.regenError.set(null);
    this.cadApi.getCommitGeometry(modelId, hash).subscribe({
      next: geo => {
        this.regenLoading.set(false);
        const toFaces = (fs: CadCommitGeometry['faces']) => (fs || []).map((f, i) => ({
          faceId: f.persistentName || `f${i}`,
          positions: new Float32Array(f.positions),
          normals: new Float32Array(f.normals),
          indices: new Uint32Array(f.indices),
        }));
        const toTopology = (vs?: [number, number, number][], es?: { polyline: [number, number, number][] }[]): ModelTopology => ({
          vertices: (vs || []).map((p, i) => ({ id: `v${i}`, position: p })),
          edges: (es || []).map((e, i) => {
            const poly = e.polyline || [];
            const endpoints: [[number, number, number], [number, number, number]] =
              [poly[0] ?? [0, 0, 0], poly[poly.length - 1] ?? [0, 0, 0]];
            return { id: `e${i}`, isStraight: poly.length <= 2, endpoints, polyline: poly };
          }),
        });
        const bodiesData = geo.bodies && geo.bodies.length
          ? geo.bodies
          // Legacy backend (no per-body split) — treat the flat set as one body.
          : [{ id: 'body', name: null, faces: geo.faces, vertices: geo.vertices, edges: geo.edges }];
        const perBody = new Map<string, { faces: ReturnType<typeof toFaces>; topology: ModelTopology }>();
        for (const b of bodiesData) {
          perBody.set(b.id, { faces: toFaces(b.faces), topology: toTopology(b.vertices, b.edges) });
        }
        this.perBodyGeometry.set(perBody);
        this.bodies.set(bodiesData.map(b => ({ id: b.id, name: b.name ?? null })));
        this.hiddenBodies.set(new Set());
        this.latestRegenFeatures.set([]);
        this.rebuildGeometryFromBodies();
      },
      error: err => {
        this.regenLoading.set(false);
        if (err?.status === 503) this.kernelOnline.set(false);
        const msg = err?.error?.error || err?.message || 'Failed to load version geometry';
        this.regenError.set(friendlyError(msg));
        this.errors.showError(friendlyError(msg));
      },
    });
  }

  /**
   * Make the editor URL reflect the working copy's current branch. Called
   * whenever the loaded branch changes (initial load, branch switch, create,
   * release-to-main, merge). Uses replaceUrl so branch switches don't pile up
   * back-button history, and keeps loadedRevId in step so the resulting
   * queryParamMap emission doesn't re-trigger a load.
   */
  private syncUrlBranch(branch: string) {
    const current = this.route.snapshot.queryParamMap.get('branch') || '';
    if (current === branch) return;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { branch },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private loadActive() {
    const pid = this.partID();
    if (!pid) return;
    this.loading.set(true);
    this.cadApi.getActiveByPart(pid).subscribe({
      next: m => this.bootstrap(m),
      error: err => {
        this.loading.set(false);
        if (err?.status === 404) {
          this.router.navigate(['../'], { relativeTo: this.route });
        } else {
          this.errors.showError(err?.error?.error || 'Failed to load CAD model');
        }
      },
    });
  }

  private bootstrap(m: CadModel) {
    // An assembly opened through a part-editor URL (history page, stale tab):
    // hand it to the assembly editor instead of regenerating a feature tree.
    if (m.isAssembly && !this.assemblyMode()) {
      this.loading.set(false);
      this.router.navigate(['/parts', m.partID, 'assembly', 'editor'], { replaceUrl: true });
      return;
    }
    this.model.set(m);
    this.viewingCommit.set(null);  // a normal load is the live working copy, not a historical view
    // Keep the URL's ?branch= in sync with the working copy's actual branch, so
    // every branch (and branch switch) has a distinct, shareable, back-button-able
    // URL. revID is unchanged here, so the queryParamMap guard skips a reload.
    this.syncUrlBranch(m.branchName || 'main');
    // Apply the loopIndices → regionIndices rename to any saved ExtrudeFeature.
    this.featureTree.set(migrateFeatureTree(m.featureTree as FeatureTree));
    // REQ 565: legacy SketchDocument blobs are auto-upgraded to the entity model on load.
    this.doc.set(migrateSketchDocument(m.sketchDoc as SketchDocument));
    // REQ 635: equations are optional on legacy models (column added in
    // a migration; rows from before the bump have the default {entries:{}}).
    this.equations.set(
      m.equations && typeof m.equations === 'object' && (m.equations as EquationDoc).entries
        ? (m.equations as EquationDoc)
        : { entries: {} },
    );
    this.activeSketchId.set(null);
    this.setMode('idle');
    this.loading.set(false);
    // REQ 858: restore the persisted rollback-bar position before the first
    // regenerate so the initial build honors it (no roll-forward on reload).
    const persistedRollback = this.featureTree().rollbackIndex;
    this._rollbackSketchAnchorCa.set(null);
    this.rollbackBeforeIndex.set(
      typeof persistedRollback === 'number' && persistedRollback >= 0 ? persistedRollback : null);
    // REQ 745: restore persisted per-body visibility into the live hidden set.
    const bodyVis = this.featureTree().bodyVisibility ?? {};
    this.hiddenBodies.set(new Set(Object.keys(bodyVis).filter(id => bodyVis[id] === false)));
    this.transparentBodies.set(new Set(Object.keys(this.featureTree().bodyTransparency ?? {})));
    // Seed history with the loaded state so undo can return to "as
    // opened" without going past it. Reset to a fresh stack so models
    // loaded into the same component instance don't inherit each other's
    // history.
    this.history.set({
      snapshots: [{ featureTree: this.featureTree(), doc: this.doc(), equations: this.equations() }],
      index: 0,
    });
    // Phase 1.5 — subscribe to the streaming session for per-feature events.
    // The HTTP regenerate stays the authoritative trigger + fallback; the
    // stream just paints each feature as soon as the kernel finishes it.
    if (!this.streamSub) {
      this.streamSub = this.stream.events$.subscribe((ev) => this.onStreamEvent(ev));
    }
    this.stream.subscribeToModel(m.id);
    // Load the model's commit history, branches, and workflow state.
    this.loadCommits();
    this.loadBranches();
    this.loadWorkflow();
    // Kick the initial regeneration so the cached/freshly-built faces render.
    this.regenerate('load');
  }

  // Per-feature streaming handler. Replaces the feature's faces in the
  // geometry signal as the kernel completes each one. `regenerate-started`
  // wipes prior faces for *this* regen pass; `regenerate-complete` is
  // informational (HTTP response is the canonical end-of-regen confirmation).
  private onStreamEvent(ev: CadStreamEvent) {
    // Drop events from a different regen (e.g. another tab on the same model id):
    // the WS channel is shared per model, so only apply events from OUR regen.
    const evRegenId = (ev as { regenId?: string }).regenId;
    if (evRegenId && evRegenId !== this.currentRegenId) {
      return;
    }
    if (ev.type === 'regenerate-started') {
      this.regenStreamedCount.set(0);
      return;
    }
    if (ev.type === 'feature-result') {
      this.regenStreamedCount.update(n => n + 1);
      // Sync per-feature error state as it streams in so the tree's red
      // icon updates feature-by-feature rather than waiting for HTTP.
      if (ev.error) {
        const m = new Map(this.featureErrors());
        m.set(ev.featureId, friendlyError(ev.error));
        this.featureErrors.set(m);
      } else if (this.featureErrors().has(ev.featureId)) {
        // Previously errored, now succeeded — clear it.
        const m = new Map(this.featureErrors());
        m.delete(ev.featureId);
        this.featureErrors.set(m);
      }
      // Multi-body pipeline: each event reports the latest state of the
      // body this feature contributed to. Update that body's slot in
      // perBodyGeometry and rebuild the merged geometry.
      if (ev.error) {
        console.warn('[stream] feature', ev.featureId, ev.error);
        return;
      }
      const bodyId = (ev as any).bodyId as string | null;
      if (!bodyId || (ev.faces || []).length === 0) return;
      // Honour the rollback bar — drop events for features past the bar.
      const cutoff = this.rollbackBeforeIndex();
      if (cutoff !== null) {
        const evIdx = this.featureTree().features.findIndex(f => f.id === ev.featureId);
        if (evIdx >= 0 && evIdx >= cutoff) return;
      }
      // Skip redundant updates: when the backend re-emits a feature's
      // result on a cache-hit regen, the body's paramHash is identical
      // to what we last rendered. Avoiding the perBodyGeometry update
      // also avoids the downstream geometry rebuild + viewer mesh
      // recreation. Trade-off: we keep a per-feature-per-body hash
      // map in memory (~50 entries even for huge parts — cheap).
      const evHash = (ev as any).bodyParamHash as string | undefined;
      if (evHash) {
        const key = `${ev.featureId}|${bodyId}`;
        if (this._lastEmittedBodyHashes.get(key) === evHash) return;
        this._lastEmittedBodyHashes.set(key, evHash);
      }
      // REQ 892 — per-face OWNERSHIP: the backend carries which feature
      // CREATED each face across booleans (faceOwners). Tag faces with their
      // owner so feature-select highlights only that feature's faces, not the
      // whole body. Fall back to the reporting feature when absent.
      const owners = ((ev as any).faceOwners ?? null) as Record<string, string> | null;
      const newFaces = (ev.faces || []).map(face => ({
        faceId: face.faceId,
        positions: new Float32Array(face.positions),
        normals: new Float32Array(face.normals),
        indices: new Uint32Array(face.indices),
        featureId: owners?.[face.faceId] ?? ev.featureId,
        isFlat: face.isFlat,
        boundaryEdgeIds: face.boundaryEdgeIds,
      }));
      const incomingTopo = ev.topology || { vertices: [], edges: [] };
      const nextMap = new Map(this.perBodyGeometry());
      nextMap.set(bodyId, {
        faces: newFaces,
        topology: { vertices: incomingTopo.vertices ?? [], edges: incomingTopo.edges ?? [] },
      });
      this.perBodyGeometry.set(nextMap);
      // Make sure the body roster has this id even if the WS arrives
      // before the HTTP body list does. Name stays null until HTTP fills.
      if (!this.bodies().some(b => b.id === bodyId)) {
        this.bodies.set([...this.bodies(), { id: bodyId, name: null }]);
      }
      this.rebuildGeometryFromBodies();
    }
  }

  /** Rebuild the flat geometry signal from per-body state + visibility.
   * Called whenever perBodyGeometry or hiddenBodies changes (streaming
   * event, HTTP regen completion, user toggling body visibility). */
  private rebuildGeometryFromBodies(): void {
    const perBody = this.perBodyGeometry();
    const hidden = this.hiddenBodies();
    const faces: any[] = [];
    const vertices: ModelTopology['vertices'] = [];
    const edges: ModelTopology['edges'] = [];
    // Iterate bodies in roster order so face render order is stable.
    for (const body of this.bodies()) {
      if (hidden.has(body.id)) continue;
      const slot = perBody.get(body.id);
      if (!slot) continue;
      faces.push(...slot.faces);
      vertices.push(...slot.topology.vertices);
      edges.push(...slot.topology.edges);
    }
    const prev = this.geometry();
    this.geometry.set({
      datums: prev?.datums ?? [],
      faces,
      topology: { vertices, edges },
    });
  }

  /** SolidWorks-style rollback bar. Drops the bar before the given
   * feature index — everything from that index onward is suppressed
   * from the rendered model. `null` rolls forward to the end (no bar).
   *
   * Re-derives perBodyGeometry from the cached regen response,
   * filtering to features whose tree-index < bar position, and for each
   * body keeping only the LAST surviving feature's emission. */
  setRollbackBeforeIndex(idx: number | null): void {
    this._rollbackSketchAnchorCa.set(null); // feature/forward rollback — not a sketch anchor
    this.rollbackBeforeIndex.set(idx);
    this.persistRollbackIndex(idx);
    // Cache-derived rebuild paints the new state instantly (no kernel
    // round-trip). The regen kick that follows tells the backend the
    // new bar position so it skips features past it on this and future
    // passes — important for slow features whose kernel work we don't
    // want to repeat just because we briefly scrubbed the bar past them.
    this._rederivePerBodyFromCache();
    // Onshape-style rollback: a bar move is a pure view change over already-
    // computed features, so the instant cache repaint above is the whole job.
    // Only hit the kernel when the newly-visible range was never computed
    // (e.g. the last regen ran with the bar parked higher) — otherwise
    // scrubbing the bar costs zero server work.
    if (!this._cacheCoversRollback(idx)) this.regenerate('rollback');
  }

  /** True when the cached regen response already carries a result for every
   * visible solid feature below `cutoff` — so a rollback to `cutoff` can be
   * painted entirely from cache with no kernel regeneration (REQ 878). */
  private _cacheCoversRollback(cutoff: number | null): boolean {
    const have = new Set(this.latestRegenFeatures()
      .filter(f => !f.error && !this._staleFeatureIds.has(f.featureId)).map(f => f.featureId));
    return cacheCoversRollback(this.featureTree().features, have, cutoff);
  }

  /** Roll the bar back to BEFORE a sketch (sketches are first-class tree items,
   * just like features). The feature regen cutoff = the number of features that
   * sort before the sketch by createdAt; the sketch's createdAt is remembered
   * so the bar renders right before it. */
  rollBackBeforeSketch(sketchId: string): void {
    const sk = this.doc().sketches[sketchId];
    if (!sk) return;
    const ca = sk.createdAt ?? 0;
    let cutoff = 0;
    for (const f of this.featureTree().features) {
      if ((f.createdAt ?? 0) < ca) cutoff++;
    }
    this._rollbackSketchAnchorCa.set(ca);
    this.rollbackBeforeIndex.set(cutoff);
    this.persistRollbackIndex(cutoff);
    this._rederivePerBodyFromCache();
    if (!this._cacheCoversRollback(cutoff)) this.regenerate('rollback');
  }

  /** REQ 858: persist the user-driven rollback position on the featureTree
   * blob (saved without an extra regen — setRollbackBeforeIndex already
   * kicks one). The auto-rollback-during-edit path sets the signal directly
   * and deliberately never persists. Transient while locked. */
  private persistRollbackIndex(idx: number | null): void {
    if (this.readonly()) return;
    const tree = this.featureTree();
    if ((tree.rollbackIndex ?? null) === idx) return;
    this.featureTree.set(setRollbackIndex(tree, idx));
    this.save({ skipRegen: true });
  }

  /** Drag-reorder a sketch in the tree — sketches are positioned by createdAt,
   * so we just re-stamp it to the dropped slot (no feature array involved). */
  onReorderSketch(ev: { sketchId: string; createdAt: number }): void {
    if (this.readonly()) return;
    const doc = this.doc();
    const sk = doc.sketches[ev.sketchId];
    if (!sk) return;
    this.doc.set({ ...doc, sketches: { ...doc.sketches, [ev.sketchId]: { ...sk, createdAt: ev.createdAt } } });
    this.save();
  }

  /** Convenience helper — opens the menu's "Roll back to here" action. */
  rollBackBeforeFeature(featureId: string): void {
    const idx = this.featureTree().features.findIndex(f => f.id === featureId);
    if (idx < 0) return;
    this.setRollbackBeforeIndex(idx);
  }

  /** Convenience helper — opens the menu's "Roll forward to end". */
  rollForwardToEnd(): void {
    this.setRollbackBeforeIndex(null);
  }

  /** Drag-reorder a feature in the tree (feature 2). `fromIndex`/`toIndex` are
   * array indices; `toIndex` is the slot to land BEFORE (features.length =
   * end). Reorders the array (drives regen) and re-stamps the moved feature's
   * createdAt to fit its new neighbors, keeping createdAt order == array order
   * (the display + rollback invariant). Origin stays pinned at index 0. The
   * rollback bar follows whichever feature it was sitting before. */
  onReorderFeature(ev: { fromIndex: number; toIndex: number; createdAt: number }): void {
    if (this.readonly()) return;
    const tree = this.featureTree();
    const feats = [...tree.features];
    const from = ev.fromIndex;
    let to = ev.toIndex;
    if (from <= 0 || from >= feats.length) return;          // can't move origin
    if (to < 1) to = 1;                                      // never before origin

    // Remember the feature the rollback bar sits before, to re-anchor it.
    const cutoff = this.rollbackBeforeIndex();
    const boundaryId = cutoff !== null && cutoff < feats.length ? feats[cutoff].id : null;

    const [moved] = feats.splice(from, 1);
    const target = to > from ? to - 1 : to;                  // index shifts after removal
    // Stamp the EXACT drop createdAt (the display position) so the feature can
    // land between sketches, not just between features. The array splice keeps
    // feature-array order == feature display order; the createdAt keeps the
    // feature's slot among the interleaved sketches.
    feats.splice(target, 0, { ...moved, createdAt: ev.createdAt } as import('../../../cad/lib/types').Feature);

    this.featureTree.set({ ...tree, features: feats });
    this._rollbackSketchAnchorCa.set(null);                  // bar re-anchors to a feature
    // Re-anchor the rollback bar before the same feature it was gating.
    if (boundaryId) {
      const newIdx = feats.findIndex(f => f.id === boundaryId);
      this.rollbackBeforeIndex.set(newIdx >= 0 ? newIdx : null);
    }
    this.save();
  }

  private _rederivePerBodyFromCache(): void {
    const features = this.latestRegenFeatures();
    if (features.length === 0) return;
    const treeFeatures = this.featureTree().features;
    const featureIndexById = new Map<string, number>();
    treeFeatures.forEach((f, i) => featureIndexById.set(f.id, i));
    const cutoff = this.rollbackBeforeIndex();
    const perBody = new Map<string, { faces: any[]; topology: ModelTopology }>();
    for (const f of features) {
      if (f.error) continue;
      const treeIdx = featureIndexById.get(f.featureId);
      if (treeIdx === undefined) continue;
      if (cutoff !== null && treeIdx >= cutoff) continue;
      if (!f.bodyId || (f.faces || []).length === 0) continue;
      perBody.set(f.bodyId, {
        faces: f.faces,
        topology: f.topology ?? { vertices: [], edges: [] },
      });
    }
    this.perBodyGeometry.set(perBody);
    // Bodies that have no surviving feature drop out of the roster
    // (their root feature was rolled back); rolled-forward ones return.
    // Current entries win so renames since the regen are kept.
    const current = new Map(this.bodies().map(b => [b.id, b]));
    this._regenBodyRoster = [
      ...this._regenBodyRoster.map(b => current.get(b.id) ?? b),
      ...this.bodies().filter(b => !this._regenBodyRoster.some(r => r.id === b.id)),
    ];
    this.bodies.set(this._regenBodyRoster.filter(b => perBody.has(b.id)));
    this.rebuildGeometryFromBodies();
  }

  /** Toggle the visibility of a body in the Bodies panel. REQ 745:
   * persisted with the working copy when checked out; transient view
   * toggle when the part is locked. */
  /** REQ 1044 — show or hide several bodies at once. */
  setBodiesVisibility(bodyIds: string[], visible: boolean): void {
    const next = new Set(this.hiddenBodies());
    for (const id of bodyIds) { if (visible) next.delete(id); else next.add(id); }
    this.hiddenBodies.set(next);
    this.rebuildGeometryFromBodies();
    this.persistBodyVisibility();
  }

  toggleBodyVisibility(bodyId: string): void {
    const next = new Set(this.hiddenBodies());
    if (next.has(bodyId)) next.delete(bodyId); else next.add(bodyId);
    this.hiddenBodies.set(next);
    this.rebuildGeometryFromBodies();
    this.persistBodyVisibility();
  }

  /** Hide every body except this one. Re-isolating shows all. Persisted
   * like the single toggle (REQ 745). */
  onIsolateBodies(bodyIds: string[]): void {
    const allIds = this.bodies().map(b => b.id);
    const current = this.hiddenBodies();
    const keep = new Set(bodyIds);
    const isolated = new Set(allIds.filter(id => !keep.has(id)));
    // If we're already isolated to this body, restore all visible.
    const restoringAll = current.size === isolated.size &&
      [...current].every(id => isolated.has(id));
    this.hiddenBodies.set(restoringAll ? new Set() : isolated);
    this.rebuildGeometryFromBodies();
    this.persistBodyVisibility();
  }

  /** REQ 745: mirror the live hidden-body set into featureTree.bodyVisibility
   * and save without regen (render-only preference). No-op while locked —
   * the toggle stays a transient view preference. */
  private persistBodyVisibility(): void {
    if (this.readonly()) return;
    let tree = this.featureTree();
    const hidden = this.hiddenBodies();
    const prev = tree.bodyVisibility ?? {};
    const prevHidden = Object.keys(prev).filter(id => prev[id] === false);
    if (prevHidden.length === hidden.size && prevHidden.every(id => hidden.has(id))) return;
    for (const id of prevHidden) tree = setBodyVisibility(tree, id, true);
    for (const id of hidden) tree = setBodyVisibility(tree, id, false);
    this.featureTree.set(tree);
    this.save({ skipRegen: true });
  }

  /** REQ 857: rename a body via the bodies-section context menu. Empty
   * clears back to the default "Body N" label. */
  onRenameBody(bodyId: string): void {
    if (this.readonly()) return;
    const current = this.featureTree().bodyNames?.[bodyId] ?? '';
    const next = window.prompt('Rename body:', current);
    if (next === null) return;  // cancelled
    this.featureTree.set(setBodyName(this.featureTree(), bodyId, next));
    this.save({ skipRegen: true });
  }

  /** Delete every feature that contributed to this body. Body id == the
   * root additive feature's id; we drop that one PLUS every subsequent
   * feature whose target body resolves to the same id (i.e. merge=true
   * additive + any cut feature, until a merge=false feature splits the
   * chain). For now we use the simpler rule: drop the root feature AND
   * all features after it in the tree — that mirrors how the backend
   * builds bodies in regen order. Drastic; survives undo. */
  onDeleteBody(bodyId: string): void {
    if (this.readonly()) return;
    const ok = window.confirm(
      'Delete this body? This removes the root feature and every feature ' +
      'after it that contributed to it. Cannot be undone without redo.',
    );
    if (!ok) return;
    const tree = this.featureTree();
    const rootIdx = tree.features.findIndex(f => f.id === bodyId);
    if (rootIdx < 0) return;
    // Drop the root + everything after it. Conservative but matches the
    // backend's "subsequent merge=true features extend the latest body"
    // semantic — there's no clean way to tell which features after the
    // root targeted THIS body vs. a later one without re-running the
    // regen, so the safe move is "everything from root onward".
    const next = {
      ...tree,
      features: tree.features.slice(0, rootIdx),
    };
    this.featureTree.set(next);
    this.save();
  }

  private debouncedSave: number | null = null;
  /** Persist current state with a 500ms debounce. On success, optionally
   * trigger a kernel regen (default true). Two reasons to opt out:
   *   1. Caller already ran an immediate regen and doesn't want a
   *      second, slightly-later one (undo/redo, sidebar commits that
   *      pair with the auto-rollback effect).
   *   2. The change is frontend-only (datum-plane reference geometry,
   *      sketch/datum visibility flags) — kernel produces identical
   *      output, so the call is purely a cache-hash walk.
   * Multiple in-flight save calls coalesce into the last one's
   * regen behaviour via the debounce clear+reset.
   */
  /** REQ 1039 — move references saved with positional face ids
   * onto the stable ids the regen reported, and save once. Geometry is
   * unchanged (the backend resolves both), so no regen. */
  private migrateLegacyRefs(m: IdMigration | undefined, resolvedHosts: Record<string, string>) {
    if (!m || !hasMigrations(m) || this.readonly()) return;
    const doc = migrateSketchDoc(this.doc(), m, resolvedHosts);
    const tree = migrateReferences(this.featureTree(), m);
    if (doc === this.doc() && tree === this.featureTree()) return;
    this.doc.set(doc);
    this.featureTree.set(tree);
    this.save({ skipRegen: true });
  }

  /** REQ 1052 — face-hosted sketches whose host face moved take the plane the
   * regen reports (their hole placements follow); saved without a regen. */
  private followHostPlanes(planes: Record<string, Plane3> | undefined) {
    if (!planes || this.readonly()) return;
    const { doc, tree } = adoptHostPlanes(this.doc(), this.featureTree(), planes, this.activeSketchId());
    if (doc === this.doc()) return;
    this.doc.set(doc);
    this.featureTree.set(tree);
    this.save({ skipRegen: true });
  }

  private save(opts?: { skipRegen?: boolean }) {
    const m = this.model();
    if (!m || this.readonly()) return;
    // A geometry edit made outside a sketch owes a regen even if a later
    // save (e.g. entering a new sketch within the debounce) coalesces it.
    if (!opts?.skipRegen && this.activeSketchId() === null) this.regenOwed = true;
    this.pendingSaveOpts = opts ?? null;
    if (this.debouncedSave) clearTimeout(this.debouncedSave);
    this.debouncedSave = window.setTimeout(() => this._commitSave(), 500);
  }

  private pendingSaveOpts: { skipRegen?: boolean } | null = null;
  /** A non-sketch edit is waiting to be regenerated once its save lands. */
  private regenOwed = false;
  /** True while a save PATCH is on the wire (REQ 905 unsaved-work tracking). */
  private saveInFlight = false;
  /** A debounced save fired while another was in flight; sent once it settles. */
  private saveQueued = false;
  /** REQ 1096 — bumped when the checkout is given up; a save started under an
   * older value is stale and its response is ignored. */
  private saveEpoch = 0;

  /** REQ 1096 — drop every scheduled, queued or in-flight save: the edits
   * they carry were discarded with the checkout. */
  private _abandonSaves() {
    this.saveEpoch++;
    if (this.debouncedSave) clearTimeout(this.debouncedSave);
    this.debouncedSave = null;
    this.pendingSaveOpts = null;
    this.saveInFlight = false;
    this.saveQueued = false;
    this.regenOwed = false;
  }

  /** REQ 991 — a save got no response, so whether it landed is unknown. Re-read
   * the model: server holds exactly what we sent → it landed, adopt its token;
   * server still at our token → it never landed, resend; anything else is a
   * real conflict. Unreachable → retry, keeping the save in flight (queued
   * saves wait, tab close warns). */
  private _recoverLostSave(id: number, sent: SavedContent, sentToken: string | null, skipRegen: boolean) {
    const asm = this.assemblyMode();
    const fetch$: Observable<CadModel> = asm ? this.assemblyApi.getById(id) : this.cadApi.getById(id);
    fetch$.subscribe({
      next: fresh => {
        if (this.model()?.id !== id) return;
        const tok = (t: string | null | undefined) => (t ? new Date(t).getTime() : null);
        if (sameSavedContent(fresh, sent)) {
          const patch = { lastContentSavedAt: fresh.lastContentSavedAt, lockExpiresAt: fresh.lockExpiresAt, dirty: fresh.dirty };
          this.model.update(cur => (cur ? { ...cur, ...patch } : cur));
          if (asm) this.asm.assembly.update(a => (a ? { ...a, ...patch } : a));
          this._saveSettled();
          if (!skipRegen && this.activeSketchId() === null) {
            if (asm) this.asm.regenerate(); else this.regenerate('save');
          }
        } else if (tok(fresh.lastContentSavedAt) === tok(sentToken)) {
          this.saveInFlight = false;
          this.saveQueued = false;
          this.pendingSaveOpts = skipRegen ? { skipRegen } : null;
          this._commitSave();
        } else {
          this.saveInFlight = false;
          this.saveQueued = false;
          this.checkoutLost.set(
            `This ${asm ? 'assembly' : 'model'} was changed in another window or tab — your last edit was not saved. Reload to continue from the latest state.`,
          );
        }
      },
      error: err => {
        if (err?.status === 0) {
          window.setTimeout(() => this._recoverLostSave(id, sent, sentToken, skipRegen), 3000);
          return;
        }
        this.saveInFlight = false;
        this.saveQueued = false;
        this.errors.showError(err?.error?.error || 'Save failed');
      },
    });
  }

  /** Mark the in-flight save done (model already holds its fresh token) and
   * send a save that queued behind it. */
  private _saveSettled() {
    this.saveInFlight = false;
    if (this.saveQueued) {
      this.saveQueued = false;
      this._commitSave();
    }
  }

  /** Whether closing the tab now would lose work: a save is scheduled in the
   * debounce window or currently on the wire. */
  hasUnsavedWork(): boolean {
    if (this.harnessMode()) return this.hx.hasUnsavedChanges() && !this.hx.isLocked();
    return this.debouncedSave !== null || this.saveInFlight || this.saveQueued;
  }

  /** REQ 905 — run any scheduled debounced save NOW and resolve once no save
   * is on the wire. Called before check-in (so the commit can't miss the last
   * edit) and on editor teardown. */
  flushPendingSave(): Promise<void> {
    if (this.harnessMode()) return this.hx.flushSave();
    if (this.debouncedSave) {
      clearTimeout(this.debouncedSave);
      this.debouncedSave = null;
      this._commitSave();
    }
    if (!this.saveInFlight) return Promise.resolve();
    return new Promise(resolve => {
      const poll = window.setInterval(() => {
        if (!this.saveInFlight) { clearInterval(poll); resolve(); }
      }, 50);
    });
  }

  /** REQ 905 — warn before the tab closes while an edit hasn't reached the
   * server yet (the 500ms debounce window or an in-flight PATCH). */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(ev: BeforeUnloadEvent) {
    if (this.hasUnsavedWork()) {
      ev.preventDefault();
      ev.returnValue = true;
    }
  }

  private _commitSave() {
    const m = this.model();
    if (!m) return;
    this.debouncedSave = null;
    // REQ 1096 — nothing to save into once the checkout is gone.
    if (this.readonly()) return;
    // One save on the wire at a time: a second PUT would carry the token from
    // BEFORE the first's response and trip DOC_CONFLICT against ourselves.
    // It runs when the in-flight one settles, reading the then-current doc.
    if (this.saveInFlight) { this.saveQueued = true; return; }
    const opts = this.pendingSaveOpts ?? undefined;
    const skipRegen = opts?.skipRegen === true;
    const regenOwed = this.regenOwed;
    this.regenOwed = false;
    const sent = { featureTree: this.featureTree(), sketchDoc: this.doc(), equations: this.equations() };
    // REQ 942 — instance/mate/pattern edits also stamp lastContentSavedAt;
    // their responses refresh asm.assembly (not model), so read it there.
    const sentToken = ((this.assemblyMode() ? this.asm.assembly()?.lastContentSavedAt : undefined) ?? m.lastContentSavedAt) ?? null;
    this.saveInFlight = true;
    const epoch = this.saveEpoch;
    // REQ 911 — assembly SKELETON saves go to the assembly endpoint (the
    // part update endpoint rejects assemblies). Same lock/conflict error
    // handling as the part path below.
    if (this.assemblyMode()) {
      this.assemblyApi.updateSkeleton(m.id, { ...sent, clientSavedAt: sentToken }).subscribe({
        next: updated => {
          if (epoch !== this.saveEpoch) return;
          // Keep the sync key current so the mirror effect doesn't re-adopt
          // (branch/baseCommit unchanged by a content save).
          this.asm.assembly.set(updated);
          this.model.set(updated as unknown as CadModel);
          this._saveSettled();
          // Skeleton sketches need no kernel work; refresh the composed view
          // only after leaving the sketch (Phase 2 dependents resolve then).
          if (regenOwed || (!skipRegen && this.activeSketchId() === null)) this.asm.regenerate();
        },
        error: err => {
          if (epoch !== this.saveEpoch) return;
          if (regenOwed) this.regenOwed = true;
          // REQ 991 — no response: the server may have applied it. Resolve
          // that before anything else; the save stays "in flight" meanwhile.
          if (err?.status === 0) { this._recoverLostSave(m.id, sent, sentToken, skipRegen); return; }
          this.saveInFlight = false;
          const queued = this.saveQueued;
          this.saveQueued = false;
          if (err?.status === 423) {
            this.vcsApi.renewLock(m.id).subscribe({
              next: () => this.save(opts),
              error: e2 => {
                if (e2?.status === 423) this.trySilentReacquire(m.id);
                else this.handleCheckoutLost(m.id);
              },
            });
            return;
          }
          if (err?.status === 409 && err?.error?.code === 'DOC_CONFLICT') {
            this.checkoutLost.set(
              'This assembly was changed in another window or tab — your last edit was not saved. Reload to continue from the latest state.',
            );
            return;
          }
          if (queued) this.save(opts);
          this.errors.showError(err?.error?.error || 'Save failed');
        },
      });
      return;
    }
    // REQ 905 — doc-version token: the server rejects this save with 409
    // DOC_CONFLICT if another session (e.g. a second tab of the same user,
    // which passes the lock check) saved content since we last synced.
    this.cadApi.update(m.id, { ...sent, clientSavedAt: sentToken }).subscribe({
        next: updated => {
          if (epoch !== this.saveEpoch) return;
          this.model.set(updated);
          this._saveSettled();
          // Regen is skipped while the user is inside a sketch — the
          // model's body geometry can't change from sketch edits alone
          // (only sketch state changes; the body that consumes it
          // hasn't been re-evaluated yet). onExitSketch() calls save()
          // again with activeSketchId === null, which is when the
          // accumulated sketch changes propagate to the kernel.
          if (regenOwed || (!skipRegen && this.activeSketchId() === null)) this.regenerate('save');
        },
        error: err => {
          if (epoch !== this.saveEpoch) return;
          if (regenOwed) this.regenOwed = true;
          // REQ 991 — no response: the server may have applied it. Resolve
          // that before anything else; the save stays "in flight" meanwhile.
          if (err?.status === 0) { this._recoverLostSave(m.id, sent, sentToken, skipRegen); return; }
          this.saveInFlight = false;
          const queued = this.saveQueued;
          this.saveQueued = false;
          // 423 = lock expired since our last save (REQ 875). The edit was NOT
          // applied. Before surfacing anything: if we are still the attributed
          // holder (nobody took the lock — just a heartbeat that slept through
          // the TTL), renew REVIVES the lock and the save retries invisibly.
          // Only a genuinely moved/cleared lock reaches the lost banner.
          if (err?.status === 423) {
            this.vcsApi.renewLock(m.id).subscribe({
              next: () => this.save(opts),
              error: e2 => {
                if (e2?.status === 423) this.trySilentReacquire(m.id);
                else this.handleCheckoutLost(m.id);
              },
            });
            return;
          }
          // REQ 905 — another session of this user saved since we synced.
          // Silent overwrite would clobber that session's work; halt edits
          // behind the persistent read-only banner instead.
          if (err?.status === 409 && err?.error?.code === 'DOC_CONFLICT') {
            this.checkoutLost.set(
              'This model was changed in another window or tab — your last edit was not saved. Reload to continue from the latest state.',
            );
            return;
          }
          if (queued) this.save(opts);
          this.errors.showError(err?.error?.error || 'Save failed');
        },
      });
  }

  // REQ 875 — this session's checkout is gone. Refetch the model to learn the
  // current holder, look for a stash branch carrying our rescued work, and
  // surface both in the persistent read-only banner.
  /** REQ 875 — silent lock keep-alive. Renew (or revive, if the tab slept past
   * the TTL) this user's checkout with zero user-visible effect. A 423 means
   * attribution moved or was cleared — try one silent recovery before showing
   * the lost banner: a free lock on a CLEAN copy is just the expiry sweep
   * having collected it, and re-checkout is invisible (fast-forwards to head). */
  private renewLockSilently() {
    const m = this.model();
    if (!m || document.visibilityState !== 'visible') return;
    if (!this.isLockedByMe() || this.viewingCommit() || this.checkoutLost()) return;
    this.vcsApi.renewLock(m.id).subscribe({
      next: r => {
        const cur = this.model();
        if (cur && cur.id === m.id) this.model.set({ ...cur, lockExpiresAt: r.lockExpiresAt });
      },
      error: err => { if (err?.status === 423) this.trySilentReacquire(m.id); },
    });
  }

  /** After a failed renew: recover invisibly when possible (REQ 875).
   * Silence is only safe while the local doc stays authoritative, so this
   * NEVER adopts a server doc: it patches lock metadata, and only when the
   * branch head hasn't moved. Anything else falls back to the lost banner. */
  private trySilentReacquire(modelId: number) {
    const local = this.model();
    this.vcsApi.getById(modelId).subscribe({
      next: fresh => {
        const meId = this.auth.currentUser()?.id;
        const patchLock = (row: CadModel) => {
          const cur = this.model();
          if (cur && cur.id === modelId) {
            this.model.set({ ...cur, lockedByUserID: row.lockedByUserID, lockedAt: row.lockedAt, lockExpiresAt: row.lockExpiresAt });
          }
        };
        if (fresh.lockedByUserID != null && fresh.lockedByUserID === meId) {
          // Renew raced a concurrent expiry-slide (e.g. an in-flight save) —
          // we still hold the lock; adopt only the lock fields.
          patchLock(fresh);
        } else if (fresh.lockedByUserID == null && !fresh.dirty
                   && fresh.baseCommitHash === local?.baseCommitHash) {
          // Sweep collected a clean expired copy and the branch head hasn't
          // moved: the lock is free and nothing was lost. Re-acquire without
          // ceremony; local edits (if any) remain the authoritative doc.
          this.vcsApi.checkout(modelId).subscribe({
            next: taken => patchLock(taken),
            error: () => this.handleCheckoutLost(modelId),
          });
        } else {
          // Taken over, force-unlocked with dirty state, or the branch moved
          // underneath us — recovery must be conscious, not silent.
          this.handleCheckoutLost(modelId);
        }
      },
      error: () => this.handleCheckoutLost(modelId),
    });
  }

  private handleCheckoutLost(modelId: number) {
    if (this.checkoutLost()) return;
    this.checkoutLost.set('Your checkout expired — check out again to continue');
    this.vcsApi.getById(modelId).subscribe({
      next: fresh => {
        this.applyModelUpdate(fresh);
        const meId = this.auth.currentUser()?.id;
        if (fresh.lockedByUserID != null && fresh.lockedByUserID !== meId) {
          this.vcsApi.listBranches(modelId).subscribe({
            next: branches => {
              const stash = branches.filter(b => b.name.startsWith(`stash/${fresh.branchName || 'main'}/`)).pop();
              this.checkoutLost.set(
                'Your checkout expired and was taken over by another user'
                + (stash ? ` — your uncommitted work was saved to branch ${stash.name}` : ''));
            },
            error: () => this.checkoutLost.set('Your checkout expired and was taken over by another user'),
          });
        }
      },
      error: () => { /* keep the generic expired message */ },
    });
  }

  // Phase 1 — call the server-side regenerate endpoint and merge the
  // returned per-feature face meshes into the geometry signal. Older
  // in-flight regens are dropped by `regenGeneration` so a stale response
  // can't overwrite a newer one.
  private regenerate(reason = '?') {
    if (this.harnessMode()) return;  // a harness has no kernel geometry
    // Assemblies compose through the assembly endpoints; `model()` only
    // mirrors the assembly row (undo/redo and kernel-recovery land here too).
    if (this.assemblyMode()) { this.asm.regenerate(); return; }
    const m = this.model();
    if (!m) return;
    const genId = ++this.regenGeneration;
    const regenId = `${this.clientRegenPrefix}:${genId}`;
    this.currentRegenId = regenId;
    // REQ 879 — capture the cutoff ONCE at dispatch. The response only
    // contains features up to THIS value (the backend skips the rest), so
    // the apply handler must merge, not replace, when it is non-null.
    const dispatchCutoff = this.rollbackBeforeIndex();
    this.regenLoading.set(true);
    this.regenError.set(null);
    // Seed the progress counters from the current featureTree so the HUD
    // shows accurate "feature X of N" right away. Origin, hidden, AND
    // suppressed features are excluded — all three are skipped by the
    // regen service and would otherwise over-count the denominator.
    const expectedFeatures = this.featureTree().features.filter(
      // `in` guard: datum features carry no suppressed flag (not suppressible).
      f => f.type !== 'origin' && f.visible !== false
        && !('suppressed' in f && f.suppressed === true),
    ).length;
    this.regenExpectedCount.set(expectedFeatures);
    this.regenStreamedCount.set(0);
    this.featureErrors.set(new Map());
    // Pass the rollback bar so the backend skips features past it — no
    // kernel work, no cache lookups. Default null = process all features.
    this.cadApi.regenerate(m.id, dispatchCutoff, regenId).subscribe({
      next: (resp) => {
        const cachedN = (resp.features || []).filter((f: any) => f.cached).length;
        const kernelN = (resp.features || []).filter((f: any) => !f.cached && !f.error).length;
        if (genId !== this.regenGeneration) return;
        this.regenLoading.set(false);
        // Multi-body pipeline: each feature reports its target body's
        // latest state. Cache the full response so the rollback bar
        // (transient, client-side) can re-derive per-body geometry by
        // dropping features above its cutoff without a kernel round-trip.
        const cachedFeatures = resp.features
          .filter(f => !f.error)
          .map(f => ({
            featureId: f.featureId,
            bodyId: (f as any).bodyId as string | null,
            faces: (f.faces || []).map(face => ({
              faceId: face.faceId,
              positions: new Float32Array(face.positions),
              normals: new Float32Array(face.normals),
              indices: new Uint32Array(face.indices),
              // REQ 892 — owner (creating feature), not the reporting feature.
              featureId: ((f as any).faceOwners as Record<string, string> | undefined)?.[face.faceId] ?? f.featureId,
              isFlat: face.isFlat,
              boundaryEdgeIds: face.boundaryEdgeIds,
            })),
            topology: {
              vertices: f.topology?.vertices ?? [],
              edges: f.topology?.edges ?? [],
            },
            error: f.error,
            cached: f.cached,
          }));
        // REQ 879 — a regen dispatched with a parked rollback bar returns a
        // PARTIAL feature set (the backend skipped features past the bar).
        // MERGE it into the cache instead of replacing, keeping the prior
        // entries for the skipped features — otherwise restoring the bar has
        // nothing to repaint from and everything after the edited feature
        // stays missing until a full regen completes.
        const treeFeatures = this.featureTree().features;
        const indexById = new Map<string, number>();
        treeFeatures.forEach((f, i) => indexById.set(f.id, i));
        let mergedFeatures = cachedFeatures;
        if (dispatchCutoff !== null) {
          const respIds = new Set(cachedFeatures.map(f => f.featureId));
          const keptPrior = this.latestRegenFeatures().filter(f => {
            if (respIds.has(f.featureId)) return false;
            const ti = indexById.get(f.featureId);
            return ti !== undefined && ti >= dispatchCutoff;
          });
          mergedFeatures = [...cachedFeatures, ...keptPrior] as typeof cachedFeatures;
          // A change (or any fresh kernel work) upstream of the bar leaves the
          // kept features built on old geometry: mark them for rebuild.
          const stale = new Set([...this._staleFeatureIds].filter(id => !respIds.has(id)));
          if (reason !== 'rollback' || kernelN > 0) for (const f of keptPrior) stale.add(f.featureId);
          this._staleFeatureIds = stale;
        } else {
          this._staleFeatureIds = new Set();
        }
        this.latestRegenFeatures.set(mergedFeatures);
        // The bar moved past stale features while this regen ran (e.g. an
        // edit closed and restored it): rebuild them now.
        const liveCutoff = this.rollbackBeforeIndex();
        if (liveCutoff !== dispatchCutoff && !this._cacheCoversRollback(liveCutoff)) {
          queueMicrotask(() => this.regenerate('stale'));
        }
        // For each body, take the LAST surviving feature's emission as
        // the body's current state. Honour the LIVE rollback bar — the
        // cache above is complete, so a bar parked mid-flight filters the
        // display correctly and restoring it repaints via the rederive.
        const cutoff = this.rollbackBeforeIndex();
        const perBody = new Map<string, { faces: any[]; topology: ModelTopology }>();
        for (const cf of mergedFeatures) {
          if (!cf.bodyId) continue;
          const ti = indexById.get(cf.featureId);
          if (ti === undefined) continue;
          if (cutoff !== null && ti >= cutoff) continue;
          perBody.set(cf.bodyId, { faces: cf.faces, topology: cf.topology });
        }
        this.perBodyGeometry.set(perBody);
        const rosterFromResp = resp.bodies ?? Array.from(perBody.keys()).map(id => ({ id, name: null }));
        const rosterIds = new Set(rosterFromResp.map(b => b.id));
        const keptPriorBodies = this.bodies().filter(b => !rosterIds.has(b.id) && perBody.has(b.id));
        this._regenBodyRoster = [...rosterFromResp, ...this._regenBodyRoster.filter(b => !rosterIds.has(b.id))];
        this.bodies.set([...rosterFromResp.filter(b => perBody.has(b.id)), ...keptPriorBodies]);
        if (resp.kernelBuild) this.kernelBuild.set(resp.kernelBuild);
        // Sketches whose host face genuinely no longer exists (deleted, not
        // just re-tagged) — the backend flags these via the parallel-face
        // coincidence test. Surface as a per-row indicator in the tree.
        this.danglingSketchIds.set(new Set((resp as any).danglingSketchIds || []));
        this.sketchHostFaces.set((resp as any).sketchHostFaces || {});
        this.migrateLegacyRefs((resp as any).idMigration, (resp as any).sketchHostFaces || {});
        this.followHostPlanes((resp as any).sketchPlanes);
        this.rebuildGeometryFromBodies();
        // Per-feature errors are nested in the merged response. Surface them
        // as warning toasts so the user sees what failed and why — silent
        // console.warns don't reach the user. De-dupe identical messages so
        // one bad sketch doesn't spam the toaster.
        const seen = new Set<string>();
        for (const err of resp.errors || []) {
          const friendly = friendlyError(err);
          if (seen.has(friendly)) continue;
          seen.add(friendly);
          this.errors.showWarning(friendly);
        }
        // Build the per-feature error map from the response so the tree can
        // show a red icon on each broken feature. WS may have already
        // populated this incrementally — overwrite with the HTTP truth for
        // consistency.
        const errMap = new Map<string, string>();
        for (const f of resp.features) {
          if (f.error) errMap.set(f.featureId, friendlyError(f.error));
        }
        this.featureErrors.set(errMap);
      },
      error: (err) => {
        if (genId !== this.regenGeneration) return;
        this.regenLoading.set(false);
        // 503 = kernel unreachable. Flip offline immediately (the poller
        // confirms recovery) so the badge + render-suppression react at once.
        if (err?.status === 503) this.kernelOnline.set(false);
        const msg = err?.error?.error || err?.message || 'Regenerate failed';
        const friendly = friendlyError(msg);
        this.regenError.set(friendly);
        this.errors.showError(friendly);
      },
    });
  }

  // ── dimension inline-edit handlers ────────────────────────────────────
  /** Smart Dim just placed a dimension — open the inline editor on it. */
  onDimensionCreated(constraintId: string) {
    this.editingDimensionId.set(constraintId);
  }

  /** Single-click on a dimension label — select it (don't open editor).
   * Selected state is visible (orange + bold) and enables Delete-key
   * removal. To edit the value, the user double-clicks. */
  onDimensionLabelClicked(constraintId: string) {
    this.selectedConstraintId.set(constraintId);
    this.editingDimensionId.set(null);
    // Selecting a dimension drops other selections so Delete-key intent
    // is unambiguous (only the dim is up for deletion).
    this.selectedFeatures.set(new Set());
    this.selectedSketches.set(new Set());
    this.selectedDatums.set(new Set());
  }

  /** Arrow handle clicked on a selected dimension → flip its arrowheads
   * inside/outside (cosmetic; mirrors the placement-drag persist path). */
  onDimensionArrowsToggled(constraintId: string) {
    if (this.readonly()) return;
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const next: SketchState = {
      ...sketch.state,
      constraints: sketch.state.constraints.map(c =>
        c.id === constraintId ? { ...c, arrowsOutside: !c.arrowsOutside } : c),
    };
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this.save();
  }

  /** Double-click on a dimension label — open the inline value editor. */
  onDimensionDoubleClicked(constraintId: string) {
    this.selectedConstraintId.set(null);
    this.editingDimensionId.set(constraintId);
  }

  /** Inline editor committed a string the user typed (raw text). Parses
   * the value + optional unit suffix, normalizes to mm for storage, then
   * runs the minimum-change solver and saves.
   *
   * Length constraints: bare number → defaultUnit; "10in" / "10\"" /
   * "0.5 in" → inches; "200um" / "200 µm" → micrometers; "10mm" → mm. If
   * the user typed a unit other than defaultUnit, the dim remembers it as
   * its per-dim override so future renders show the suffix.
   *
   * Angle: always degrees → radians for storage. Unit doesn't apply. */
  async onDimensionCommitted(ev: { id: string; raw: string }) {
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const c = sketch.state.constraints.find(c => c.id === ev.id);
    if (!c) return;

    const eqnKey = `sketch.${sid}.constraint.${ev.id}`;
    const raw = ev.raw.trim();
    let valueStored: number;
    let nextConstraintUnit: Unit | undefined = c.unit;

    if (raw.startsWith('=')) {
      // Expression mode — evaluate against the resolved equations
      // context. Successful evaluation persists the expression under
      // sketch.<sid>.constraint.<id> and stores the resolved numeric
      // value on the constraint so planegcs sees a plain number.
      const expr = raw.slice(1).trim();
      if (!expr) { this.editingDimensionId.set(null); return; }
      const r = evalExpression(expr, this.equationValues());
      if (r.error || r.value === undefined) {
        this.errors.showError(`Equation error: ${r.error || 'no value'}`);
        return;
      }
      // Angles in expressions are interpreted in DEGREES (matching the
      // sketch UI convention) but stored in radians like every other
      // angle constraint value. Linear dims are stored in mm with no
      // unit conversion — expressions don't carry unit suffixes.
      valueStored = c.type === 'angle' ? r.value * Math.PI / 180 : r.value;
      // Drop per-dim unit override when equation-driven — the
      // expression's resolved value is unitless (mm/deg implied).
      nextConstraintUnit = undefined;
      this.equations.set(setEquation(this.equations(), eqnKey, expr));
    } else if (c.type === 'angle') {
      const n = parseFloat(raw);
      if (!isFinite(n)) return;
      valueStored = n * Math.PI / 180;
      // Plain numeric entry clears any equation binding on this dim.
      if (this.equations().entries[eqnKey]) {
        this.equations.set(removeEquation(this.equations(), eqnKey));
      }
    } else {
      const parsed = parseUserValue(raw, this.defaultUnit());
      if (!parsed) return;
      valueStored = parsed.valueMm;
      // If the user typed an explicit unit (even matching defaultUnit),
      // remember it on the dim. If they typed a bare number, drop any
      // existing per-dim unit override (revert to default).
      nextConstraintUnit = parsed.unit ?? undefined;
      if (this.equations().entries[eqnKey]) {
        this.equations.set(removeEquation(this.equations(), eqnKey));
      }
    }

    // A negative value FLIPS a directional dim (horizontal/vertical/point-line
    // distance): setDimensionValue reflects the driven geometry to the other
    // side and stores the magnitude. Normalize the local var to the magnitude
    // too so chain propagation below uses the same positive value.
    let updated = setDimensionValue(sketch.state, ev.id, valueStored);
    valueStored = Math.abs(valueStored);
    updated = {
      ...updated,
      constraints: updated.constraints.map(cc => cc.id === ev.id
        ? { ...cc, unit: nextConstraintUnit }
        : cc),
    };
    // Chain propagation: when the user edits a dim that belongs to a
    // constraint group (chainId — emitted by offset to keep all its
    // hidden sibling dims in lockstep), push the same value to every
    // other constraint in the group. Without this, the hidden dims
    // keep their original value, the solver becomes inconsistent,
    // and the offset stops tracking the source.
    const editedConstraint = updated.constraints.find(cc => cc.id === ev.id);
    const chainGroupId = editedConstraint?.chainId;
    if (chainGroupId) {
      // For line distance siblings, copy the new value verbatim. For
      // radius siblings (offset arcs), the stored value is
      // `source_radius ± offset_distance` — recompute it from the
      // matching concentric's source arc + the offset's current
      // direction (inward = source > offset, outward = offset > source).
      // Without this the visible 9mm dim wouldn't drive arc radii and
      // the offset would visually decouple from the dim value.
      updated = {
        ...updated,
        constraints: updated.constraints.map(cc => {
          if (cc.chainId !== chainGroupId || cc.id === ev.id) return cc;
          if (cc.value === undefined) return cc;
          if (cc.type === 'radius') {
            const offsetArcId = cc.targets[0]?.entityId;
            if (!offsetArcId) return cc;
            const concentric = updated.constraints.find(other =>
              other.chainId === chainGroupId && other.type === 'concentric' &&
              other.targets.some(t => t.entityId === offsetArcId),
            );
            if (!concentric) return cc;
            const srcId = concentric.targets.find(t => t.entityId !== offsetArcId)?.entityId;
            const srcArc = updated.entities.find(e => e.id === srcId);
            if (!srcArc || (srcArc.kind !== 'arc' && srcArc.kind !== 'circle')) return cc;
            const sign = cc.value > srcArc.radius ? 1 : -1;
            const newRadius = srcArc.radius + sign * valueStored;
            return { ...cc, value: newRadius, unit: nextConstraintUnit };
          }
          return { ...cc, value: valueStored, unit: nextConstraintUnit };
        }),
      };
    }
    this.editingDimensionId.set(null);
    // Re-solve through the sketch editor's guarded, warm-started full solve —
    // the SAME path the constraint-list value edit and the sketch tools use.
    // The old `solveSketchAfterAdd` call here collapsed the geometry to a
    // degenerate config (its pinned pass returns a degenerate "ok" for an
    // under-determined dimension), which is what flattened rectangles when a
    // dimension value was changed in the viewer.
    const editor = this.sketchEditorRef();
    if (editor && this.activeSketchId() === sid) {
      editor.resolveAndEmit(updated);
    } else {
      this.doc.set(updateSketchState(this.doc(), sid, updated));
      this.save();
    }
  }

  /** Esc or click-outside in the inline editor — just clear the editing
   * state, the constraint keeps its prior value. */
  onDimensionCanceled() {
    this.editingDimensionId.set(null);
  }

  /** Click on a mini constraint badge → SELECT the constraint (don't
   * delete). The selection highlights the matching row in the constraint
   * list and lights up the badge itself; pressing Delete on a selected
   * constraint removes it. To remove via mouse the user clicks the X
   * button in the constraint-list panel. */
  onConstraintIconClicked(constraintId: string) {
    this.selectedConstraintId.set(constraintId);
    // Make selection intent unambiguous — clear other selections so the
    // Delete key targets only the picked constraint.
    this.selectedFeatures.set(new Set());
    this.selectedSketches.set(new Set());
    this.selectedDatums.set(new Set());
  }

  /** Constraint-list row click — same selection semantics as a badge
   * click, but originating from the panel. */
  onConstraintListSelect(constraintId: string) {
    this.selectedConstraintId.set(constraintId);
    // Also push the constraint's target entities into the sketch
    // editor's selection so the viewer highlights them. SW shows the
    // constraint's geometry in orange when you click the constraint —
    // gives instant visual feedback for "which entities does this
    // apply to?". Resolving point-id targets to their parent entities
    // when the point belongs to a line / arc / circle (an arc's
    // `centerId`, a line's `startId`, etc.) — selecting the parent
    // entity highlights the whole shape, which reads better than a
    // single bare point.
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const constraint = sketch.state.constraints.find(c => c.id === constraintId);
    if (!constraint) return;
    const targetIds = new Set<string>();
    const targetPointParents = new Map<string, string>();
    for (const e of sketch.state.entities) {
      if (e.kind === 'line') {
        targetPointParents.set(e.startId, e.id);
        targetPointParents.set(e.endId, e.id);
      } else if (e.kind === 'arc') {
        targetPointParents.set(e.startId, e.id);
        targetPointParents.set(e.endId, e.id);
        targetPointParents.set(e.centerId, e.id);
      } else if (e.kind === 'circle') {
        targetPointParents.set(e.centerId, e.id);
      }
    }
    for (const t of constraint.targets) {
      // Always include the raw target id (selecting a free point still
      // highlights the point). If it's a support-point owned by a
      // curve, ALSO include the curve so the user sees the whole
      // shape light up.
      targetIds.add(t.entityId);
      const parent = targetPointParents.get(t.entityId);
      if (parent) targetIds.add(parent);
    }
    const editor = this.sketchEditorRef();
    editor?.selected.set(targetIds);
  }

  /** REQ 855: right-click on a dimension label — open the context menu at
   * the cursor (Edit value / Make driven-driving / Delete) instead of the
   * old immediate delete. */
  onDimensionContextMenu(ev: { id: string; clientX: number; clientY: number }) {
    if (this.readonly()) return;
    // Select the dim so its label highlights while the menu is open.
    this.selectedConstraintId.set(ev.id);
    this.dimCtxMenuX.set(ev.clientX);
    this.dimCtxMenuY.set(ev.clientY);
    this.dimCtxConstraintId.set(ev.id);
    queueMicrotask(() => this.dimCtxMenuTrigger?.openMenu());
  }

  /** REQ 855: flip a dimension between driven and driving via the sketch
   * editor's pre-flighted toggle; explain a rejected re-drive. Called from
   * the dim context menu (no arg → the menu's dim) and the dimension-
   * properties panel (explicit id). */
  async onToggleDimensionDriven(constraintId?: string) {
    const id = constraintId ?? this.dimCtxConstraintId();
    const editor = this.sketchEditorRef();
    if (!id || !editor || this.readonly()) return;
    const result = await editor.toggleConstraintDriven(id);
    if (result === 'over-defined') {
      this.errors.showError(
        'Cannot make this dimension driving — it would over-define the sketch. '
        + 'Delete or make driven another constraint on the same geometry first.');
    }
  }

  /** Dimension-properties panel: switch a radius dim to diameter display
   * or back. The stored value converts (×2 / ÷2) so the geometry is
   * unchanged — only the annotation semantics flip. */
  onDimensionTypeSwitched(ev: { id: string; to: 'radius' | 'diameter' }) {
    if (this.readonly()) return;
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const c = sketch.state.constraints.find(x => x.id === ev.id);
    if (!c || c.value === undefined || c.type === ev.to) return;
    if (c.type !== 'radius' && c.type !== 'diameter') return;
    const value = ev.to === 'diameter' ? c.value * 2 : c.value / 2;
    const next: SketchState = {
      ...sketch.state,
      constraints: sketch.state.constraints.map(x =>
        x.id === ev.id ? { ...x, type: ev.to, value } : x),
    };
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this.save();
  }

  /** Delete a dimension — the Delete-key shortcut in the inline editor, or
   * the context menu's Delete item. Removes the constraint from the active
   * sketch and re-solves (without that constraint there may be extra DOF,
   * but the geometry is left as-is). */
  onDimensionDeleteRequested(constraintId: string) {
    if (this.readonly()) return;
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const next = removeConstraint(sketch.state, constraintId);
    this.doc.set(updateSketchState(this.doc(), sid, next));
    // If the user was mid-edit on this dimension, clear that state too.
    if (this.editingDimensionId() === constraintId) this.editingDimensionId.set(null);
    this.save();
  }

  /** Dim label drag — update the constraint's placement so the dimension
   * line + extension lines follow the cursor. For 2-point LINEAR dims
   * (distance / horizontal-distance / vertical-distance), the dim TYPE
   * also follows the label: SW-style, dragging the label into the
   * "above/below" zone of the bbox switches to horizontal-distance, into
   * "left/right" switches to vertical-distance, and into the diagonal
   * zone switches back to minimum distance. The value is re-derived for
   * each type so the dim stays consistent with the geometry. Live
   * previews fire per pointermove without saving; `commit: true` fires
   * once on pointerup. */
  onDimensionDragged(ev: { id: string; placement: { x: number; y: number }; commit: boolean }) {
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const next: SketchState = {
      ...sketch.state,
      constraints: sketch.state.constraints.map(c => {
        if (c.id !== ev.id) return c;
        // For 2-point linear dims, recompute the type from the label
        // placement and update the value to match the new type.
        const linear = c.type === 'distance' || c.type === 'horizontal-distance' || c.type === 'vertical-distance';
        if (linear && c.targets.length === 2) {
          const e0 = sketch.state.entities.find(en => en.id === c.targets[0].entityId);
          const e1 = sketch.state.entities.find(en => en.id === c.targets[1].entityId);
          if (e0?.kind === 'point' && e1?.kind === 'point') {
            const newType = chooseTwoPointDimType(e0, e1, ev.placement);
            const newValue = twoPointDimValue(e0, e1, newType);
            return { ...c, type: newType, value: newValue, placement: ev.placement };
          }
        }
        return { ...c, placement: ev.placement };
      }),
    };
    this.doc.set(updateSketchState(this.doc(), sid, next));
    if (ev.commit) this.save();
  }

  // ── constraint list panel handlers ────────────────────────────────────
  onRemoveConstraint(sketchId: string, constraintId: string) {
    if (this.readonly()) return;
    const sketch = this.doc().sketches[sketchId];
    if (!sketch) return;
    const next = removeConstraint(sketch.state, constraintId);
    this.doc.set(updateSketchState(this.doc(), sketchId, next));
    this.save();
  }

  onEditConstraint(sketchId: string, ev: { id: string; value: number; unit?: Unit | null }) {
    if (this.readonly()) return;
    const sketch = this.doc().sketches[sketchId];
    if (!sketch) return;
    // Negative value → flip a directional dim (see setDimensionValue); a
    // non-directional negative just stores its magnitude.
    let next = setDimensionValue(sketch.state, ev.id, ev.value);
    // Persist the unit override (null = clear) when the panel passed one.
    if ('unit' in ev) {
      const newUnit = ev.unit ?? undefined;
      next = {
        ...next,
        constraints: next.constraints.map(c => c.id === ev.id ? { ...c, unit: newUnit } : c),
      };
    }
    // For the ACTIVE sketch, re-solve so the geometry actually moves to satisfy
    // the new value — the constraint-list edit path doesn't go through the
    // in-sketch commit/solve, so a bare doc.set would change the number without
    // re-solving (the dimension would appear to "do nothing"). commit() emits
    // the solved state, which onSketchChanged folds back into the doc + saves.
    const editor = this.sketchEditorRef();
    if (editor && this.activeSketchId() === sketchId) {
      editor.resolveAndEmit(next);
    } else {
      this.doc.set(updateSketchState(this.doc(), sketchId, next));
      this.save();
    }
  }

  /** Apply `#{name}` substitution against the current `textVariables`
   * so the properties sidebar can show a live preview of what the
   * viewer will render. Mirrors the substitution in cad-viewer's
   * text renderer. */
  resolveTextPreview(raw: string): string {
    return this.textResolver()(raw ?? '');
  }
  /** Flat list of available text variables for the sidebar hint. */
  textVariableEntries = computed<Array<{ name: string; value: string }>>(() =>
    Object.entries(this.textVariables()).map(([name, value]) => ({ name, value })));

  /** REQ Batch 6 — Text entity property edit. Re-runs the solver
   * and saves the document the same way constraint edits do. */
  onSketchTextEdit(
    entityId: string,
    field: 'text' | 'size' | 'justify' | 'font' | 'mirror' | 'rotation' | 'bold' | 'italic',
    value: string | number,
  ): void {
    if (this.readonly()) return;
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    // Rotation moves the real box geometry, then re-solves so the construction
    // lines, dimensions and centerline follow — handled separately (async).
    if (field === 'rotation') {
      void this._rotateTextBox(sid, entityId, Number.isFinite(+value) ? +value : 0);
      return;
    }
    let patch: any;
    switch (field) {
      case 'size':
        patch = { size: Number.isFinite(+value) && +value > 0 ? +value : 1 };
        break;
      case 'justify':
        patch = { justify: (value === 'right' || value === 'center') ? value : 'left' };
        break;
      case 'font':
        patch = { font: value === 'singleLine' ? 'singleLine' : 'outline' };
        break;
      case 'mirror':
        patch = { mirror: !!+value };
        break;
      case 'bold':
      case 'italic':
        patch = { [field]: !!+value };
        break;
      default:
        patch = { text: String(value) };
    }
    const next = updateTextEntity(sketch.state, entityId, patch);
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this.save();
  }

  /** REQ 1090 — a sketch tool-panel number field. A number input reports ''
   * while the entry is incomplete (a lone "."); storing that as 0 would
   * re-render the field and wipe what was typed. */
  setSketchToolNumber(target: { set(v: number): void }, raw: string): void {
    if (raw !== '') target.set(+raw);
  }

  /** Rotate a text box's real geometry to an absolute angle, then re-solve so
   * the centerline midpoints re-pin and everything stays a rigid rectangle. */
  private async _rotateTextBox(sid: string, entityId: string, deg: number): Promise<void> {
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const rotated = rotateTextBox(sketch.state, entityId, deg);
    const solved = await solveSketch(rotated);
    this.doc.set(updateSketchState(this.doc(), sid, solved.state ?? rotated));
    this.save();
  }
  onSketchPictureEdit(entityId: string, field: 'width' | 'height' | 'rotation' | 'opacity', value: number): void {
    if (this.readonly()) return;
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    let v = +value;
    if (field === 'opacity') v = Math.max(0, Math.min(1, v));
    if ((field === 'width' || field === 'height') && !(v > 0)) v = 1;
    if (!Number.isFinite(v)) return;
    const next = updatePictureEntity(sketch.state, entityId, { [field]: v } as any);
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this.save();
  }
  onSketchEquationEdit(entityId: string, field: 'xExpr' | 'yExpr' | 'tMin' | 'tMax' | 'samples', value: string | number): void {
    if (this.readonly()) return;
    const sid = this.activeSketchId();
    if (!sid) return;
    const sketch = this.doc().sketches[sid];
    if (!sketch) return;
    const patch: any = {};
    if (field === 'xExpr' || field === 'yExpr') patch[field] = String(value);
    else if (field === 'samples') patch.samples = Math.max(8, Math.min(2000, Math.floor(+value || 100)));
    else {
      const v = +value;
      if (!Number.isFinite(v)) return;
      patch[field] = v;
    }
    const next = updateEquationCurveEntity(sketch.state, entityId, patch);
    this.doc.set(updateSketchState(this.doc(), sid, next));
    this.save();
  }

  onBack() { this.router.navigate(['../'], { relativeTo: this.route }); }

  // Release the working copy as the Part's revision (commit + freeze + tag).
  onRelease() {
    const m = this.model(); if (!m) return;
    this.vcsApi.release(m.id).subscribe({
      next: res => { this.model.set(res.model); this.loadCommits(); this.loadWorkflow(); },
      error: err => this.errors.showError(err?.error?.error || 'Release failed'),
    });
  }

  // Promote an approved dev release to a production (letter) revision.
  onProductionRelease() {
    const m = this.model(); if (!m) return;
    if (!window.confirm(
      'Promote to a production release?\n\nThis creates a letter revision with the '
      + 'same geometry, locks the source, and requires approval.')) return;
    if (this.harnessMode()) {
      // A harness production release re-labels the same row — no new model to open.
      this.harnessApi.productionRelease(m.id).subscribe({
        next: res => {
          this.applyModelUpdate(res.model, 'bootstrap');
          this.errors.showSuccess(`Promoted to production revision ${res.revision}`);
        },
        error: err => this.errors.showError(err?.error?.error || 'Production release failed'),
      });
      return;
    }
    this.cadApi.productionRelease(m.id).subscribe({
      next: res => {
        if (this.assemblyMode()) this.router.navigate(['/parts', res.model.partID, 'assembly', 'editor']);
        else this.router.navigate(['/parts', res.model.partID, 'cad', 'editor'], { queryParams: { revisionID: res.prodModelID } });
      },
      error: err => this.errors.showError(err?.error?.error || 'Production release failed'),
    });
  }

  private _releaseFileBase(): string {
    const p = this.model()?.part;
    const pn = (p?.sku || p?.name || 'part').replace(/[^a-zA-Z0-9._-]+/g, '_');
    return `${pn}-${p?.revision || ''}`.replace(/^_+|_+$/g, '') || 'part';
  }

  downloadReleaseStep() {
    const m = this.model(); if (!m) return;
    this.cadApi.exportReleaseStep(m.id).subscribe({
      next: step => this._downloadBlob(new Blob([step], { type: 'application/step' }), `${this._releaseFileBase()}.step`),
      error: err => this.errors.showError(err?.error?.error || 'STEP download failed'),
    });
  }

  downloadReleaseStl() {
    const m = this.model(); if (!m) return;
    this.cadApi.exportReleaseStl(m.id).subscribe({
      next: blob => this._downloadBlob(blob, `${this._releaseFileBase()}.stl`),
      error: err => this.errors.showError(err?.error?.error || 'STL download failed'),
    });
  }

  // ── VCS: checkout / check-in / lock / history (Phase 1) ─────────────────────

  onCheckout(takeover = false) {
    const m = this.model(); if (!m) return;
    // main is protected — there is nothing to "check out" on it. Editing means
    // branching a new draft off main, which onCreateBranch does (create + switch
    // + checkout + open).
    if (this.onMainBranch()) { this.onCreateBranch(); return; }
    this.vcsApi.checkout(m.id, takeover ? { takeover: true } : undefined).subscribe({
      next: updated => {
        this.checkoutLost.set(null);
        if (updated.stashedTo) {
          this.errors.showSuccess(`Their uncommitted work was saved to branch ${updated.stashedTo}`);
        }
        // Checking out means editing the live working copy — never stay in a
        // historical (?commit=) view, which forces read-only and persists
        // across a refresh. Drop the param + reload the live doc.
        if (!this.assemblyMode() && this.route.snapshot.queryParamMap.get('commit')) { this.exitCommitView(); return; }
        this.applyModelUpdate(updated);
      },
      error: err => {
        // REQ 874: a prior user's checkout expired with uncommitted changes —
        // confirm the takeover (their work lands on a recoverable stash branch).
        if (!takeover && err?.error?.code === 'TAKEOVER_REQUIRED') {
          const holder = err.error.holder || 'another user';
          if (window.confirm(
            `${holder}'s checkout expired with uncommitted changes.\n\n`
            + 'Take over? Their work will be preserved on a stash branch and the '
            + 'working copy reset to the last check-in.')) {
            this.onCheckout(true);
          }
          return;
        }
        this.errors.showError(err?.error?.error || 'Checkout failed');
      },
    });
  }

  async onCheckin() {
    const m = this.model(); if (!m) return;
    // REQ 905 — a check-in commits what the SERVER has; make sure the last
    // debounced edit reached it before the dialog snapshots the diff.
    await this.flushPendingSave();
    // Dialog shows the uncommitted changes (working copy vs last check-in) and
    // collects a message; returns null on cancel.
    this.dialog.open(CadCheckinDialogComponent, { data: { modelId: m.id, harness: this.harnessMode() }, width: '460px' })
      .afterClosed().subscribe((result: CadCheckinResult | null) => {
        if (!result) return;
        // Capture a low-res image of the model from its default view so the
        // version history can show this commit instantly (REQ 710). Best-effort.
        // (The backend ignores thumbnails for assemblies.)
        const thumbnail = this.viewerRef()?.captureThumbnail() ?? null;
        this.vcsApi.checkin(m.id, result.message, thumbnail, result.keepCheckedOut).subscribe({
          next: res => { this.applyModelUpdate(res.model); this.loadCommits(); },
          error: err => this.errors.showError(err?.error?.error || 'Check-in failed'),
        });
      });
  }

  // Persist the current camera orientation as the model's default view (REQ 709).
  // A view preference — not lock-gated, so it works whether or not checked out.
  onSaveDefaultView(view: CadDefaultView) {
    const m = this.model(); if (!m) return;
    this.cadApi.setDefaultView(m.id, view).subscribe({
      next: updated => this.model.set({ ...m, defaultView: updated.defaultView }),
      error: err => this.errors.showError(err?.error?.error || 'Failed to save default view'),
    });
  }

  // Undo checkout: discard uncommitted changes, roll back to the last check-in,
  // and release the lock. Warns the user when there are changes to lose.
  onUndoCheckout() {
    const m = this.model(); if (!m) return;
    if (this.isDirty()) {
      const ok = window.confirm(
        'Undo checkout?\n\n'
        + 'Your uncommitted changes since the last check-in will be DISCARDED and the '
        + 'model rolled back to that state, then unlocked.\n\nThis cannot be undone.',
      );
      if (!ok) return;
    }
    this._abandonSaves();
    this.vcsApi.undoCheckout(m.id).subscribe({
      next: updated => { this.applyModelUpdate(updated, 'bootstrap'); this.loadCommits(); this.loadWorkflow(); },
      error: err => this.errors.showError(err?.error?.error || 'Undo checkout failed'),
    });
  }

  loadCommits() {
    const m = this.model(); if (!m) return;
    this.vcsApi.getCommits(m.id).subscribe({
      next: list => this.commits.set(list),
      error: () => this.commits.set([]),
    });
  }

  // The "History" ribbon button leaves the editor for the part's full version
  // history page (cad-revision-list at /parts/:id/cad — the Graph/Diff/Log
  // views). From there, Checkout / Open editor navigates back here.
  openVersionHistory() {
    // The assembly editor is not nested under the history page's route.
    if (this.assemblyMode()) this.router.navigate(['/parts', this.asm.partID(), 'cad']);
    else this.router.navigate(['../'], { relativeTo: this.route });
  }

  // Leave the read-only historical view (REQ 743) and return to the live
  // working copy by dropping the ?commit= param.
  exitCommitView() {
    const m = this.model(); if (!m) return;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { revisionID: m.id, branch: m.branchName || 'main' },
    });
  }

  shortHash(h: string): string { return (h || '').slice(0, 8); }

  // ── VCS: variant branches + cherry-pick (Phase 2) ───────────────────────────

  currentBranch(): string { return this.model()?.branchName || 'main'; }
  toggleBranches() { this.showBranches.update(v => !v); }

  loadBranches() {
    const m = this.model(); if (!m) return;
    this.vcsApi.listBranches(m.id).subscribe({
      next: list => this.branches.set(list),
      error: () => this.branches.set([]),
    });
  }

  onCreateBranch() {
    const m = this.model(); if (!m) return;
    // Switching to the new branch loads its head doc and discards the working
    // copy — refuse if there are uncommitted edits.
    if (this.isDirty()) { this.errors.showError('Check in your changes before branching'); return; }
    const name = window.prompt('New branch name:', '');
    if (!name) return;
    // Create the branch, switch the working copy onto it, then check it out so
    // the user can start editing immediately.
    this.vcsApi.createBranch(m.id, name).subscribe({
      next: () => this.vcsApi.switchBranch(m.id, name).subscribe({
        next: switched => this.vcsApi.checkout(m.id).subscribe({
          next: updated => {
            this.applyModelUpdate(updated, 'bootstrap');
            this.loadCommits(); this.loadWorkflow();
            this.showBranches.set(false);
            this.errors.showSuccess(`Created and switched to branch "${name}"`);
          },
          // Branch + switch already applied; the working copy is on the new
          // branch even if acquiring the lock failed — degrade to a warning.
          error: err => { this.applyModelUpdate(switched, 'bootstrap'); this.loadBranches(); this.showBranches.set(false); this.errors.showError(err?.error?.error || `On branch "${name}" but checkout failed`); },
        }),
        error: err => this.errors.showError(err?.error?.error || 'Switch to new branch failed'),
      }),
      error: err => this.errors.showError(err?.error?.error || 'Create branch failed'),
    });
  }

  onSwitchBranch(name: string) {
    const m = this.model(); if (!m || name === this.currentBranch()) return;
    this.vcsApi.switchBranch(m.id, name).subscribe({
      next: updated => { this.applyModelUpdate(updated, 'bootstrap'); this.showBranches.set(false); },
      error: err => this.errors.showError(err?.error?.error || 'Switch branch failed'),
    });
  }

  onArchiveBranch(name: string) {
    const m = this.model(); if (!m) return;
    this.vcsApi.archiveBranch(m.id, name).subscribe({
      next: () => this.loadBranches(),
      error: err => this.errors.showError(err?.error?.error || 'Archive branch failed'),
    });
  }

  onCherryPick() {
    const m = this.model(); if (!m) return;
    const sourceCommit = window.prompt('Source commit hash to cherry-pick from:', '');
    if (!sourceCommit) return;
    const featureId = window.prompt('Feature id to cherry-pick:', '');
    if (!featureId) return;
    this.cadApi.cherryPick(m.id, sourceCommit, featureId).subscribe({
      next: updated => { this.bootstrap(updated); this.loadBranches(); },
      error: err => this.errors.showError(err?.error?.error || 'Cherry-pick failed'),
    });
  }

  // ── VCS: compare commits (Phase 3) ──────────────────────────────────────────

  toggleCompare() { this.showCompare.update(v => !v); }

  runDiff() {
    const m = this.model(); const a = this.diffA(); const b = this.diffB();
    if (!m || !a || !b) return;
    this.vcsApi.commitDiff(m.id, a, b).subscribe({
      next: r => this.diffResult.set(r),
      error: err => this.errors.showError(err?.error?.error || 'Diff failed'),
    });
  }

  /** Cherry-pick a changed feature (from the diff's "to" commit) into the copy. */
  cherryPickEntry(name: string) {
    const m = this.model(); const b = this.diffB();
    if (!m || !b || !name.startsWith('feature:')) return;
    const featureId = name.slice('feature:'.length);
    this.cadApi.cherryPick(m.id, b, featureId).subscribe({
      next: updated => { this.bootstrap(updated); this.loadCommits(); this.loadBranches(); },
      error: err => this.errors.showError(err?.error?.error || 'Cherry-pick failed'),
    });
  }

  // ── VCS: review workflow (Phase 4) ──────────────────────────────────────────

  loadWorkflow() {
    const m = this.model(); if (!m) return;
    this.vcsApi.getWorkflow(m.id).subscribe({
      next: w => this.workflow.set(w),
      error: () => this.workflow.set(null),
    });
  }

  onWorkflowAction(action: string) {
    const m = this.model(); if (!m) return;
    this.vcsApi.transitionWorkflow(m.id, action).subscribe({
      next: (w: any) => {
        this.workflow.set({ state: w.state, actions: w.actions });
        if (w.model) this.applyModelUpdate(w.model);
      },
      error: err => this.errors.showError(err?.error?.error || `Workflow ${action} failed`),
    });
  }

  // Release an approved draft branch onto main (mint the next rev + archive the
  // branch). The model flips to the protected main line.
  /** A release is in flight (the server freezes the geometry — seconds). */
  releasing = signal(false);
  onReleaseToMain() {
    const m = this.model(); if (!m || this.releasing()) return;
    this.releasing.set(true);
    this.vcsApi.release(m.id).pipe(finalize(() => this.releasing.set(false))).subscribe({
      next: (r: any) => {
        if (r.model) { this.applyModelUpdate(r.model, 'bootstrap'); this.loadCommits(); this.loadBranches(); }
        this.loadWorkflow();
        this.errors.showSuccess(`Released as Rev ${r.revision} on main`);
      },
      error: err => this.errors.showError(err?.error?.error || 'Release failed'),
    });
  }

  // The feature-level merge/reconciliation tool lives in the version history
  // (Branches tab → Merge). Open it there.
  onMerge() {
    if (this.assemblyMode()) {
      const m = this.model(); if (!m) return;
      // Merge main's latest in, keeping all of this branch's component/mate
      // changes (one-click; per-item selection is the version-history tool).
      const merge = () => this.cadApi.reconcileChanges(m.id).subscribe({
        next: ({ changes }) => {
          const instanceIds = changes.filter(c => c.kind === 'instance').map(c => c.id);
          const mateIds = changes.filter(c => c.kind === 'mate').map(c => c.id);
          this.cadApi.reconcile(m.id, { instanceIds, mateIds }).subscribe({
            next: u => {
              this.applyModelUpdate(u);
              this.loadCommits(); this.loadBranches(); this.loadWorkflow();
              this.errors.showSuccess('Merged main into this branch');
            },
            error: e => this.errors.showError(e?.error?.error || 'Merge failed'),
          });
        },
        error: e => this.errors.showError(e?.error?.error || 'Merge failed'),
      });
      // REQ 954 — merging needs the caller's checkout; take it first if free.
      if (this.asm.isLockedByMe()) merge();
      else this.vcsApi.checkout(m.id).subscribe({ next: () => merge(), error: e => this.errors.showError(e?.error?.error || 'Checkout failed') });
      return;
    }
    this.openVersionHistory();
  }

  toggleFullscreen() {
    this.fullscreen.update(v => !v);
    this.uiState.fullscreen.set(this.fullscreen());
    this.router.navigate([], { relativeTo: this.route, queryParams: { fullscreen: this.fullscreen() ? '1' : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}

/** Unique circle through three 2D points; null when collinear. Used by
 * Convert Entities arc projection on both create + re-projection. */
/** Compact number rendering for text-equation substitution.
 * Integer-valued numbers stay as integers; floats use up to 3 decimals
 * with trailing zeros stripped. */
function formatEquationNumber(n: number): string {
  if (Number.isInteger(n)) return n.toString();
  return n.toFixed(3).replace(/\.?0+$/, '');
}

function _circumcircle2d(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): { cx: number; cy: number; radius: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const radius = Math.hypot(a.x - cx, a.y - cy);
  return { cx, cy, radius };
}
