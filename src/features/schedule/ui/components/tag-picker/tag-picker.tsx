"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Pencil, Plus } from "lucide-react";
import { Button } from "@fradelli/ui/button";
import { ColorSwatch } from "@fradelli/ui/color-swatch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import { isScheduleColor } from "../../../domain/schedule-colors";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import { TagEditor } from "../tag-editor/tag-editor";

const swatch = (color: string | null | undefined) => (isScheduleColor(color) ? color : "neutral");

/** Optional tag of an activity. Creating or editing a tag keeps the activity form as it is. */
export function TagPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (tagId: string | null) => void;
}) {
  const workspace = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const [form, setForm] = useState<"create" | "edit" | null>(null);
  const opensForm = useRef(false);
  const selected = workspace.tags.find((tag) => tag.id === value);
  return (
    <div className="mb-3 flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                aria-label={selected ? t("tagNamed", { name: selected.name }) : undefined}
                className="min-w-0 flex-1 justify-start"
              />
            }
          >
            {selected ? (
              <>
                <ColorSwatch color={swatch(selected.colorKey)} />
                <span className="truncate">{selected.name}</span>
              </>
            ) : (
              <span className="text-muted-foreground">{t("addTag")}</span>
            )}
            <ChevronDown aria-hidden="true" className="ml-auto size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            finalFocus={() => {
              const keepFormFocus = opensForm.current;
              opensForm.current = false;
              return !keepFormFocus;
            }}
          >
            {workspace.tags.length > 0 && (
              <>
                <DropdownMenuRadioGroup
                  value={value ?? ""}
                  onValueChange={(next) => {
                    setForm(null);
                    onChange(String(next));
                  }}
                >
                  {workspace.tags.map((tag) => (
                    <DropdownMenuRadioItem key={tag.id} value={tag.id} closeOnClick>
                      <ColorSwatch color={swatch(tag.colorKey)} />
                      {tag.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
              </>
            )}
            {selected && (
              <DropdownMenuItem
                onClick={() => {
                  setForm(null);
                  onChange(null);
                }}
              >
                {t("removeTag")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() => {
                opensForm.current = true;
                setForm("create");
              }}
            >
              <Plus aria-hidden="true" />
              {t("newTag")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {selected && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("editTag", { name: selected.name })}
            onClick={() => setForm("edit")}
          >
            <Pencil aria-hidden="true" />
          </Button>
        )}
      </div>
      {form && (
        <TagEditor
          key={form}
          tag={form === "edit" ? selected : undefined}
          close={() => setForm(null)}
          saved={(tagId) => {
            setForm(null);
            onChange(tagId);
          }}
        />
      )}
    </div>
  );
}
