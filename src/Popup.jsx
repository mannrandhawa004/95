import React, { useEffect, useRef } from 'react';

export default function Popup({ open, onDismiss, titleId, className, children }) {
  const dialogRef = useRef(null);
  const opener = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      if (opener.current instanceof HTMLElement && opener.current.isConnected) {
        opener.current.focus({ preventScroll: true });
      }
    }
  }, [open]);

  function dismissFromBackdrop(event) {
    if (event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
      onDismiss();
    }
  }

  function dismissFromKeyboard(event) {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    onDismiss();
  }

  return (
    <dialog ref={dialogRef} className={`popup ${className}`} aria-labelledby={titleId}
      onClick={dismissFromBackdrop} onKeyDown={dismissFromKeyboard}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}>
      {open && children}
    </dialog>
  );
}
