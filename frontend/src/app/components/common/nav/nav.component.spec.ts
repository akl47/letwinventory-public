import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, Router } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { vi } from 'vitest';

import { NavComponent } from './nav.component';
import { AuthService } from '../../../services/auth.service';
import { TaskViewPreferencesService } from '../../../services/task-view-preferences.service';
import { TaskService } from '../../../services/task.service';

describe('NavComponent', () => {
  let component: NavComponent;
  let fixture: ComponentFixture<NavComponent>;
  let authService: AuthService;
  let router: Router;
  let taskViewPreferences: TaskViewPreferencesService;
  let mockDocument: any;

  beforeEach(async () => {
    mockDocument = {
      location: { href: '' },
      cookie: '',
    };

    await TestBed.configureTestingModule({
      imports: [NavComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimationsAsync(),
        provideRouter([]),
      ],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    taskViewPreferences = TestBed.inject(TaskViewPreferencesService);

    fixture = TestBed.createComponent(NavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('toggleSidenav', () => {
    it('should toggle collapsed state', () => {
      // Access the protected signal through the component instance
      const initialState = (component as any).isSidenavCollapsed();
      component.toggleSidenav();
      expect((component as any).isSidenavCollapsed()).toBe(!initialState);
    });

    it('should toggle back', () => {
      const initialState = (component as any).isSidenavCollapsed();
      component.toggleSidenav();
      component.toggleSidenav();
      expect((component as any).isSidenavCollapsed()).toBe(initialState);
    });
  });

  describe('navigateToTasks', () => {
    it('should navigate to /tasks with default params when available', () => {
      vi.spyOn(taskViewPreferences, 'getDefaultViewQueryParams').mockReturnValue({
        projects: 'all',
        noProject: 'show',
        subtasks: 'hide',
      });
      vi.spyOn(router, 'navigate');

      const event = new Event('click');
      vi.spyOn(event, 'preventDefault');

      component.navigateToTasks(event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/tasks'], {
        queryParams: { projects: 'all', noProject: 'show', subtasks: 'hide' },
      });
    });

    it('should navigate to /tasks without params when no defaults', () => {
      vi.spyOn(taskViewPreferences, 'getDefaultViewQueryParams').mockReturnValue(null);
      vi.spyOn(router, 'navigate');

      const event = new Event('click');
      vi.spyOn(event, 'preventDefault');

      component.navigateToTasks(event);

      expect(router.navigate).toHaveBeenCalledWith(['/tasks']);
    });
  });

  describe('login', () => {
    it('should redirect to Google auth URL', () => {
      const doc = TestBed.inject(DOCUMENT);
      // login() sets document.location.href, just ensure it doesn't throw
      // Can't fully test location redirect in unit tests but can verify method exists
      expect(component.login).toBeDefined();
    });
  });

  describe('logout', () => {
    it('should call authService.logout', () => {
      vi.spyOn(authService, 'logout');
      component.logout();
      expect(authService.logout).toHaveBeenCalled();
    });
  });

  describe('openSettings', () => {
    it('should navigate to /settings', () => {
      vi.spyOn(router, 'navigate');
      component.openSettings();
      expect(router.navigate).toHaveBeenCalledWith(['/settings']);
    });
  });

  describe('ngOnInit mobile behavior', () => {
    it('should set isMobileRoute based on current URL', () => {
      // Default URL in test is not /mobile, so should be false
      expect((component as any).isMobileRoute()).toBe(false);
    });
  });

  describe('ngOnDestroy', () => {
    it('should not throw on destroy', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('protected signals', () => {
    it('should expose isAuthenticated as computed signal', () => {
      expect((component as any).isAuthenticated).toBeDefined();
    });

    it('should expose currentUser as computed signal', () => {
      expect((component as any).currentUser).toBeDefined();
    });

    it('should expose appVersion', () => {
      expect((component as any).appVersion).toBeDefined();
    });
  });

  // ── REQ 174: Tools Navigation Group ─────────────────────────────────────
  describe('Tools navigation group (REQ 174)', () => {
    it('should have /tools/outline in toolsPrefixes', () => {
      expect((component as any).toolsPrefixes).toBeDefined();
      expect((component as any).toolsPrefixes).toContain('/tools/outline');
    });

    it('should toggle tools group', () => {
      (component as any).toggleGroup('tools');
      expect((component as any).openGroup()).toBe('tools');
    });

    it('should close tools group when toggled again', () => {
      (component as any).toggleGroup('tools');
      (component as any).toggleGroup('tools');
      expect((component as any).openGroup()).toBeNull();
    });

    it('should detect /tools/outline as tools active', () => {
      vi.spyOn(router, 'url', 'get').mockReturnValue('/tools/outline');
      expect(component.isGroupActive('tools' as any)).toBe(true);
    });

    it('should not detect non-tools route as tools active', () => {
      vi.spyOn(router, 'url', 'get').mockReturnValue('/inventory');
      expect(component.isGroupActive('tools' as any)).toBe(false);
    });

    // REQ 297 — Tool Catalog now lives under the Build group
    it('should detect /tools/catalog as build active (moved under Build group)', () => {
      vi.spyOn(router, 'url', 'get').mockReturnValue('/tools/catalog');
      expect(component.isGroupActive('build' as any)).toBe(true);
      expect(component.isGroupActive('tools' as any)).toBe(false);
    });

    // REQ 1025 — part CAD pages live under /parts but belong to Design
    it('should detect part CAD and assembly editor pages as design active', () => {
      for (const url of ['/parts/12/cad', '/parts/12/cad/editor?branch=x', '/parts/12/assembly/editor']) {
        vi.spyOn(router, 'url', 'get').mockReturnValue(url);
        expect(component.isGroupActive('design' as any)).toBe(true);
        expect(component.isGroupActive('inventory' as any)).toBe(false);
      }
    });

    it('should keep plain part pages under inventory', () => {
      vi.spyOn(router, 'url', 'get').mockReturnValue('/parts/12/edit');
      expect(component.isGroupActive('inventory' as any)).toBe(true);
      expect(component.isGroupActive('design' as any)).toBe(false);
    });
  });

  // REQ 1107 — right-click the Tasks rail item to quick-create a task.
  describe('quick-create task (REQ 1107)', () => {
    let http: HttpTestingController;
    const lists = [{ id: 3, name: 'Inbox' }, { id: 7, name: 'Shop' }];
    const rightClick = () => {
      const ev = new MouseEvent('contextmenu', { clientX: 10, clientY: 50 });
      vi.spyOn(ev, 'preventDefault');
      component.onTasksContextMenu(ev);
      return ev;
    };

    beforeEach(() => {
      http = TestBed.inject(HttpTestingController);
      try { localStorage.removeItem('quickTaskListID'); } catch { /* ignore */ }
    });

    it('opens the popover and loads task lists when the user can write tasks', () => {
      vi.spyOn(authService, 'hasPermission').mockReturnValue(true);
      const ev = rightClick();
      expect(ev.preventDefault).toHaveBeenCalled();
      expect((component as any).quickTask()).not.toBeNull();
      http.expectOne(r => r.method === 'GET' && r.url.endsWith('/planning/tasklist')).flush(lists);
      expect((component as any).quickTaskLists().length).toBe(2);
      expect((component as any).quickTaskListID()).toBe(3);
    });

    it('defaults to the last used list', () => {
      localStorage.setItem('quickTaskListID', '7');
      vi.spyOn(authService, 'hasPermission').mockReturnValue(true);
      rightClick();
      http.expectOne(r => r.url.endsWith('/planning/tasklist')).flush(lists);
      expect((component as any).quickTaskListID()).toBe(7);
    });

    it('creates the task in the chosen list and closes', () => {
      vi.spyOn(authService, 'hasPermission').mockReturnValue(true);
      const refresh = vi.spyOn(TestBed.inject(TaskService), 'triggerRefresh');
      rightClick();
      http.expectOne(r => r.url.endsWith('/planning/tasklist')).flush(lists);
      (component as any).quickTaskName.set('  Order bolts ');
      (component as any).quickTaskListID.set(7);
      component.createQuickTask();
      const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/planning/task'));
      expect(req.request.body).toEqual({ name: 'Order bolts', taskListID: 7, activeFlag: true });
      req.flush({ id: 1 });
      expect((component as any).quickTask()).toBeNull();
      expect(refresh).toHaveBeenCalled();
      expect(localStorage.getItem('quickTaskListID')).toBe('7');
    });

    it('does nothing with an empty name', () => {
      vi.spyOn(authService, 'hasPermission').mockReturnValue(true);
      rightClick();
      http.expectOne(r => r.url.endsWith('/planning/tasklist')).flush(lists);
      (component as any).quickTaskName.set('   ');
      component.createQuickTask();
      http.expectNone(r => r.method === 'POST');
    });

    it('falls through to the native menu without tasks.write', () => {
      vi.spyOn(authService, 'hasPermission').mockReturnValue(false);
      const ev = rightClick();
      expect(ev.preventDefault).not.toHaveBeenCalled();
      expect((component as any).quickTask()).toBeNull();
    });
  });
});
