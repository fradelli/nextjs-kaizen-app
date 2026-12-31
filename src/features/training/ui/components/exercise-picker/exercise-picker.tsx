"use client";

import { Button } from "@fradelli/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@fradelli/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Skeleton } from "@fradelli/ui/skeleton";
import { ChevronDown, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { PageState } from "@/components/shared/page-state/page-state";
import type { CatalogOption, CatalogResult } from "@/features/training/application/catalog.types";
import {
  emptyExercisePickerPreferences,
  type ExercisePickerPreferences,
} from "@/features/training/application/exercise-picker-preferences";
import { useExercisePicker } from "../exercise-picker-provider/exercise-picker-provider";
import { ExercisePickerEnvironment } from "./components/exercise-picker-environment/exercise-picker-environment";
import { ExercisePickerFilters } from "./components/exercise-picker-filters/exercise-picker-filters";
import { ExercisePickerItem } from "./components/exercise-picker-item/exercise-picker-item";
import { exercisePickerStyles as styles } from "./exercise-picker.styles";
import type { ExercisePickerProps, PickerFilters, PickerTab } from "./exercise-picker.types";
import {
  buildSearch,
  NO_EQUIPMENT,
  noFilters,
  PAGE_SIZE,
  summarizeEquipment,
  toggleSelection,
  toggleValue,
} from "./exercise-picker.utils";

const titles = { add: "title", replace: "titleReplace", duplicate: "titleDuplicate" } as const;
const tabs: readonly PickerTab[] = ["all", "recent", "frequent", "favorites"];
const emptyResult: CatalogResult = {
  items: [],
  total: 0,
  equipment: [],
  groups: [],
  muscles: [],
  musclesByGroup: [],
  portions: [],
};

/**
 * The catalog on a screen of its own. One ordered selection survives changes of search, filter,
 * and tab; confirming hands it back once, and replacing takes a single choice.
 */
export function ExercisePicker({
  existingIds,
  mode = "add",
  initialGroup,
  onConfirm,
  onCancel,
}: ExercisePickerProps) {
  const t = useTranslations("exercisePicker");
  const { searchCatalog, readPreferences, changePreferences } = useExercisePicker();
  const single = mode !== "add";
  const [tab, setTab] = useState<PickerTab>("all");
  const [filters, setFilters] = useState<PickerFilters>(() =>
    initialGroup ? { ...noFilters, groups: [initialGroup] } : noFilters,
  );
  const [sheet, setSheet] = useState<"equipment" | "muscles" | null>(null);
  const [preferences, setPreferences] = useState<ExercisePickerPreferences>(
    emptyExercisePickerPreferences,
  );
  const [result, setResult] = useState<CatalogResult>(emptyResult);
  const [items, setItems] = useState<readonly CatalogOption[]>([]);
  const [selection, setSelection] = useState<readonly CatalogOption[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const latest = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const equipmentRef = useRef<HTMLButtonElement>(null);
  const musclesRef = useRef<HTMLButtonElement>(null);
  const existing = new Set(existingIds);

  useEffect(() => {
    let active = true;
    readPreferences().then(
      (value) => active && setPreferences(value),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [readPreferences]);

  const load = useCallback(
    async (offset: number) => {
      const request = ++latest.current;
      setLoading(true);
      try {
        const page = await searchCatalog(buildSearch(tab, filters, preferences, offset));
        if (request !== latest.current) return; // A newer query owns the screen.
        setResult(page);
        setItems((current) => (offset === 0 ? page.items : [...current, ...page.items]));
        setFailed(false);
      } catch {
        if (request === latest.current) setFailed(true);
      } finally {
        if (request === latest.current) setLoading(false);
      }
    },
    [searchCatalog, tab, filters, preferences],
  );

  useEffect(() => {
    const timer = setTimeout(() => void load(0), filters.query ? 200 : 0);
    return () => clearTimeout(timer);
  }, [load, filters.query]);

  const favorites = new Set(preferences.favorites);
  const toggleFavorite = (exerciseId: string) => {
    const favorite = !favorites.has(exerciseId);
    setPreferences((current) => ({
      ...current,
      favorites: toggleValue(current.favorites, exerciseId),
    }));
    changePreferences({ kind: "favorite", exerciseId, favorite }).then(setPreferences, () =>
      readPreferences().then(setPreferences, () => undefined),
    );
  };

  const leave = () => (selection.length ? setConfirmingCancel(true) : onCancel());
  const confirm = () => {
    if (!selection.length) return;
    changePreferences({
      kind: "used",
      exerciseIds: selection.map((item) => item.exerciseId),
    }).catch(() => undefined);
    onConfirm(selection);
  };

  const equipmentName = new Map(result.equipment.map((item) => [item.id, item.name]));
  const chosenEquipment = summarizeEquipment(filters.equipmentIds, result.equipment);
  // Equipment first, then everything the muscle panel chose.
  const chips = [
    ...chosenEquipment.whole.map(({ group, items: whole }) => ({
      key: `c:${group}`,
      name: t(`equipmentGroups.${group}`),
      without: {
        equipmentIds: filters.equipmentIds.filter((id) => !whole.some((item) => item.id === id)),
      },
    })),
    ...chosenEquipment.single.map((id) => ({
      key: `e:${id}`,
      name: id === NO_EQUIPMENT ? t("noEquipment") : (equipmentName.get(id) ?? id),
      without: { equipmentIds: toggleValue(filters.equipmentIds, id) },
    })),
    ...filters.groups.map((group) => ({
      key: `g:${group}`,
      name: group,
      without: { groups: toggleValue(filters.groups, group) },
    })),
    ...(["muscle", "portion", "role"] as const)
      .filter((field) => filters[field])
      .map((field) => ({
        key: field,
        name:
          field === "role"
            ? t(`roles.${filters.role as "principal"}`)
            : `${t(field)}: ${filters[field]}`,
        without: { [field]: "" },
      })),
  ];
  const remaining = result.total - items.length;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) leave();
      }}
    >
      <DialogContent
        showCloseButton={false}
        initialFocus={searchRef}
        // The workout moves focus to the exercise that came in, or back to where the person was.
        finalFocus={false}
        className={styles.screen}
      >
        <div className={`${styles.column} ${styles.top}`}>
          <div className={styles.heading}>
            <BackButton label={t("back")} onClick={leave} />
            <DialogTitle className={styles.title}>{t(titles[mode])}</DialogTitle>
          </div>
          <InputGroup>
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              ref={searchRef}
              type="search"
              value={filters.query}
              placeholder={t("searchPlaceholder")}
              aria-label={t("search")}
              maxLength={200}
              onChange={(event) => setFilters({ ...filters, query: event.currentTarget.value })}
            />
          </InputGroup>
          <div className={styles.filters}>
            <Button
              ref={equipmentRef}
              type="button"
              variant="outline"
              className={styles.filter}
              onClick={() => setSheet("equipment")}
            >
              <span className="truncate">
                {filters.equipmentIds.length
                  ? t("equipmentCount", { count: filters.equipmentIds.length })
                  : t("allEquipment")}
              </span>
              <ChevronDown aria-hidden />
            </Button>
            <Button
              ref={musclesRef}
              type="button"
              variant="outline"
              className={styles.filter}
              onClick={() => setSheet("muscles")}
            >
              <span className="truncate">
                {filters.groups.length
                  ? t("musclesCount", { count: filters.groups.length })
                  : t("allMuscles")}
              </span>
              <ChevronDown aria-hidden />
            </Button>
          </div>
          {chips.length ? (
            <ul className={styles.chips} aria-label={t("activeFilters")}>
              {chips.map((chip) => (
                <li key={chip.key}>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    aria-label={t("removeFilter", { name: chip.name })}
                    onClick={() => setFilters({ ...filters, ...chip.without })}
                  >
                    {chip.name}
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
              <li>
                {/* Clearing filters never clears the selection. */}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setFilters({
                      ...noFilters,
                      query: filters.query,
                      environmentId: filters.environmentId,
                      showAll: filters.showAll,
                    })
                  }
                >
                  {t("clear")}
                </Button>
              </li>
            </ul>
          ) : null}
          <div role="group" aria-label={t("tabsLabel")} className={styles.tabs}>
            {tabs.map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={tab === value ? "default" : "ghost"}
                tone="general"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
              >
                {t(`tab.${value}`)}
              </Button>
            ))}
          </div>
          <ExercisePickerEnvironment
            environments={preferences.environments}
            filters={filters}
            onFilters={setFilters}
            onChange={(change) => changePreferences(change).then(setPreferences)}
          />
          <p className={styles.status} role="status">
            {failed
              ? null
              : loading && !items.length
                ? t("loading")
                : t("count", { count: result.total })}
          </p>
        </div>

        <div className={styles.scroll}>
          <div className={styles.column}>
            {failed ? (
              <PageState
                titleId="exercise-picker-failed"
                title={t("failed")}
                actions={
                  <Button type="button" variant="outline" onClick={() => void load(0)}>
                    {t("retry")}
                  </Button>
                }
              />
            ) : loading && !items.length ? (
              <div className={styles.results} aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => (
                  <Skeleton key={index} className="h-14 w-full rounded-md" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <PageState
                titleId="exercise-picker-empty"
                title={t("emptyTitle")}
                description={t("empty")}
              />
            ) : (
              <ul className={styles.results} aria-label={t("results")} aria-busy={loading}>
                {items.map((option) => (
                  <ExercisePickerItem
                    key={option.exerciseId}
                    option={option}
                    equipment={[...new Set(option.configurations.flat())]
                      .map((id) => equipmentName.get(id))
                      .filter((name) => name !== undefined)}
                    order={selection.findIndex((item) => item.exerciseId === option.exerciseId) + 1}
                    single={single}
                    inWorkout={existing.has(option.exerciseId)}
                    favorite={favorites.has(option.exerciseId)}
                    onSelect={() =>
                      setSelection((current) => toggleSelection(current, option, single))
                    }
                    onFavorite={() => toggleFavorite(option.exerciseId)}
                  />
                ))}
                {remaining > 0 ? (
                  <li className="self-center">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading}
                      onClick={() => void load(items.length)}
                    >
                      {t("more", { count: Math.min(PAGE_SIZE, remaining) })}
                    </Button>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </div>

        <footer className={styles.bottom}>
          <div className={`${styles.column} ${styles.bottomRow}`}>
            <p role="status" className={styles.status}>
              {t("selectedCount", { count: selection.length })}
            </p>
            <Button type="button" tone="general" disabled={!selection.length} onClick={confirm}>
              {mode === "add" ? t("add", { count: selection.length }) : t(mode)}
            </Button>
          </div>
        </footer>

        {sheet ? (
          <ExercisePickerFilters
            sheet={sheet}
            filters={filters}
            result={result}
            restoreFocusRef={sheet === "equipment" ? equipmentRef : musclesRef}
            onApply={(next) => {
              setFilters(next);
              setSheet(null);
            }}
            onClose={() => setSheet(null)}
          />
        ) : null}
        {confirmingCancel ? (
          <ConfirmDialog
            title={t("discardTitle")}
            description={t("discardDescription", { count: selection.length })}
            confirmLabel={t("discard")}
            cancelLabel={t("keepSelecting")}
            tone="danger"
            onConfirm={onCancel}
            onClose={() => setConfirmingCancel(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
