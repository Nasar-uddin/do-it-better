import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from './uiStore.ts';

describe('useUiStore', () => {
  beforeEach(() => {
    useUiStore.setState({
      theme: 'light',
      sidebarCollapsed: false,
      activeWorkspaceId: null,
      activeBoardId: null,
      activeFilter: 'all',
    });
  });

  it('toggles theme between light and dark', () => {
    expect(useUiStore.getState().theme).toBe('light');
    useUiStore.getState().toggleTheme();
    expect(useUiStore.getState().theme).toBe('dark');
    useUiStore.getState().toggleTheme();
    expect(useUiStore.getState().theme).toBe('light');
  });

  it('switches between multiple themes and toggles based on color scheme', () => {
    useUiStore.getState().setTheme('ocean');
    expect(useUiStore.getState().theme).toBe('ocean');
    useUiStore.getState().toggleTheme();
    expect(useUiStore.getState().theme).toBe('dark');

    useUiStore.getState().setTheme('dracula');
    expect(useUiStore.getState().theme).toBe('dracula');
    useUiStore.getState().toggleTheme();
    expect(useUiStore.getState().theme).toBe('light');

    useUiStore.getState().setTheme('nord');
    expect(useUiStore.getState().theme).toBe('nord');
    useUiStore.getState().setTheme('forest');
    expect(useUiStore.getState().theme).toBe('forest');
  });

  it('toggles sidebar collapsed state', () => {
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
  });

  it('resets activeBoardId when switching workspaces', () => {
    useUiStore.getState().setActiveWorkspaceId('ws-1');
    useUiStore.getState().setActiveBoardId('board-1');
    expect(useUiStore.getState().activeBoardId).toBe('board-1');

    useUiStore.getState().setActiveWorkspaceId('ws-2');
    expect(useUiStore.getState().activeWorkspaceId).toBe('ws-2');
    expect(useUiStore.getState().activeBoardId).toBeNull();
  });

  it('updates active sidebar filter', () => {
    useUiStore.getState().setActiveFilter('in_review');
    expect(useUiStore.getState().activeFilter).toBe('in_review');

    useUiStore.getState().setActiveFilter('assigned');
    expect(useUiStore.getState().activeFilter).toBe('assigned');
  });
});
