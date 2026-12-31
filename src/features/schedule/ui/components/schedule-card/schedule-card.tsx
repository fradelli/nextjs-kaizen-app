import type { ComponentProps, CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import { Button } from "@fradelli/ui/button";
import { Card, CardTitle } from "@fradelli/ui/card";
import { dragItemClassName } from "@fradelli/ui/drag-and-drop";
import { sideStripShare } from "../../schedule-layout";
import { scheduleCardColors } from "./schedule-card.utils";
import styles from "./schedule-card.module.css";

type ScheduleCardProps = Pick<ComponentProps<typeof Card>, "ref" | "inert" | "aria-hidden"> & {
  title: string;
  time?: string | null;
  colorKey: string | null;
  elapsed?: boolean;
  /** Control before the title, such as the checkbox of a task. */
  leading?: ReactNode;
  className?: string;
  /** Without it the card only shows its content. */
  onOpen?: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  handleRef?: Ref<HTMLButtonElement>;
  children?: ReactNode;
  "data-schedule-activity"?: string;
  "data-schedule-reservation"?: string;
  "data-schedule-preview"?: boolean;
  /** How a person holds the card. */
  "data-held"?: "pointer" | "keyboard";
};

/** Look of every item of the schedule. Its behavior belongs to the cards that compose it. */
export function ScheduleCard({
  title,
  time,
  colorKey,
  elapsed = false,
  leading,
  className = "",
  onOpen,
  onKeyDown,
  handleRef,
  children,
  ...card
}: ScheduleCardProps) {
  const content = (
    <>
      {time && <span className={styles.time}>{time}</span>}
      <CardTitle className={styles.title}>{title}</CardTitle>
    </>
  );
  return (
    <Card
      {...card}
      size="sm"
      surface="solid"
      className={`${styles.card} ${handleRef ? dragItemClassName : ""} ${className}`}
      style={
        {
          ...scheduleCardColors(colorKey),
          "--side-strip": `${sideStripShare * 100}%`,
        } as CSSProperties
      }
      data-elapsed={elapsed || undefined}
    >
      <div className="flex h-full min-w-0">
        {leading && <div className="pl-1 pt-1">{leading}</div>}
        {onOpen ? (
          <Button
            ref={handleRef}
            variant="ghost"
            className={styles.open}
            onClick={onOpen}
            onKeyDown={onKeyDown}
          >
            {content}
          </Button>
        ) : (
          <div className={styles.open}>{content}</div>
        )}
      </div>
      {children}
    </Card>
  );
}
