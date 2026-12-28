import { useState, useEffect, useRef } from "react";
import { MotionFade } from "./MotionLeaf";
import { AlertTriangle } from "lucide-react";
import useDialogA11y from "../hooks/useDialogA11y";

/**
 * Reusable confirm dialog — replaces window.confirm().
 * Usage:
 *   const { confirmDialog, ConfirmDialogRenderer } = useConfirmDialog();
 *   // In JSX: <ConfirmDialogRenderer />
 *   // Trigger: await confirmDialog({ title, message, confirmLabel?, cancelLabel? })
 */
export function useConfirmDialog() {
  const [queue, setQueue] = useState([]);
  const queueRef = useRef(queue);
  const panelRef = useRef(null);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  const dialog = queue[0] || null;

  // Cleanup: resolve any pending dialog as false on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      queueRef.current.forEach((pending) => pending.resolve(false));
    };
  }, []);

  const confirmDialog = (opts) =>
    new Promise((resolve) => {
      // Queue requests instead of silently orphaning an earlier promise when
      // two destructive actions are triggered before the first is answered.
      setQueue((current) => [...current, { ...opts, resolve }]);
    });

  const handleConfirm = () => {
    queueRef.current[0]?.resolve(true);
    setQueue((current) => current.slice(1));
  };

  const handleCancel = () => {
    queueRef.current[0]?.resolve(false);
    setQueue((current) => current.slice(1));
  };

  // A destructive prompt is a modal: Escape cancels, Tab stays inside, the page
  // behind cannot scroll, and focus returns to the control that asked. This is
  // the shared contract, not one of the two hand-rolled copies that used to
  // drift apart. Deliberately called here rather than inside the renderer
  // below: that renderer is re-created on every render, so its effects remount.
  useDialogA11y(Boolean(dialog), panelRef, handleCancel, {
    initialFocus: () => panelRef.current?.querySelector("[data-dialog-initial]"),
  });

  function ConfirmDialogRenderer() {
    return (
      <>
        {dialog && (
          <MotionFade className="modal-overlay" onClick={handleCancel}>
            <div
              className="modal-container confirm-dialog-panel"
              onClick={(event) => event.stopPropagation()}
              ref={panelRef}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              aria-describedby="confirm-dialog-description"
              tabIndex={-1}
            >
              <div className="confirm-dialog-icon" aria-hidden="true">
                <AlertTriangle size={22} strokeWidth={2} />
              </div>

              <div className="confirm-dialog-copy">
                <h3 id="confirm-dialog-title" className="confirm-dialog-title">
                  {dialog.title || "Are you sure?"}
                </h3>
                <p id="confirm-dialog-description" className="confirm-dialog-message">
                  {dialog.message}
                </p>
              </div>

              <div className="confirm-dialog-actions">
                <button
                  type="button"
                  data-dialog-initial
                  className="confirm-dialog-btn confirm-dialog-btn--cancel"
                  onClick={handleCancel}
                >
                  {dialog.cancelLabel || "Cancel"}
                </button>
                <button
                  type="button"
                  className="confirm-dialog-btn confirm-dialog-btn--confirm"
                  onClick={handleConfirm}
                >
                  {dialog.confirmLabel || "Confirm"}
                </button>
              </div>
            </div>
          </MotionFade>
        )}
      </>
    );
  }

  return { confirmDialog, ConfirmDialogRenderer };
}
