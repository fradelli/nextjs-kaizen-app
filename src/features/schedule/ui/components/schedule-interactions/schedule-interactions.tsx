"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import {
  PointerSensor,
  PointerActivationConstraints,
  KeyboardSensor,
  Accessibility,
} from "@dnd-kit/dom";
import { useTranslations } from "next-intl";
import { toast } from "@fradelli/ui/toast";
import { useScheduleData, useSchedulePanel } from "../schedule-workspace/schedule-workspace";
import { useScheduleGesture } from "./hooks/use-schedule-gesture";
import {
  createSchedulePreview,
  intentCommand,
  minuteInstant,
  needsLinkedDecision,
} from "./schedule-interactions.utils";
import type { ScheduleIntent, SchedulePreviewStore } from "./schedule-interactions.types";
import { localParts } from "../../schedule-format";
import { ScheduleGestureConfirmation } from "./components/schedule-gesture-confirmation/schedule-gesture-confirmation";
import { ScheduleDragLabel } from "./components/schedule-drag-label/schedule-drag-label";
import { ScheduleGesturePreview } from "./components/schedule-gesture-preview/schedule-gesture-preview";

type Interaction = Pick<
  ReturnType<typeof useScheduleGesture>,
  "beginPointer" | "suppressClick" | "cancel" | "pressKey"
> & {
  store: SchedulePreviewStore;
  disabled: boolean;
  blockTitle: (intent: ScheduleIntent) => string;
};
const InteractionContext = createContext<Interaction | null>(null);
export const useScheduleInteraction = () => useContext(InteractionContext);
export function ScheduleInteractions({ children }: { children: ReactNode }) {
  const s = useScheduleData();
  const panel = useSchedulePanel();
  const t = useTranslations("schedule");
  const [store] = useState(createSchedulePreview);
  const [draft, setDraft] = useState<ScheduleIntent | null>(null);
  const focus = useRef<HTMLElement | null>(null);
  const { setEditor } = panel;
  const { saveMutation } = s;
  const propose = useCallback(
    (intent: ScheduleIntent) => {
      if (intent.error) {
        toast.add({ title: t(`errors.${intent.error}`), type: "error" });
        return;
      }
      focus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (intent.kind === "create") {
        const start = localParts(minuteInstant(intent.start));
        const end = localParts(minuteInstant(intent.end));
        setEditor({
          kind: "activity",
          date: start.date,
          start: start.time,
          end: end.time,
          endDate: end.date,
        });
      } else if (needsLinkedDecision(intent)) {
        store.set(intent);
        setDraft(intent);
      } else {
        // The preview stays on the destination until the server answers; failures report a toast.
        store.set(intent);
        void saveMutation(intentCommand(intent, "keep")).finally(() => {
          if (store.get() === intent) store.set(null);
          // Entering or leaving a block redraws the card; keyboard users keep their place.
          if (intent.activity)
            requestAnimationFrame(() => {
              if (document.activeElement === document.body)
                document
                  .querySelector<HTMLElement>(
                    `[data-schedule-activity="${intent.activity!.id}"] button`,
                  )
                  ?.focus({ preventScroll: true });
            });
        });
      }
    },
    [setEditor, saveMutation, store, t],
  );
  const disabled = s.pending || !!draft;
  const { beginPointer, pressKey, cancel, suppressClick, onDragStart, onDragMove, onDragEnd } =
    useScheduleGesture(s.range, disabled, store, propose);
  const { items: lists } = s.lists;
  const blockTitle = useCallback(
    (intent: ScheduleIntent) =>
      intent.todo
        ? (lists.find((list) => list.id === intent.todo!.listId)?.name ?? "")
        : t("activityTitle"),
    [lists, t],
  );
  // Stable for the context: the handler reads the latest gesture through refs.
  const latestPressKey = useRef(pressKey);
  useEffect(() => {
    latestPressKey.current = pressKey;
  });
  const pressKeyRef = useCallback<typeof pressKey>(
    (event, activity) => latestPressKey.current(event, activity),
    [],
  );
  const context = useMemo(
    () => ({
      beginPointer,
      pressKey: pressKeyRef,
      cancel,
      suppressClick,
      store,
      disabled,
      blockTitle,
    }),
    [beginPointer, pressKeyRef, cancel, suppressClick, store, disabled, blockTitle],
  );
  const sensors = useMemo(
    () => [
      PointerSensor.configure({
        activationConstraints: (event) =>
          event.pointerType === "touch"
            ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
            : [new PointerActivationConstraints.Distance({ value: 6 })],
        preventActivation: (event) =>
          !!(
            event.target instanceof Element &&
            event.target.closest(
              '[data-no-drag],input,select,textarea,[role="checkbox"],[role="dialog"]',
            )
          ),
      }),
      // Enter keeps opening the editor of the focused card or task.
      KeyboardSensor.configure({
        keyboardCodes: {
          start: ["Space"],
          cancel: ["Escape"],
          end: ["Space", "Enter", "Tab"],
          up: ["ArrowUp"],
          down: ["ArrowDown"],
          left: ["ArrowLeft"],
          right: ["ArrowRight"],
        },
      }),
    ],
    [],
  );
  const accessibility = useMemo(
    () =>
      Accessibility.configure({
        screenReaderInstructions: t("dragInstructions"),
        announcements: {
          dragstart: () => t("dragStarted"),
          dragend: (event: { canceled: boolean }) =>
            t(event.canceled ? "dragCanceled" : "dragEnded"),
        },
      }),
    [t],
  );
  const close = () => {
    if (s.pending) return;
    setDraft(null);
    store.set(null);
    requestAnimationFrame(() => focus.current?.focus({ preventScroll: true }));
  };
  return (
    <InteractionContext.Provider value={context}>
      <DragDropProvider
        sensors={sensors}
        plugins={(defaults) => [
          ...defaults.filter((plugin) => plugin !== Accessibility),
          accessibility,
        ]}
        onBeforeDragStart={(event) => {
          if (disabled) event.preventDefault();
        }}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
      >
        <ScheduleGesturePreview store={store} />
        {children}
        <DragOverlay dropAnimation={null}>
          <ScheduleDragLabel store={store} />
        </DragOverlay>
      </DragDropProvider>
      {draft && <ScheduleGestureConfirmation intent={draft} close={close} />}
    </InteractionContext.Provider>
  );
}
