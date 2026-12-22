// src/components/useMobileMenu.js
import { useEffect, useId, useRef, useState } from 'react';

/**
 * The header's mobile menu: a button that shows and hides a panel. It is a disclosure, not a
 * dialog: the page behind stays usable. Besides the button, it closes with Escape (the focus
 * goes back to the button), on a press outside, and when the focus moves on to something else.
 *
 * Spread `buttonProps` on the button and `panelProps` on the panel.
 */
export function useMobileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const close = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) return undefined;

    const isInside = (node) => buttonRef.current?.contains(node) || panelRef.current?.contains(node);
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (event) => {
      if (!isInside(event.target)) setIsOpen(false);
    };
    // focusin, not focusout: it only reports a focus that reached another element, so
    // switching to another window leaves the menu open.
    const onFocusIn = (event) => {
      if (!isInside(event.target)) setIsOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [isOpen]);

  return {
    isOpen,
    close,
    buttonProps: {
      ref: buttonRef,
      'aria-expanded': isOpen,
      'aria-controls': panelId,
      onClick: () => setIsOpen((open) => !open),
    },
    panelProps: { ref: panelRef, id: panelId, hidden: !isOpen },
  };
}
