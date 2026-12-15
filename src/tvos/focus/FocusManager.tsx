import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { FocusScope, FocusState, RemoteButton } from '../types/tvos';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface FocusNodeRegistration {
  id: string;
  scope: FocusScope;
  group?: string;
  element: HTMLElement;
  disabled?: boolean;
  onActivate?: () => void;
  onFocus?: () => void;
  nextUp?: string;
  nextDown?: string;
  nextLeft?: string;
  nextRight?: string;
}

interface ScopeEntry {
  scope: FocusScope;
  focusedId: string | null;
}

interface FocusSnapshot {
  scopeStack: ScopeEntry[];
  activeScope: FocusScope;
  focusedId: string | null;
  pressedId: string | null;
  lastDirection: Direction | null;
}

interface FocusStore {
  getSnapshot: () => FocusSnapshot;
  subscribe: (listener: () => void) => () => void;
  update: (updater: (prev: FocusSnapshot) => FocusSnapshot) => void;
}

interface FocusActionsValue {
  store: FocusStore;
  registerNode: (node: FocusNodeRegistration) => () => void;
  setFocus: (id: string) => void;
  clearFocus: () => void;
  pushScope: (scope: FocusScope, initialFocusId?: string) => void;
  popScope: () => void;
  replaceScope: (scope: FocusScope, initialFocusId?: string) => void;
  dispatchRemote: (button: RemoteButton) => void;
  setSystemCallbacks: (callbacks: SystemRemoteCallbacks) => void;
}

export interface SystemRemoteCallbacks {
  onBack?: () => boolean | void;
  onTVButton?: () => void;
  onPlayPause?: () => void;
  onSiri?: () => void;
  onAnyInput?: () => void;
}

const FocusContext = createContext<FocusActionsValue | null>(null);

function buildSnapshot(
  scopeStack: ScopeEntry[],
  pressedId: string | null,
  lastDirection: Direction | null,
): FocusSnapshot {
  const top = scopeStack[scopeStack.length - 1];
  return {
    scopeStack,
    activeScope: top.scope,
    focusedId: top.focusedId,
    pressedId,
    lastDirection,
  };
}

