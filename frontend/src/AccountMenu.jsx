import { useEffect, useRef, useState } from "react";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconChevronUp,
  IconLogOut,
  IconMonitorOff,
} from "./Icons";
import { IconSwap } from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

export default function AccountMenu({
  user,
  isGuest = false,
  variant = "dashboard", // "dashboard" | "editor"
  hasUnsavedChanges = false,
  autosave = true,
  onSaveBeforeLogout,
  onLogout,
  onLogoutAll,
}) {
  const [open, setOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(null); // null | "logout" | "logout-all" | "saving"
  const [pendingAction, setPendingAction] = useState(null); // null | "logout" | "logout-all" (when manual unsaved prompt active)
  const [menuError, setMenuError] = useState("");
  const [popoverShiftX, setPopoverShiftX] = useState(0);
  const containerRef = useRef(null);
  const popoverRef = useRef(null);

  const { mounted, stateClass } = useAnimatedPresence(open, "--dropdown-close-dur", 150);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setPendingAction(null);
        setMenuError("");
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setOpen(false);
        setPendingAction(null);
        setMenuError("");
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Keep dropdown strictly inside narrow mobile viewports
  useEffect(() => {
    if (!open) return;
    function updateClamp() {
      const container = containerRef.current;
      const el = popoverRef.current;
      if (!container || !el) return;
      const triggerRect = container.getBoundingClientRect();
      const popW = el.offsetWidth;
      const vw = window.innerWidth;
      const pad = 12;
      const naturalLeft = triggerRect.right - popW;
      const naturalRight = triggerRect.right;
      let shift = 0;
      if (naturalLeft < pad) {
        shift = pad - naturalLeft;
      } else if (naturalRight > vw - pad) {
        shift = vw - pad - naturalRight;
      }
      setPopoverShiftX(Math.round(shift));
    }
    const raf = requestAnimationFrame(updateClamp);
    window.addEventListener("resize", updateClamp, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateClamp);
    };
  }, [open]);

  const displayEmail = isGuest ? "Guest sandbox" : user?.email || "Account";
  const initial = isGuest ? "G" : (user?.email || "U").charAt(0).toUpperCase();

  async function executeAction(action, saveFirst = false) {
    setMenuError("");
    if (saveFirst && onSaveBeforeLogout) {
      setBusyAction("saving");
      try {
        const ok = await onSaveBeforeLogout();
        if (ok === false) {
          setBusyAction(null);
          setMenuError("Save failed — please retry before signing out.");
          return;
        }
      } catch (err) {
        setBusyAction(null);
        setMenuError(err?.message || "Save failed — please retry.");
        return;
      }
    }

    setBusyAction(action);
    try {
      if (action === "logout-all" && onLogoutAll) {
        await onLogoutAll();
      } else if (onLogout) {
        await onLogout();
      }
      setOpen(false);
      setPendingAction(null);
    } catch (err) {
      setMenuError(err?.message || "Action failed.");
    } finally {
      setBusyAction(null);
    }
  }

  function handleMenuAction(action) {
    if (busyAction) return;
    if (!isGuest && hasUnsavedChanges && onSaveBeforeLogout) {
      if (autosave) {
        executeAction(action, true);
      } else {
        setPendingAction(action);
      }
      return;
    }
    executeAction(action, false);
  }

  return (
    <div
      ref={containerRef}
      className={`account-menu-root account-menu--${variant}`.trim()}
    >
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setPendingAction(null);
          setMenuError("");
        }}
        className={`account-menu-trigger t-press ${open ? "is-open" : ""}`.trim()}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={isGuest ? "Guest sandbox menu" : `Account menu for ${displayEmail}`}
        title={displayEmail}
      >
        <span className="account-avatar" aria-hidden="true">
          {initial}
        </span>
        {variant === "dashboard" && (
          <span className="account-menu-email">{displayEmail}</span>
        )}
        <span className="account-menu-chevron" aria-hidden="true">
          <IconSwap
            state={open ? "b" : "a"}
            iconA={<IconChevronDown size={13} />}
            iconB={<IconChevronUp size={13} />}
          />
        </span>
      </button>

      {mounted && (
        <div
          ref={popoverRef}
          className={`account-menu-popover t-dropdown ${stateClass}`.trim()}
          style={popoverShiftX ? { marginRight: `${-popoverShiftX}px` } : undefined}
          data-origin="top-right"
          role="menu"
          aria-label="Account options"
        >
          <div className="account-menu-header">
            <span className="account-avatar account-avatar--lg" aria-hidden="true">
              {initial}
            </span>
            <div className="account-menu-identity">
              <span className="account-menu-name">{displayEmail}</span>
              <span className="account-menu-status">
                {isGuest ? "Local sandbox session" : "Cloud session active"}
              </span>
            </div>
          </div>

          {menuError && (
            <div className="account-menu-error" role="alert">
              {menuError}
            </div>
          )}

          {pendingAction ? (
            <div className="account-menu-unsaved">
              <div className="account-menu-unsaved-head">
                <IconAlertTriangle size={14} />
                <span>Unsaved changes in this story</span>
              </div>
              <p className="account-menu-unsaved-copy">
                Autosave is off. Save your latest graph changes before signing out?
              </p>
              <div className="account-menu-unsaved-actions">
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => executeAction(pendingAction, true)}
                  className="btn-primary btn-sm t-press"
                >
                  {busyAction === "saving" ? "Saving..." : "Save & sign out"}
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => executeAction(pendingAction, false)}
                  className="btn-danger btn-sm t-press"
                >
                  Discard & sign out
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => {
                    setPendingAction(null);
                    setMenuError("");
                  }}
                  className="btn-ghost btn-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="account-menu-items">
              <button
                type="button"
                role="menuitem"
                disabled={Boolean(busyAction)}
                onClick={() => handleMenuAction("logout")}
                className="account-menu-item t-press"
              >
                <IconLogOut size={15} />
                <span className="account-menu-item-text">
                  <span className="account-menu-item-label">
                    {busyAction === "saving"
                      ? "Saving & logging out..."
                      : busyAction === "logout"
                        ? "Logging out..."
                        : isGuest
                          ? "Exit guest sandbox"
                          : "Log out"}
                  </span>
                  {!isGuest && (
                    <span className="account-menu-item-hint">End session on this browser</span>
                  )}
                </span>
              </button>

              {!isGuest && (
                <>
                  <div className="account-menu-divider" aria-hidden="true" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleMenuAction("logout-all")}
                    className="account-menu-item account-menu-item--danger t-press"
                  >
                    <IconMonitorOff size={15} />
                    <span className="account-menu-item-text">
                      <span className="account-menu-item-label">
                        {busyAction === "logout-all"
                          ? "Revoking sessions..."
                          : "Sign out all devices"}
                      </span>
                      <span className="account-menu-item-hint">
                        Revoke every active session everywhere
                      </span>
                    </span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
