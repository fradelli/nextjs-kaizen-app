"use client";

import { Alert, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { Checkbox } from "@fradelli/ui/checkbox";
import { PendingButton } from "@fradelli/ui/pending-button";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { PageHeader, PageTitle } from "@/components/shared/page-header/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { standardNutritionMeals } from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import { NutritionDayTypeCard } from "./components/nutrition-day-type-card/nutrition-day-type-card";
import { NutritionMealCard } from "./components/nutrition-meal-card/nutrition-meal-card";
import {
  NutritionTextField,
  nutritionFieldId,
} from "./components/nutrition-text-field/nutrition-text-field";
import type {
  DraftErrors,
  DraftMeal,
  NutritionPlanDraft,
  NutritionPlanEditorProps,
} from "./nutrition-plan-editor.types";
import {
  addStandardMeal,
  checkDraft,
  emptyDayType,
  issuesToErrors,
  move,
  newKey,
  toComposition,
  toDraft,
} from "./nutrition-plan-editor.utils";

type Confirm = Readonly<{
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}>;
type Problem = "conflict" | "incomplete_active" | "invalid" | "failed" | "key_reused" | null;

const standardIds = new Set<string>(standardNutritionMeals.map((meal) => meal.id));

/**
 * The whole plan on one page: name, day types, then meals and their options. The plan is saved
 * at once; a newer version, an invalid field, or an active plan left incomplete keeps what was
 * typed on screen.
 */
export function NutritionPlanEditor({ plan, save }: NutritionPlanEditorProps) {
  const t = useTranslations("nutritionPlans");
  const router = useRouter();
  const initial = useMemo(() => toDraft(plan?.composition ?? null), [plan]);
  const [draft, setDraft] = useState<NutritionPlanDraft>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [planId] = useState(() => plan?.planId ?? crypto.randomUUID());
  const [revision, setRevision] = useState<number | null>(plan?.revision ?? null);
  const [attempt, setAttempt] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<DraftErrors>({});
  const [problem, setProblem] = useState<Problem>(null);
  const [pending, setPending] = useState(false);
  const [openMeal, setOpenMeal] = useState<string | null>(initial.meals[0]?.key ?? null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const problemRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(draft) !== saved;
  const listHref = "/programs/nutrition";

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (next: NutritionPlanDraft) => {
    setDraft(next);
    if (problem === "invalid" && Object.keys(checkDraft(next)).length === 0) setProblem(null);
    // A changed plan is a new save attempt.
    setAttempt(crypto.randomUUID());
  };
  type MessageKey = Parameters<typeof t>[0];
  const error = (key: string) => (errors[key] ? t(errors[key] as MessageKey) : null);
  const mealName = (meal: DraftMeal) =>
    standardIds.has(meal.id) &&
    meal.label === standardNutritionMeals.find((m) => m.id === meal.id)?.label
      ? t(`standardMeals.${meal.id}` as MessageKey)
      : meal.label;

  const leave = (href: string) => {
    if (!dirty) return router.push(href);
    setConfirm({
      title: t("leaveTitle"),
      description: t("leaveDescription"),
      confirmLabel: t("leave"),
      cancelLabel: t("keepEditing"),
      onConfirm: () => {
        setSaved(JSON.stringify(draft));
        router.push(href);
      },
    });
  };

  const removeMeal = (index: number) => {
    const meal = draft.meals[index]!;
    const used = draft.dayTypes.filter((dayType) => dayType.mealIds.includes(meal.id));
    setConfirm({
      title: t("removeTitle", { name: mealName(meal) }),
      description: used.length
        ? t("removeMealUsed", {
            dayTypes: used.map((dayType) => dayType.label.trim() || t("newDayType")).join(", "),
          })
        : t("removeUnsaved"),
      confirmLabel: t("removeLabel"),
      onConfirm: () =>
        change({
          ...draft,
          meals: draft.meals.filter((_, at) => at !== index),
          dayTypes: draft.dayTypes.map((dayType) => ({
            ...dayType,
            mealIds: dayType.mealIds.filter((id) => id !== meal.id),
          })),
        }),
    });
  };

  const focusFirst = (found: DraftErrors) => {
    const first = Object.keys(found)[0];
    if (!first) return;
    // Open the meal that holds the error, then focus its field.
    const owner = draft.meals.find(
      (meal) =>
        first.startsWith(`${meal.id}:`) || meal.options.some((o) => first.startsWith(`${o.id}:`)),
    );
    if (owner) setOpenMeal(owner.key);
    requestAnimationFrame(() => document.getElementById(nutritionFieldId(first))?.focus());
  };

  const submit = async (expectedRevision: number | null, key: string) => {
    const found = checkDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setProblem("invalid");
      focusFirst(found);
      return;
    }
    setPending(true);
    setProblem(null);
    try {
      const result = await save({
        planId,
        expectedRevision,
        idempotencyKey: key,
        composition: toComposition(draft),
      });
      if (result.status === "saved") {
        setSaved(JSON.stringify(draft));
        setRevision(result.revision);
        router.push(`${listHref}/${encodeURIComponent(result.planVersionId)}`);
        router.refresh();
        return;
      }
      if (result.status === "invalid") {
        const fromServer = issuesToErrors(result.issues);
        setErrors(fromServer);
        setProblem("invalid");
        focusFirst(fromServer);
        return;
      }
      setProblem(
        result.status === "not_found" ? "failed" : (result.status as Exclude<Problem, null>),
      );
      if (result.status === "conflict") conflictRevision.current = result.currentRevision;
      requestAnimationFrame(() => problemRef.current?.focus());
    } catch {
      setProblem("failed");
      requestAnimationFrame(() => problemRef.current?.focus());
    } finally {
      setPending(false);
    }
  };
  const conflictRevision = useRef<number | null>(null);

  const title = plan ? t("editorEditTitle") : t("editorNewTitle");
  const problemMessage: Record<Exclude<Problem, null | "conflict">, string> = {
    invalid: t("invalid"),
    incomplete_active: t("incompleteActive"),
    failed: t("actionFailed"),
    key_reused: t("keyReused"),
  };

  return (
    <PageLayout aria-labelledby="nutrition-plan-editor-title">
      <PageHeader
        back={
          <BackButton
            href={listHref}
            label={t("backToPlans")}
            onClick={(event) => {
              event.preventDefault();
              leave(listHref);
            }}
          />
        }
        title={<PageTitle id="nutrition-plan-editor-title">{title}</PageTitle>}
        titleExtras={plan?.active ? <Badge variant="success">{t("active")}</Badge> : null}
        description={plan ? (plan.imported ? t("importedEditing") : t("written")) : undefined}
      />
      <form
        noValidate
        className="flex flex-col gap-4 pb-24"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(revision, attempt);
        }}
      >
        {problem === "conflict" ? (
          <Alert ref={problemRef} tabIndex={-1} role="alert">
            <AlertTitle>{t("conflictTitle")}</AlertTitle>
            <AlertDescription className="flex flex-col gap-2">
              <p>{t("conflictDescription")}</p>
              <div className="flex flex-wrap gap-2">
                {plan ? (
                  <Button variant="outline" asChild>
                    <a
                      href={`${listHref}/${encodeURIComponent(plan.planVersionId)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("seeNewer")}
                    </a>
                  </Button>
                ) : null}
                <Button
                  type="button"
                  tone="general"
                  onClick={() => {
                    const latest = conflictRevision.current;
                    setRevision(latest);
                    const key = newKey();
                    setAttempt(key);
                    void submit(latest, key);
                  }}
                >
                  {t("keepMine")}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : problem ? (
          <Alert ref={problemRef} tabIndex={-1} role="alert" variant="destructive">
            <AlertDescription>{problemMessage[problem]}</AlertDescription>
          </Alert>
        ) : null}
        {plan?.active ? (
          <p className="fd-text-interface text-muted-foreground">{t("activeNotice")}</p>
        ) : null}
        <NutritionTextField
          fieldKey="plan:name"
          label={t("planName")}
          value={draft.name}
          maxLength={80}
          error={error("plan:name")}
          onChange={(name) => change({ ...draft, name })}
        />

        <section aria-labelledby="nutrition-day-types" className="flex flex-col gap-3">
          <h2 id="nutrition-day-types" className="fd-text-title">
            {t("dayTypes")}
          </h2>
          {draft.dayTypes.map((dayType, index) => (
            <NutritionDayTypeCard
              key={dayType.key}
              dayType={dayType}
              index={index}
              count={draft.dayTypes.length}
              meals={draft.meals}
              mealName={mealName}
              error={error}
              onChange={(changed) =>
                change({
                  ...draft,
                  dayTypes: draft.dayTypes.map((entry, at) => (at === index ? changed : entry)),
                })
              }
              onMove={(offset) =>
                change({ ...draft, dayTypes: move(draft.dayTypes, index, offset) })
              }
              onRemove={() =>
                setConfirm({
                  title: t("removeTitle", { name: dayType.label.trim() || t("newDayType") }),
                  description: t("removeUnsaved"),
                  confirmLabel: t("removeLabel"),
                  onConfirm: () =>
                    change({ ...draft, dayTypes: draft.dayTypes.filter((_, at) => at !== index) }),
                })
              }
            />
          ))}
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => change({ ...draft, dayTypes: [...draft.dayTypes, emptyDayType()] })}
          >
            <Plus aria-hidden />
            {t("addDayType")}
          </Button>
        </section>

        <section aria-labelledby="nutrition-meals" className="flex flex-col gap-3">
          <h2 id="nutrition-meals" className="fd-text-title">
            {t("meals")}
          </h2>
          <Card>
            <CardHeader>
              <CardTitle>
                <h3>{t("mealsQuestion")}</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-x-4 gap-y-2">
              {standardNutritionMeals.map((standard) => {
                const index = draft.meals.findIndex((meal) => meal.id === standard.id);
                return (
                  <label key={standard.id} className="flex min-h-11 items-center gap-2">
                    <Checkbox
                      aria-label={t(`standardMeals.${standard.id}`)}
                      checked={index >= 0}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          const meals = addStandardMeal(draft.meals, standard.id);
                          change({ ...draft, meals });
                          setOpenMeal(meals.find((meal) => meal.id === standard.id)?.key ?? null);
                        } else if (index >= 0) removeMeal(index);
                      }}
                    />
                    {t(`standardMeals.${standard.id}`)}
                  </label>
                );
              })}
            </CardContent>
          </Card>
          {draft.meals.map((meal, index) => (
            <NutritionMealCard
              key={meal.key}
              meal={meal}
              name={mealName(meal)}
              index={index}
              count={draft.meals.length}
              open={openMeal === meal.key}
              onToggleOpen={() => setOpenMeal(openMeal === meal.key ? null : meal.key)}
              error={error}
              onChange={(changed) =>
                change({
                  ...draft,
                  meals: draft.meals.map((entry, at) => (at === index ? changed : entry)),
                })
              }
              onMove={(offset) => change({ ...draft, meals: move(draft.meals, index, offset) })}
              onRemove={() => removeMeal(index)}
            />
          ))}
        </section>

        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-background py-3 max-md:bottom-(--kaizen-mobile-nav-height)">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => leave(listHref)}
          >
            {t("cancel")}
          </Button>
          <PendingButton type="submit" tone="start" pending={pending} pendingLabel={t("saving")}>
            {t("save")}
          </PendingButton>
        </div>
      </form>
      {confirm ? (
        <ConfirmDialog
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel}
          cancelLabel={confirm.cancelLabel ?? t("cancel")}
          tone="danger"
          onConfirm={() => {
            setConfirm(null);
            confirm.onConfirm?.();
          }}
          onClose={() => setConfirm(null)}
        />
      ) : null}
    </PageLayout>
  );
}
