import { pageHeaderStyles } from "./page-header.styles";
import type { PageHeaderProps, PageTitleProps } from "./page-header.types";

/** The top of a content page: way back, marker, title, description, and page actions. */
export function PageHeader({
  back,
  marker,
  title,
  titleExtras,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <header className={pageHeaderStyles.root}>
      {back}
      <div className={pageHeaderStyles.body}>
        {marker}
        <div className={pageHeaderStyles.content}>
          <div className={pageHeaderStyles.heading}>
            {title}
            {titleExtras}
          </div>
          {description ? <p className={pageHeaderStyles.description}>{description}</p> : null}
        </div>
        {actions ? <div className={pageHeaderStyles.actions}>{actions}</div> : null}
      </div>
    </header>
  );
}

/** The page title, in the page title size; its `id` names the page region. */
export function PageTitle({ id, children }: PageTitleProps) {
  return (
    <h1 id={id} className={pageHeaderStyles.title}>
      {children}
    </h1>
  );
}