export const FocusProvider: React.FC<{
  children: React.ReactNode;
  initialScope?: FocusScope;
}> = ({ children, initialScope = 'home' }) => {
  const nodesRef = useRef<Map<string, FocusNodeRegistration>>(new Map());
  const systemCallbacksRef = useRef<SystemRemoteCallbacks>({});
  const pressedTimerRef = useRef<number | null>(null);

  const storeRef = useRef<FocusStore | null>(null);
  if (!storeRef.current) {
    let current = buildSnapshot([{ scope: initialScope, focusedId: null }], null, null);
    const listeners = new Set<() => void>();
    storeRef.current = {
      getSnapshot: () => current,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      update: (updater) => {
        const next = updater(current);
        if (next === current) return;
        current = next;
        listeners.forEach((listener) => listener());
      },
    };
  }
  const store = storeRef.current;

  const setSystemCallbacks = useCallback((callbacks: SystemRemoteCallbacks) => {
    systemCallbacksRef.current = callbacks;
  }, []);

  const setFocus = useCallback(
    (id: string) => {
      store.update((prev) => {
        const top = prev.scopeStack[prev.scopeStack.length - 1];
        if (!top || top.focusedId === id) return prev;
        const nextStack = [...prev.scopeStack];
        nextStack[nextStack.length - 1] = { ...top, focusedId: id };
        return buildSnapshot(nextStack, prev.pressedId, prev.lastDirection);
      });
      const node = nodesRef.current.get(id);
      if (node?.onFocus) {
        node.onFocus();
      }
    },
    [store],
  );

  const clearFocus = useCallback(() => {
    store.update((prev) => {
      const top = prev.scopeStack[prev.scopeStack.length - 1];
      if (!top || top.focusedId === null) return prev;
      const nextStack = [...prev.scopeStack];
      nextStack[nextStack.length - 1] = { ...top, focusedId: null };
      return buildSnapshot(nextStack, prev.pressedId, prev.lastDirection);
    });
  }, [store]);

  const pushScope = useCallback(
    (scope: FocusScope, initialFocusId?: string) => {
      store.update((prev) =>
        buildSnapshot(
          [...prev.scopeStack, { scope, focusedId: initialFocusId ?? null }],
          null,
          prev.lastDirection,
        ),
      );
    },
    [store],
  );

  const popScope = useCallback(() => {
    store.update((prev) => {
      if (prev.scopeStack.length <= 1) return prev;
      return buildSnapshot(prev.scopeStack.slice(0, -1), null, prev.lastDirection);
    });
  }, [store]);

  const replaceScope = useCallback(
    (scope: FocusScope, initialFocusId?: string) => {
      store.update((prev) => {
        const top = prev.scopeStack[prev.scopeStack.length - 1];
        if (top && top.scope === scope && top.focusedId === (initialFocusId ?? null)) {
          return prev;
        }
        const nextStack = [...prev.scopeStack];
        nextStack[nextStack.length - 1] = { scope, focusedId: initialFocusId ?? null };
        return buildSnapshot(nextStack, null, prev.lastDirection);
      });
    },
    [store],
  );

  const registerNode = useCallback((node: FocusNodeRegistration) => {
    nodesRef.current.set(node.id, node);
    return () => {
      nodesRef.current.delete(node.id);
    };
  }, []);

  // Ensure active scope points to an existing node when focus state updates,
  // without forcing FocusProvider (and the whole subtree) to re-render on hover.
  useEffect(() => {
    const validateFocus = () => {
      const { activeScope, focusedId } = store.getSnapshot();
      if (focusedId === null && document.body.getAttribute('data-input-mode') !== 'remote') {
        return;
      }
      if (focusedId && nodesRef.current.has(focusedId)) {
        const node = nodesRef.current.get(focusedId);
        if (node && node.scope === activeScope && !node.disabled) {
          return;
        }
      }
      for (const [id, node] of nodesRef.current.entries()) {
        if (node.scope === activeScope && !node.disabled) {
          setFocus(id);
          break;
        }
      }
    };
    validateFocus();
    return store.subscribe(validateFocus);
  }, [store, setFocus]);

  useEffect(
    () => () => {
      if (pressedTimerRef.current != null) {
        window.clearTimeout(pressedTimerRef.current);
      }
    },
    [],
  );

  const moveFocus = useCallback(
    (dir: Direction) => {
      const { activeScope, focusedId } = store.getSnapshot();
      store.update((prev) =>
        prev.lastDirection === dir
          ? prev
          : buildSnapshot(prev.scopeStack, prev.pressedId, dir),
      );
      const currentNode = focusedId ? nodesRef.current.get(focusedId) : undefined;

      // Explicit directional override if configured
      if (currentNode) {
        const overrideId =
          dir === 'up'
            ? currentNode.nextUp
            : dir === 'down'
              ? currentNode.nextDown
              : dir === 'left'
                ? currentNode.nextLeft
                : currentNode.nextRight;
        if (overrideId && nodesRef.current.has(overrideId)) {
          const target = nodesRef.current.get(overrideId)!;
          if (!target.disabled && target.scope === activeScope) {
            setFocus(overrideId);
            target.element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
            return;
          }
        }
      }

      const candidates = Array.from(nodesRef.current.values()).filter(
        (n) => n.scope === activeScope && !n.disabled && n.id !== focusedId,
      );
      if (candidates.length === 0) return;

      if (!currentNode) {
        setFocus(candidates[0].id);
        return;
      }

      const curRect = currentNode.element.getBoundingClientRect();
      const curCx = curRect.left + curRect.width / 2;
      const curCy = curRect.top + curRect.height / 2;

      let bestNode: FocusNodeRegistration | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const cand of candidates) {
        const rect = cand.element.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = cx - curCx;
        const dy = cy - curCy;

        let primary = 0;
        let secondary = 0;

        if (dir === 'right') {
          if (dx <= 6) continue;
          primary = dx;
          secondary = Math.abs(dy);
        } else if (dir === 'left') {
          if (dx >= -6) continue;
          primary = -dx;
          secondary = Math.abs(dy);
        } else if (dir === 'down') {
          if (dy <= 6) continue;
          primary = dy;
          secondary = Math.abs(dx);
        } else if (dir === 'up') {
          if (dy >= -6) continue;
          primary = -dy;
          secondary = Math.abs(dx);
        }

        // Strongly prefer aligned elements on the perpendicular axis (tvOS grid/rail predictability)
        const score = primary + secondary * 2.4;
        if (score < bestScore) {
          bestScore = score;
          bestNode = cand;
        }
      }

      if (bestNode) {
        setFocus(bestNode.id);
        bestNode.element.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          behavior: 'smooth',
        });
      }
    },
    [setFocus, store],
  );

  const activateFocused = useCallback(() => {
    const { focusedId } = store.getSnapshot();
    if (!focusedId) return;
    const node = nodesRef.current.get(focusedId);
    if (!node || node.disabled) return;
    store.update((prev) => buildSnapshot(prev.scopeStack, focusedId, prev.lastDirection));
    if (pressedTimerRef.current != null) {
      window.clearTimeout(pressedTimerRef.current);
    }
    pressedTimerRef.current = window.setTimeout(() => {
      store.update((prev) =>
        prev.pressedId === focusedId
          ? buildSnapshot(prev.scopeStack, null, prev.lastDirection)
          : prev,
      );
      node.onActivate?.();
    }, 110);
  }, [store]);

  const dispatchRemote = useCallback(
    (button: RemoteButton) => {
      document.body.setAttribute('data-input-mode', 'remote');
      systemCallbacksRef.current.onAnyInput?.();

      switch (button) {
        case 'up':
        case 'down':
        case 'left':
        case 'right':
          moveFocus(button);
          break;
        case 'select':
          activateFocused();
          break;
        case 'back': {
          const handled = systemCallbacksRef.current.onBack?.();
          if (!handled && store.getSnapshot().scopeStack.length > 1) {
            popScope();
          }
          break;
        }
        case 'tv':
          systemCallbacksRef.current.onTVButton?.();
          break;
        case 'playPause':
          systemCallbacksRef.current.onPlayPause?.();
          break;
        case 'siri':
          systemCallbacksRef.current.onSiri?.();
          break;
      }
    },
    [activateFocused, moveFocus, popScope, store],
  );

  // Centralized keyboard listener (single source of truth)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Yield all keyboard handling when the native video player (.np-root) is active;
      // otherwise FocusManager calls preventDefault() on Space/Arrows/Escape/c/p
      // and usePlayerKeyboard drops every key as already claimed.
      if (document.querySelector('.np-root')) {
        return;
      }

      // Allow typing inside an active search input if focused
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (isInput && e.key !== 'Escape' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          dispatchRemote('up');
          break;
        case 'ArrowDown':
          e.preventDefault();
          dispatchRemote('down');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          dispatchRemote('left');
          break;
        case 'ArrowRight':
          e.preventDefault();
          dispatchRemote('right');
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          dispatchRemote('select');
          break;
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          dispatchRemote('back');
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          dispatchRemote('tv');
          break;
        case 'p':
        case 'P':
          e.preventDefault();
          dispatchRemote('playPause');
          break;
        case '/':
          e.preventDefault();
          dispatchRemote('siri');
          break;
      }
    };

    const onPointerMove = () => {
      document.body.setAttribute('data-input-mode', 'pointer');
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousemove', onPointerMove);
    };
  }, [dispatchRemote]);

  const value = useMemo<FocusActionsValue>(
    () => ({
      store,
      registerNode,
      setFocus,
      clearFocus,
      pushScope,
      popScope,
      replaceScope,
      dispatchRemote,
      setSystemCallbacks,
    }),
    [
      store,
      registerNode,
      setFocus,
      clearFocus,
      pushScope,
      popScope,
      replaceScope,
      dispatchRemote,
      setSystemCallbacks,
    ],
  );

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
};

