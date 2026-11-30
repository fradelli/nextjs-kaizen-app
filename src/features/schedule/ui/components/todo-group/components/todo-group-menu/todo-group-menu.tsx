import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { ColorSwatch } from "@fradelli/ui/color-swatch";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@fradelli/ui/context-menu";
import type { TodoList } from "../../../../../application/todo-list-page";
import { scheduleColors } from "../../../../../domain/schedule-colors";
import { useScheduleWorkspace } from "../../../schedule-workspace/schedule-workspace.context";

const colors = [null, ...scheduleColors];

export function TodoGroupMenu({
  list,
  onRename,
  onDelete,
  finalFocus,
}: Pick<ComponentProps<typeof ContextMenuContent>, "finalFocus"> & {
  list: TodoList;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { submit } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  return (
    <ContextMenuContent finalFocus={finalFocus}>
      <ContextMenuItem onClick={onRename}>{t("renameGroup")}</ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger>{t("color")}</ContextMenuSubTrigger>
        <ContextMenuSubContent>
          {colors.map((colorKey) => (
            <ContextMenuItem
              key={colorKey ?? "neutral"}
              onClick={() =>
                submit(
                  {
                    kind: "update_list",
                    listId: list.id,
                    expectedRevision: list.revision,
                    name: list.name,
                    colorKey,
                  },
                  false,
                )
              }
            >
              <ColorSwatch color={colorKey ?? "neutral"} />
              {colorKey ? t(`colors.${colorKey}`) : t("neutral")}
            </ContextMenuItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      {list.systemKey !== "inbox" && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem variant="destructive" onClick={onDelete}>
            {t("delete")}
          </ContextMenuItem>
        </>
      )}
    </ContextMenuContent>
  );
}
