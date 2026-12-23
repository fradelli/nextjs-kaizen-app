"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type PointerEvent } from "react";

import type { NutritionOptionCarouselProps } from "./nutrition-option-carousel.types";

// A mouse drag this long moves one card, so a wide card needs no long drag.
const dragToMove = 60;
// A mouse drag never starts on a control, so text in fields can still be selected.
const controls = "input, textarea, select, button, a, label, [role=switch], [role=checkbox]";

/**
 * The option cards of a meal side by side, with part of the next one showing. They move by touch,
 * mouse drag, wheel, and the arrow keys on the focused carousel; the design system has no
 * carousel, so this uses native scroll snapping.
 */
export function NutritionOptionCarousel({
  label,
  current,
  onCurrentChange,
  slides,
}: NutritionOptionCarouselProps) {
  const t = useTranslations("nutrition");
  const track = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only a gesture chooses an option; layout changes, such as a dialog opening, do not.
  const lastGesture = useRef(0);
  const drag = useRef<{ x: number; left: number; id: number } | null>(null);
  const total = slides.length;

  const step = () => {
    const element = track.current;
    const first = element?.children[0] as HTMLElement | undefined;
    const second = element?.children[1] as HTMLElement | undefined;
    return first && second ? second.offsetLeft - first.offsetLeft : 0;
  };
  const nearest = () => {
    const size = step();
    const element = track.current;
    if (!element || size === 0) return current;
    return Math.max(0, Math.min(total - 1, Math.round(element.scrollLeft / size)));
  };

  // Keeps the track on the option in state.
  useEffect(() => {
    const element = track.current;
    if (!element || drag.current) return;
    const left = current * step();
    if (Math.abs(element.scrollLeft - left) > 4) element.scrollTo({ left });
  }, [current]);
  useEffect(
    () => () => {
      if (settle.current) clearTimeout(settle.current);
    },
    [],
  );

  const onScroll = () => {
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const element = track.current;
      if (!element || drag.current) return;
      if (Date.now() - lastGesture.current > 1500) {
        const left = current * step();
        if (Math.abs(element.scrollLeft - left) > 4) element.scrollTo({ left });
        return;
      }
      const next = nearest();
      if (next !== current) onCurrentChange(next);
    }, 150);
  };

  const gesture = () => (lastGesture.current = Date.now());

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    gesture();
    const element = track.current;
    if (event.pointerType !== "mouse" || event.button !== 0 || !element) return;
    if ((event.target as Element).closest(controls)) return;
    drag.current = { x: event.clientX, left: element.scrollLeft, id: event.pointerId };
    element.setPointerCapture(event.pointerId);
    element.style.scrollSnapType = "none";
    element.style.scrollBehavior = "auto";
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const element = track.current;
    if (!drag.current || !element) return;
    gesture();
    element.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
  };
  const endDrag = () => {
    const element = track.current;
    if (!drag.current || !element) return;
    element.releasePointerCapture(drag.current.id);
    const moved = element.scrollLeft - drag.current.left;
    drag.current = null;
    const settled = nearest();
    const next =
      settled === current && Math.abs(moved) >= dragToMove
        ? Math.max(0, Math.min(total - 1, current + Math.sign(moved)))
        : settled;
    element.style.scrollSnapType = "";
    element.style.scrollBehavior = "";
    element.scrollTo({ left: next * step() });
    if (next !== current) onCurrentChange(next);
  };

  return (
    <div
      ref={track}
      role="region"
      aria-roledescription={t("carousel")}
      aria-label={label}
      tabIndex={0}
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain rounded-xl [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-safe:scroll-smooth"
      onScroll={onScroll}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onTouchStart={gesture}
      onWheel={gesture}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        const next = Math.max(0, Math.min(total - 1, current + offset));
        if (offset === 0 || next === current) return;
        event.preventDefault();
        onCurrentChange(next);
      }}
    >
      {slides.map((slide, index) => (
        <div
          // Slides are the meal's options in plan order; the order never changes.
          key={index}
          role="group"
          aria-roledescription={t("slide")}
          aria-label={t("optionOf", { current: index + 1, total })}
          // A card off to the side is visible as a hint but not reachable until it is on screen.
          inert={index !== current}
          className="w-[calc(100%-2.5rem)] shrink-0 snap-start"
        >
          {slide}
        </div>
      ))}
    </div>
  );
}
