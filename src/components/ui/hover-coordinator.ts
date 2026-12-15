"use client";

import { useEffect } from "react";

export const HOVER_OPEN_EVENT = "sur:hover-open";

/**
 * Broadcasts that a hover popover, menu, or tooltip has opened so all other
 * active instances close immediately.
 */
export function notifyHoverOpen(instanceId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<string>(HOVER_OPEN_EVENT, { detail: instanceId }),
  );
}

/**
 * Subscribes to global hover-open events and invokes `onOtherOpen` whenever a
 * different instance opens.
 */
export function useHoverCloseOnOtherOpen(
  instanceId: string,
  onOtherOpen: () => void,
): void {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOtherOpen = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (customEvent.detail !== instanceId) {
        onOtherOpen();
      }
    };

    window.addEventListener(HOVER_OPEN_EVENT, handleOtherOpen);
    return () => {
      window.removeEventListener(HOVER_OPEN_EVENT, handleOtherOpen);
    };
  }, [instanceId, onOtherOpen]);
}
