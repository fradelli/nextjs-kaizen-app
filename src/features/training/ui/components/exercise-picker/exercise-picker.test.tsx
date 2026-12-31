import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import { emptyExercisePickerPreferences } from "../../../application/exercise-picker-preferences";
import { ExercisePickerProvider } from "../exercise-picker-provider/exercise-picker-provider";
import { ExercisePicker } from "./exercise-picker";

afterEach(cleanup);

const equipment = [
  { id: "halter", name: "Halter" },
  { id: "leg_press", name: "Leg press" },
  { id: "maquina_smith", name: "Máquina Smith" },
];

function setup(mode?: "add" | "replace" | "duplicate", initialGroup?: string) {
  const searchCatalog = vi.fn(async () => ({
    items: [],
    total: 0,
    equipment,
    groups: ["Ombros", "Peito"],
    muscles: ["Deltoide", "Peitoral maior"],
    musclesByGroup: [
      { group: "Ombros", muscles: ["Deltoide"] },
      { group: "Peito", muscles: ["Peitoral maior"] },
    ],
    portions: ["lateral"],
  }));
  const prefs = async () => emptyExercisePickerPreferences();
  render(
    <ExercisePickerProvider
      searchCatalog={searchCatalog}
      readPreferences={prefs}
      changePreferences={prefs}
    >
      <ExercisePicker
        existingIds={[]}
        mode={mode}
        initialGroup={initialGroup}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    </ExercisePickerProvider>,
  );
  return searchCatalog;
}
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const check = async (name: string) =>
  fireEvent.click(await screen.findByRole("checkbox", { name }));

it("opens separate equipment and muscle sheets and combines applied choices", async () => {
  const searchCatalog = setup();
  await waitFor(() => expect(searchCatalog).toHaveBeenCalled());
  await click("Todos os equipamentos");
  await click(/^Ver Pesos livres/);
  const image = screen.getByText("Halter").querySelector("img")!;
  expect(image).toHaveAttribute("alt", "");
  expect(new URL((image as HTMLImageElement).src).pathname).toBe(
    "/exercise-filters/equipment/halter.svg",
  );
  fireEvent.click(image);
  expect(screen.queryByRole("checkbox", { name: "Peito" })).toBeNull();
  await click("Aplicar");
  await click("Todos os músculos");
  await check("Peito");
  expect(screen.queryByRole("checkbox", { name: "Halter" })).toBeNull();
  await click("Aplicar");
  await waitFor(() =>
    expect(searchCatalog).toHaveBeenCalledWith(
      expect.objectContaining({ equipmentIds: ["halter"], groups: ["Peito"] }),
    ),
  );
});

it("opens the machines apart, chooses all of them, and shows one chip", async () => {
  const searchCatalog = setup();
  await waitFor(() => expect(searchCatalog).toHaveBeenCalled());
  await click("Todos os equipamentos");
  expect(screen.queryByRole("checkbox", { name: "Leg press" })).toBeNull();
  await click(/^Ver Máquinas/);
  expect(screen.getByRole("region", { name: "Pernas" })).toBeTruthy();
  await check("Todos de Máquinas");
  await click("Voltar às categorias");
  await waitFor(() =>
    expect(document.activeElement?.getAttribute("data-equipment-group")).toBe("machines"),
  );
  await click("Aplicar");
  expect(await screen.findByRole("button", { name: "Remover filtro Máquinas" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Remover filtro Leg press" })).toBeNull();
});

it("finds equipment as the person types, without accents, and drops it on cancel", async () => {
  const searchCatalog = setup();
  await waitFor(() => expect(searchCatalog).toHaveBeenCalled());
  await click("Todos os equipamentos");
  const search = await screen.findByRole("searchbox", { name: "Buscar equipamento" });
  fireEvent.change(search, { target: { value: "maquina sm" } });
  expect(screen.queryByRole("checkbox", { name: "Halter" })).toBeNull();
  await check("Máquina Smith");
  fireEvent.change(search, { target: { value: "xyz" } });
  expect(screen.getByText("Nada encontrado. Tente outra palavra.")).toBeTruthy();
  await click("Cancelar");
  expect(await screen.findByRole("button", { name: "Todos os equipamentos" })).toBeTruthy();
});

it("keeps muscle thumbnails decorative and the whole option usable when images fail", async () => {
  const searchCatalog = setup();
  await waitFor(() => expect(searchCatalog).toHaveBeenCalled());
  await click("Todos os músculos");
  const label = await screen.findByText("Peito");
  const image = label.closest("label")?.querySelector("img");
  expect(image).toHaveAttribute("alt", "");
  expect(image).toHaveAttribute("width", "48");
  expect(image).toHaveAttribute("height", "48");
  expect(new URL(image!.src).pathname).toBe("/exercise-filters/muscles/peito.png");
  fireEvent.error(image!);
  expect(image).not.toBeVisible();
  fireEvent.click(label);
  expect(screen.getByRole("checkbox", { name: "Peito" })).toHaveAttribute("aria-checked", "true");
  await click("Aplicar");
  await waitFor(() =>
    expect(searchCatalog).toHaveBeenCalledWith(expect.objectContaining({ groups: ["Peito"] })),
  );
});

it("finds a muscle group by the name of one of its muscles", async () => {
  const searchCatalog = setup();
  await waitFor(() => expect(searchCatalog).toHaveBeenCalled());
  await click("Todos os músculos");
  fireEvent.change(await screen.findByRole("searchbox", { name: "Buscar grupo muscular" }), {
    target: { value: "deltoide" },
  });
  expect(screen.getByRole("checkbox", { name: "Ombros" })).toBeTruthy();
  expect(screen.queryByRole("checkbox", { name: "Peito" })).toBeNull();
});

it("names the choice of another exercise for a copy", async () => {
  setup("duplicate");
  expect(await screen.findByRole("heading", { name: "Duplicar com outro exercício" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Duplicar" })).toHaveProperty("disabled", true);
});

it("opens on a muscle group that the person can take off", async () => {
  const searchCatalog = setup("replace", "Peito");
  await waitFor(() =>
    expect(searchCatalog).toHaveBeenCalledWith(expect.objectContaining({ groups: ["Peito"] })),
  );
  fireEvent.click(await screen.findByRole("button", { name: /Peito/ }));
  await waitFor(() =>
    expect(searchCatalog).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ groups: expect.anything() }),
    ),
  );
});
