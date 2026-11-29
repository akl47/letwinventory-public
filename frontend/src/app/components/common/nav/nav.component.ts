import { ChangeDetectionStrategy, Component, inject, signal, computed, OnInit, OnDestroy, ElementRef, HostListener } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationStart, NavigationEnd, NavigationCancel, NavigationError } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DOCUMENT } from '@angular/common';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { TaskViewPreferencesService } from '../../../services/task-view-preferences.service';
import { TaskService } from '../../../services/task.service';
import { TaskList } from '../../../models/task-list.model';
import { CadUiStateService } from '../../../services/cad-ui-state.service';
import { environment } from '../../../../environments/environment';
import { APP_VERSION } from '../../../../environments/version';

type NavGroup = 'inventory' | 'design' | 'tools' | 'build' | 'admin';

@Component({
    selector: 'app-nav',
    templateUrl: './nav.component.html',
    styleUrl: './nav.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        RouterOutlet,
        RouterLink,
        RouterLinkActive,
        MatSidenavModule,
        MatListModule,
        MatIconModule,
        MatToolbarModule,
        MatButtonModule,
        MatTooltipModule,
        MatProgressBarModule,
    ],
})
export class NavComponent implements OnInit, OnDestroy {
    private readonly document = inject(DOCUMENT);
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);
    private readonly taskViewPreferences = inject(TaskViewPreferencesService);
    private readonly taskService = inject(TaskService);
    private readonly cadUiState = inject(CadUiStateService);
    // Hide the nav rail + top toolbar whenever the CAD editor is in full-
    // screen mode. Same hide pattern that isMobileRoute uses.
    protected readonly isCadFullscreen = this.cadUiState.fullscreen;
    private readonly elementRef = inject(ElementRef);
    private routerSub?: Subscription;
    protected readonly isSidenavCollapsed = signal(false);
    protected readonly isMobileRoute = signal(false);
    // True while the router is mid-navigation — drives a top progress bar so a
    // slow lazy-chunk load (e.g. the large CAD editor) shows the user that a
    // click registered and work is in flight.
    protected readonly isNavigating = signal(false);
    protected readonly isAuthenticated = this.authService.isAuthenticated;
    protected readonly currentUser = this.authService.currentUser;
    protected readonly isDev = !environment.production;
    protected readonly appVersion = APP_VERSION;
    protected readonly openGroup = signal<NavGroup | null>(null);

    private readonly inventoryPrefixes = ['/inventory', '/parts', '/equipment', '/orders'];
    private readonly designPrefixes = ['/requirements', '/harness', '/design', '/features'];
    private readonly toolsPrefixes = ['/tools/outline'];
    private readonly buildPrefixes = ['/build', '/kits', '/tools/catalog'];
    private readonly adminPrefixes = ['/admin'];
    protected readonly hasTasksAccess = computed(() => this.authService.hasAnyPermission('tasks'));
    protected readonly hasProjectsAccess = computed(() => this.authService.hasAnyPermission('projects'));
    protected readonly hasPartsAccess = computed(() => this.authService.hasAnyPermission('parts'));
    protected readonly hasInventoryAccess = computed(() => this.authService.hasAnyPermission('inventory'));
    protected readonly hasEquipmentAccess = computed(() => this.authService.hasAnyPermission('equipment'));
    protected readonly hasOrdersAccess = computed(() => this.authService.hasAnyPermission('orders'));
    protected readonly hasDesignAccess = computed(() => this.authService.hasAnyPermission('requirements'));
    protected readonly hasFeaturesAccess = computed(() => this.authService.hasAnyPermission('features'));
    protected readonly hasHarnessAccess = computed(() => this.authService.hasAnyPermission('harness'));
    protected readonly hasAdminAccess = computed(() => this.authService.hasAnyPermission('admin'));
    protected readonly hasMfgPlanningAccess = computed(() => this.authService.hasAnyPermission('manufacturing_planning'));
    protected readonly hasMfgExecutionAccess = computed(() => this.authService.hasAnyPermission('manufacturing_execution'));
    protected readonly hasCadAccess = computed(() => this.authService.hasAnyPermission('cad'));
    protected readonly hasInventoryGroupAccess = computed(() => this.hasPartsAccess() || this.hasInventoryAccess() || this.hasEquipmentAccess() || this.hasOrdersAccess());
    protected readonly hasDesignGroupAccess = computed(() => this.hasDesignAccess() || this.hasHarnessAccess() || this.hasMfgPlanningAccess() || this.hasFeaturesAccess() || this.hasCadAccess());
    protected readonly hasBuildGroupAccess = computed(() => this.hasInventoryAccess() || this.hasMfgExecutionAccess());
    protected readonly isImpersonating = this.authService.isImpersonating;

    ngOnInit() {
        if (window.innerWidth <= 768) {
            this.isSidenavCollapsed.set(true);
        }
        this.isMobileRoute.set(this.router.url.startsWith('/mobile'));
        this.routerSub = this.router.events.subscribe((e) => {
            if (e instanceof NavigationStart) {
                this.isNavigating.set(true);
            } else if (e instanceof NavigationEnd) {
                this.isMobileRoute.set(e.urlAfterRedirects.startsWith('/mobile'));
                this.openGroup.set(null);
                this.isNavigating.set(false);
            } else if (e instanceof NavigationCancel || e instanceof NavigationError) {
                // Cancelled (guard redirect) or failed (chunk load error) —
                // clear the indicator so it never sticks on.
                this.isNavigating.set(false);
            }
        });
    }

    ngOnDestroy() {
        this.routerSub?.unsubscribe();
    }

    // ── REQ 1107 — quick-create task ─────────────────────────────────
    protected readonly quickTask = signal<{ x: number; y: number } | null>(null);
    protected readonly quickTaskName = signal('');
    protected readonly quickTaskLists = signal<TaskList[]>([]);
    protected readonly quickTaskListID = signal<number | null>(null);
    protected readonly quickTaskSaving = signal(false);
    protected readonly quickTaskError = signal<string | null>(null);
    private static readonly QUICK_TASK_LIST_KEY = 'quickTaskListID';

    onTasksContextMenu(event: MouseEvent) {
        // Without write access, leave the browser's native context menu alone.
        if (!this.authService.hasPermission('tasks', 'write')) return;
        event.preventDefault();
        const rect = (event.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
        this.quickTask.set({ x: rect ? rect.right + 8 : event.clientX, y: rect ? rect.top : event.clientY });
        this.quickTaskName.set('');
        this.quickTaskError.set(null);
        this.taskService.getTaskLists().subscribe({
            next: (lists) => {
                this.quickTaskLists.set(lists);
                let last: number | null = null;
                try { last = Number(localStorage.getItem(NavComponent.QUICK_TASK_LIST_KEY)) || null; } catch { /* storage blocked */ }
                this.quickTaskListID.set(lists.find(l => l.id === last)?.id ?? lists[0]?.id ?? null);
                if (lists.length === 0) this.quickTaskError.set('Create a task list on the Tasks page first.');
            },
            error: () => this.quickTaskError.set('Could not load task lists.'),
        });
        setTimeout(() => this.document.querySelector<HTMLInputElement>('[data-testid="quick-task-name"]')?.focus());
    }

    closeQuickTask() {
        this.quickTask.set(null);
    }

    createQuickTask() {
        const name = this.quickTaskName().trim();
        const taskListID = this.quickTaskListID();
        if (!name || taskListID === null || this.quickTaskSaving()) return;
        this.quickTaskSaving.set(true);
        this.taskService.createTask({ name, taskListID, activeFlag: true }).subscribe({
            next: () => {
                this.quickTaskSaving.set(false);
                try { localStorage.setItem(NavComponent.QUICK_TASK_LIST_KEY, String(taskListID)); } catch { /* storage blocked */ }
                this.taskService.triggerRefresh();
                this.closeQuickTask();
            },
            error: (err) => {
                this.quickTaskSaving.set(false);
                this.quickTaskError.set(err?.error?.error || err?.error?.message || 'Could not create the task.');
            },
        });
    }

    @HostListener('document:mousedown', ['$event'])
    onDocumentMouseDown(event: MouseEvent) {
        if (this.quickTask() && !(event.target as HTMLElement | null)?.closest?.('.quick-task-popover')) {
            this.closeQuickTask();
        }
    }

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent) {
        if (this.openGroup() && !this.elementRef.nativeElement.querySelector('.nav-rail-wrapper')?.contains(event.target as Node)) {
            this.openGroup.set(null);
        }
    }

    toggleSidenav() {
        this.isSidenavCollapsed.update((collapsed) => !collapsed);
        if (this.isSidenavCollapsed()) {
            this.openGroup.set(null);
        }
    }

    toggleGroup(group: NavGroup) {
        this.openGroup.update(current => current === group ? null : group);
    }

    closePanel() {
        this.openGroup.set(null);
    }

    isGroupActive(group: NavGroup): boolean {
        const url = this.router.url;
        const prefixMap: Record<NavGroup, string[]> = { inventory: this.inventoryPrefixes, design: this.designPrefixes, tools: this.toolsPrefixes, build: this.buildPrefixes, admin: this.adminPrefixes };
        // Part CAD pages live under /parts but belong to Design.
        const isCad = /^\/parts\/[^/]+\/(cad|assembly)(\/|\?|$)/.test(url);
        if (isCad) return group === 'design';
        return prefixMap[group].some(p => url.startsWith(p));
    }

    navigateToTasks(event: Event) {
        event.preventDefault();
        const defaultParams = this.taskViewPreferences.getDefaultViewQueryParams();
        if (defaultParams) {
            this.router.navigate(['/tasks'], { queryParams: defaultParams });
        } else {
            this.router.navigate(['/tasks']);
        }
    }

    login() {
        this.document.location.href = `${environment.apiUrl}/auth/google`;
    }

    logout() {
        this.authService.logout();
    }

    stopImpersonating() {
        this.authService.stopImpersonating();
    }

    openSettings() {
        this.router.navigate(['/settings']);
    }
}
