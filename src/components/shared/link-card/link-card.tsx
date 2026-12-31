import { Card, CardDescription, CardTitle } from "@fradelli/ui/card";
import Link from "next/link";

import { EditableText } from "@/components/shared/editable-text/editable-text";
import { linkCardStyles } from "./link-card.styles";
import type { LinkCardProps } from "./link-card.types";

/** A card that opens a page, such as a plan or a workout of a plan; the whole card is the link. */
export function LinkCard({
  href,
  onOpen,
  handle,
  title,
  editTitle,
  titleExtras,
  marker,
  description,
  menu,
}: LinkCardProps) {
  function renderLink(text: string | null) {
    return (
      <Link
        href={href}
        onClick={onOpen}
        className={text ? linkCardStyles.link : `${linkCardStyles.link} ${linkCardStyles.muted}`}
      >
        {text ?? editTitle?.placeholder}
      </Link>
    );
  }

  return (
    <Card surface="solid" size="sm" className={linkCardStyles.root}>
      <div className={linkCardStyles.row}>
        {handle}
        {marker}
        <div className={linkCardStyles.content}>
          <CardTitle className={linkCardStyles.heading}>
            {editTitle ? (
              <EditableText value={title} {...editTitle}>
                {renderLink}
              </EditableText>
            ) : (
              renderLink(title)
            )}
            {titleExtras ? <span className={linkCardStyles.extras}>{titleExtras}</span> : null}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {menu ? <div className={linkCardStyles.menu}>{menu}</div> : null}
      </div>
    </Card>
  );
}