export function useFocusActions() {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocusActions must be used within FocusProvider');
  return useMemo(
    () => ({
      registerNode: ctx.registerNode,
      setFocus: ctx.setFocus,
      clearFocus: ctx.clearFocus,
      pushScope: ctx.pushScope,
      popScope: ctx.popScope,
      replaceScope: ctx.replaceScope,
      dispatchRemote: ctx.dispatchRemote,
      setSystemCallbacks: ctx.setSystemCallbacks,
    }),
    [ctx],
  );
}

export function useIsFocusPrefix(scope: FocusScope, prefix: string): boolean {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useIsFocusPrefix must be used within FocusProvider');
  return useSyncExternalStore(
    ctx.store.subscribe,
    () => {
      const s = ctx.store.getSnapshot();
      return s.activeScope === scope && Boolean(s.focusedId && s.focusedId.startsWith(prefix));
    },
    () => false,
  );
}

export function useFocusManager() {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocusManager must be used within FocusProvider');
  const snap = useSyncExternalStore(
    ctx.store.subscribe,
    ctx.store.getSnapshot,
    ctx.store.getSnapshot,
  );
  return useMemo(
    () => ({
      activeScope: snap.activeScope,
      focusedId: snap.focusedId,
      pressedId: snap.pressedId,
      lastDirection: snap.lastDirection,
      registerNode: ctx.registerNode,
      setFocus: ctx.setFocus,
      clearFocus: ctx.clearFocus,
      pushScope: ctx.pushScope,
      popScope: ctx.popScope,
      replaceScope: ctx.replaceScope,
      dispatchRemote: ctx.dispatchRemote,
      setSystemCallbacks: ctx.setSystemCallbacks,
    }),
    [snap.activeScope, snap.focusedId, snap.pressedId, snap.lastDirection, ctx],
  );
}

