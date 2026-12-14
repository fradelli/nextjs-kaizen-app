import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@fradelli/ui/item";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { EditableText } from "@/components/shared/editable-text/editable-text";
import { trainingLinkCardStyles } from "./training-link-card.styles";
import type { TrainingLinkCardProps } from "./training-link-card.types";

/** A card that opens a page: plans in the plan list and workouts in a plan share it. */
export function TrainingLinkCard({
  href,
  title,
  editTitle,
  titleExtras,
  marker,
  markerTone = "accent",
  description,
}: TrainingLinkCardProps) {
  function renderLink(text: string | null) {
    return (
      <Link
        href={href}
        className={
          text
            ? trainingLinkCardStyles.link
            : `${trainingLinkCardStyles.link} ${trainingLinkCardStyles.muted}`
        }
      >
        {text ?? editTitle?.placeholder}
      </Link>
    );
  }

  return (
    <Item variant="outline" className={trainingLinkCardStyles.root}>
      <ItemMedia variant="icon" className={trainingLinkCardStyles.marker[markerTone]}>
        {marker}
      </ItemMedia>
      <ItemContent>
        <ItemTitle className={trainingLinkCardStyles.title}>
          {editTitle ? (
            <EditableText value={title} {...editTitle}>
              {renderLink}
            </EditableText>
          ) : (
            renderLink(title)
          )}
          {titleExtras ? (
            <span className={trainingLinkCardStyles.extras}>{titleExtras}</span>
          ) : null}
        </ItemTitle>
        <ItemDescription className={trainingLinkCardStyles.description}>
          {description}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <ChevronRight aria-hidden className={trainingLinkCardStyles.chevron} />
      </ItemActions>
    </Item>
  );
}
