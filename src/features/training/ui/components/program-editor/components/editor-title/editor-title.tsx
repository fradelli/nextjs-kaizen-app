"use client";

import { useTranslations } from "next-intl";

import { EditableText } from "@/components/shared/editable-text/editable-text";
import { PageTitle } from "@/components/shared/page-header/page-header";
import { pageHeaderStyles } from "@/components/shared/page-header/page-header.styles";
import type { EditorTitleProps } from "./editor-title.types";

/** The page title of a program or workout: the name with its pencil, kept in the working copy. */
export function EditorTitle({
  value,
  untitled,
  label,
  maxLength,
  locked,
  initiallyEditing,
  onChange,
}: EditorTitleProps) {
  const t = useTranslations("programEditor");
  if (locked) return <PageTitle id="program-editor-title">{value || untitled}</PageTitle>;
  return (
    <EditableText
      initiallyEditing={initiallyEditing}
      value={value || null}
      onSave={async (name) => {
        if (!name) return t("nameRequired");
        onChange(name);
        return null;
      }}
      label={label}
      editLabel={(name) => t("renameItem", { name: name ?? untitled })}
      placeholder={untitled}
      maxLength={maxLength}
      textClassName={pageHeaderStyles.title}
    >
      {(name) => <PageTitle id="program-editor-title">{name ?? untitled}</PageTitle>}
    </EditableText>
  );
}