export interface UseFocusableOptions {
  id: string;
  scope: FocusScope;
  group?: string;
  disabled?: boolean;
  selected?: boolean;
  receded?: boolean;
  onActivate?: () => void;
  onFocus?: () => void;
  nextUp?: string;
  nextDown?: string;
  nextLeft?: string;
  nextRight?: string;
}

export function useFocusable<T extends HTMLElement = HTMLDivElement>(
  options: UseFocusableOptions,
) {
  const {
    id,
    scope,
    group,
    disabled = false,
    selected = false,
    receded = false,
    onActivate,
    onFocus,
    nextUp,
    nextDown,
    nextLeft,
    nextRight,
  } = options;

  const ref = useRef<T | null>(null);
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocusable must be used within FocusProvider');
  const { store, registerNode, setFocus, clearFocus } = ctx;

  const onActivateRef = useRef(onActivate);
  onActivateRef.current = onActivate;
  const onFocusRef = useRef(onFocus);
  onFocusRef.current = onFocus;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return registerNode({
      id,
      scope,
      group,
      element: el,
      disabled,
      onActivate: () => onActivateRef.current?.(),
      onFocus: () => onFocusRef.current?.(),
      nextUp,
      nextDown,
      nextLeft,
      nextRight,
    });
  }, [id, scope, group, disabled, nextUp, nextDown, nextLeft, nextRight, registerNode]);

  // Subscribe only to this element's own focus/pressed bitmask so pointer
  // movement across 100+ cards only re-renders the two affected elements.
  const stateKey = useSyncExternalStore(
    store.subscribe,
    () => {
      const s = store.getSnapshot();
      const inScope = s.activeScope === scope;
      const focused = inScope && s.focusedId === id ? 1 : 0;
      const pressed = inScope && s.pressedId === id ? 1 : 0;
      return `${focused}:${pressed}`;
    },
    () => '0:0',
  );

  const isFocused = stateKey.charCodeAt(0) === 49; // '1'
  const isPressed = stateKey.charCodeAt(2) === 49; // '1'

  let focusState: FocusState = 'default';
  if (receded) focusState = 'receded';
  else if (isPressed) focusState = 'pressed';
  else if (isFocused) focusState = 'focused';
  else if (selected) focusState = 'selected';

  const handleMouseEnter = useCallback(() => {
    if (disabled) return;
    if (store.getSnapshot().activeScope === scope) {
      setFocus(id);
    }
  }, [disabled, id, scope, setFocus, store]);

  const handleMouseLeave = useCallback(() => {
    if (document.body.getAttribute('data-input-mode') === 'remote') return;
    const s = store.getSnapshot();
    if (s.activeScope === scope && s.focusedId === id) {
      clearFocus();
    }
  }, [clearFocus, id, scope, store]);

  const handleClick = useCallback(() => {
    if (disabled) return;
    if (store.getSnapshot().activeScope === scope) {
      setFocus(id);
      onActivateRef.current?.();
    }
  }, [disabled, id, scope, setFocus, store]);

  return {
    ref,
    isFocused,
    focusState,
    focusProps: {
      ref,
      tabIndex: isFocused ? 0 : -1,
      'data-focus-id': id,
      'data-focus-state': focusState,
      'data-selected': selected ? 'true' : 'false',
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
      onClick: handleClick,
    },
  };
}
