import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FormField } from "@/components/shared/form-field/form-field";
import { cleanup, render, screen, within } from "../../../../tests/support/render-localized";
import { FormErrorSummary } from "./form-error-summary";

type Values = { title: string; note: string };
const send = vi.fn();
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function TwoFields({ refuse = false }: { refuse?: boolean }) {
  const methods = useForm<Values>({
    mode: "onTouched",
    defaultValues: { title: "", note: "" },
  });
  const { register, setError } = methods;
  return (
    <FormProvider {...methods}>
      <form
        noValidate
        onSubmit={methods.handleSubmit((values) => {
          send(values);
          if (!refuse) return;
          // The browser takes the focus from a button that is disabled during the save.
          (document.activeElement as HTMLElement).blur();
          setError("root.server", { message: "Os dados mudaram." });
        })}
      >
        <FormErrorSummary<Values>
          fields={[
            { name: "title", label: "Título" },
            { name: "note", label: "Nota" },
          ]}
        />
        <FormField<Values> name="title" label="Título" help="Aparece na lista.">
          {(control) => (
            <input {...control} {...register("title", { required: "Falta o título." })} />
          )}
        </FormField>
        <FormField<Values> name="note" label="Nota">
          {(control) => <input {...control} {...register("note", { required: "Falta a nota." })} />}
        </FormField>
        <button>Salvar</button>
      </form>
    </FormProvider>
  );
}
const title = () => screen.getByRole("textbox", { name: "Título" });
const note = () => screen.getByRole("textbox", { name: "Nota" });
const summary = () => screen.queryByRole("group", { name: /antes de salvar/ });

describe("shared field and error summary", () => {
  it("connects the label, the help, and the error to the control", async () => {
    const user = userEvent.setup();
    render(<TwoFields />);
    expect(title()).toHaveAccessibleDescription("Aparece na lista.");
    expect(title()).not.toHaveAttribute("aria-invalid");
    await user.click(title());
    await user.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent("Falta o título.");
    expect(title()).toBeInvalid();
    expect(title()).toHaveAccessibleDescription("Aparece na lista. Falta o título.");
    expect(note()).toBeValid();
    expect(summary()).not.toBeInTheDocument();
    await user.type(title(), "a");
    expect(title()).toBeValid();
    expect(title()).toHaveAccessibleDescription("Aparece na lista.");
  });

  it("lists each wrong field after a failed save, and goes to it by keyboard", async () => {
    const user = userEvent.setup();
    render(<TwoFields />);
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    expect(title()).toHaveFocus();
    expect(send).not.toHaveBeenCalled();
    expect(summary()).toHaveAccessibleName("2 campos precisam de ajuste antes de salvar.");
    const links = within(summary()!).getAllByRole("button");
    expect(links.map((link) => link.textContent)).toEqual([
      "Título: Falta o título.",
      "Nota: Falta a nota.",
    ]);
    links[1].focus();
    await user.keyboard("{Enter}");
    expect(note()).toHaveFocus();
    await user.type(note(), "a");
    expect(summary()).toHaveAccessibleName("1 campo precisa de ajuste antes de salvar.");
    await user.type(title(), "a");
    expect(summary()).not.toBeInTheDocument();
  });

  it("shows the message of the form without counting it as a field", async () => {
    const user = userEvent.setup();
    render(<TwoFields refuse />);
    await user.type(title(), "a");
    await user.type(note(), "b");
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    const message = await screen.findByRole("alert");
    expect(message).toHaveTextContent("Os dados mudaram.");
    expect(message.parentElement).toHaveFocus();
    expect(summary()).not.toBeInTheDocument();
    expect(title()).toHaveValue("a");
  });
});
