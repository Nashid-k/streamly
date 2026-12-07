import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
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

interface FocusContextValue {
  activeScope: FocusScope;
  focusedId: string | null;
  pressedId: string | null;
  lastDirection: Direction | null;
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

const FocusContext = createContext<FocusContextValue | null>(null);

export const FocusProvider: React.FC<{
  children: React.ReactNode;
  initialScope?: FocusScope;
}> = ({ children, initialScope = 'home' }) => {
  const nodesRef = useRef<Map<string, FocusNodeRegistration>>(new Map());
  const [scopeStack, setScopeStack] = useState<ScopeEntry[]>([
    { scope: initialScope, focusedId: null },
  ]);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [lastDirection, setLastDirection] = useState<Direction | null>(null);
  const systemCallbacksRef = useRef<SystemRemoteCallbacks>({});

  const currentEntry = scopeStack[scopeStack.length - 1];
  const activeScope = currentEntry.scope;
  const focusedId = currentEntry.focusedId;

  const setSystemCallbacks = useCallback((callbacks: SystemRemoteCallbacks) => {
    systemCallbacksRef.current = callbacks;
  }, []);

  const setFocus = useCallback((id: string) => {
    setScopeStack((prev) => {
      const top = prev[prev.length - 1];
      if (!top || top.focusedId === id) return prev;
      const next = [...prev];
      next[next.length - 1] = { ...top, focusedId: id };
      return next;
    });
    const node = nodesRef.current.get(id);
    if (node?.onFocus) {
      node.onFocus();
    }
  }, []);

  const clearFocus = useCallback(() => {
    setScopeStack((prev) => {
      const top = prev[prev.length - 1];
      if (!top || top.focusedId === null) return prev;
      const next = [...prev];
      next[next.length - 1] = { ...top, focusedId: null };
      return next;
    });
  }, []);

  const pushScope = useCallback((scope: FocusScope, initialFocusId?: string) => {
    setScopeStack((prev) => [...prev, { scope, focusedId: initialFocusId ?? null }]);
  }, []);

  const popScope = useCallback(() => {
    setScopeStack((prev) => {
      if (prev.length <= 1) return prev;
      return prev.slice(0, -1);
    });
  }, []);

  const replaceScope = useCallback((scope: FocusScope, initialFocusId?: string) => {
    setScopeStack((prev) => {
      const next = [...prev];
      next[next.length - 1] = { scope, focusedId: initialFocusId ?? null };
      return next;
    });
  }, []);

  const registerNode = useCallback((node: FocusNodeRegistration) => {
    nodesRef.current.set(node.id, node);
    return () => {
      nodesRef.current.delete(node.id);
    };
  }, []);

  // Ensure active scope points to an existing node when nodes mount or unmount
  useEffect(() => {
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
  }, [activeScope, focusedId, setFocus]);

  const moveFocus = useCallback(
    (dir: Direction) => {
      setLastDirection(dir);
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
        (n) => n.scope === activeScope && !n.disabled && n.id !== focusedId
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
    [activeScope, focusedId, setFocus]
  );

  const activateFocused = useCallback(() => {
    if (!focusedId) return;
    const node = nodesRef.current.get(focusedId);
    if (!node || node.disabled) return;
    setPressedId(focusedId);
    window.setTimeout(() => {
      setPressedId((cur) => (cur === focusedId ? null : cur));
      node.onActivate?.();
    }, 110);
  }, [focusedId]);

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
          if (!handled && scopeStack.length > 1) {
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
    [activateFocused, moveFocus, popScope, scopeStack.length]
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

  const value = useMemo<FocusContextValue>(
    () => ({
      activeScope,
      focusedId,
      pressedId,
      lastDirection,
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
      activeScope,
      focusedId,
      pressedId,
      lastDirection,
      registerNode,
      setFocus,
      clearFocus,
      pushScope,
      popScope,
      replaceScope,
      dispatchRemote,
      setSystemCallbacks,
    ]
  );

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
};

export function useFocusManager() {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocusManager must be used within FocusProvider');
  return ctx;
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
  options: UseFocusableOptions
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
  const {
    activeScope,
    focusedId,
    pressedId,
    registerNode,
    setFocus,
    clearFocus,
  } = useFocusManager();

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

  const isFocused = activeScope === scope && focusedId === id;
  const isPressed = activeScope === scope && pressedId === id;

  let focusState: FocusState = 'default';
  if (receded) focusState = 'receded';
  else if (isPressed) focusState = 'pressed';
  else if (isFocused) focusState = 'focused';
  else if (selected) focusState = 'selected';

  const handleMouseEnter = useCallback(() => {
    if (activeScope === scope && !disabled) {
      setFocus(id);
    }
  }, [activeScope, disabled, id, scope, setFocus]);

  const handleMouseLeave = useCallback(() => {
    if (
      document.body.getAttribute('data-input-mode') !== 'remote' &&
      activeScope === scope &&
      focusedId === id
    ) {
      clearFocus();
    }
  }, [activeScope, clearFocus, focusedId, id, scope]);

  const handleClick = useCallback(() => {
    if (activeScope === scope && !disabled) {
      setFocus(id);
      onActivateRef.current?.();
    }
  }, [activeScope, disabled, id, scope, setFocus]);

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
