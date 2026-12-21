import { forwardRef, useRef } from "react";

const SLIDE_PX = 40; // how far off the button a finger may lift and still count
const STRAY_MS = 1000; // a click this soon after a press on another button came from that press

let lastPressAt = -Infinity; // the latest press on any KidButton

/**
 * A button young children can press. Use onPress instead of onClick.
 *   on="down"  acts the moment it's touched (default)
 *   on="up"    acts on lift, even if the finger slid a little; use it when the press plays sound
 *   bounceMs   ignores a second press this soon after the first
 *   as="div"   for a tappable card that can't be a <button>; give it role, tabIndex, and onKeyDown
 */
const KidButton = forwardRef(function KidButton(
  { onPress, on = "down", bounceMs = 120, as: Tag = "button", disabled = false, style, children, ...rest }, ref) {
  const pressed = useRef(false); // the next click belongs to a press already handled
  const last = useRef(-Infinity);

  const fire = () => {
    const now = performance.now();
    if (disabled || now - last.current < bounceMs) return;
    last.current = now;
    onPress();
  };
  const rightClick = (e) => e.pointerType === "mouse" && e.button !== 0;

  return (
    <Tag
      ref={ref}
      type={Tag === "button" ? "button" : undefined}
      {...rest}
      aria-disabled={disabled || undefined}
      style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", ...style }}
      onPointerDown={(e) => {
        if (rightClick(e)) return;
        pressed.current = true;
        lastPressAt = performance.now();
        if (on === "down") fire();
      }}
      onPointerUp={(e) => {
        if (on !== "up" || rightClick(e) || !pressed.current) return;
        const r = e.currentTarget.getBoundingClientRect();
        const near = e.clientX > r.left - SLIDE_PX && e.clientX < r.right + SLIDE_PX
          && e.clientY > r.top - SLIDE_PX && e.clientY < r.bottom + SLIDE_PX;
        if (near) fire();
      }}
      onPointerCancel={() => { pressed.current = false; }}
      onClick={(e) => {
        // Keyboards and screen readers send a click with no press (detail 0).
        const alreadyHandled = pressed.current && e.detail !== 0;
        // If the page moved under a finger, the lift clicks whatever button is there now.
        // That click belongs to the press on the other button, so it doesn't count here.
        const stray = !pressed.current && e.detail !== 0 && performance.now() - lastPressAt < STRAY_MS;
        pressed.current = false;
        if (!alreadyHandled && !stray) fire();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </Tag>
  );
});

export default KidButton;
