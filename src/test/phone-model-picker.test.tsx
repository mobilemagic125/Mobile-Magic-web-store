import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import PhoneModelPicker from "@/components/PhoneModelPicker";
import { buildPhoneModelIndex } from "@/lib/phone-models";

const VALUES = [
  "iPhone 13",
  "iPhone 15",
  "iPhone 15 Pro",
  "Samsung A54 5G",
  "Samsung A12",
  "Oppo Reno 15 5G",
  "Honor X7",
  "Apple Watch مقاس 49 مم",
];

describe("buildPhoneModelIndex", () => {
  it("groups the stored compatibility values by handset brand", () => {
    const index = buildPhoneModelIndex(VALUES);
    const apple = index.models.filter((model) => model.brand === "apple").map((model) => model.label);
    expect(apple).toEqual(["13", "15", "15 Pro"]);
    expect(index.models.find((model) => model.value === "Samsung A54 5G")?.label).toBe("A54 5G");
    expect(index.brands[0].key).toBe("apple");
    expect(index.brands.map((brand) => brand.key)).toContain("samsung");
  });

  it("ignores blank values and repeats", () => {
    const index = buildPhoneModelIndex(["", "  ", "iPhone 15", "iPhone 15"]);
    expect(index.models).toHaveLength(1);
  });
});

describe("PhoneModelPicker", () => {
  const index = buildPhoneModelIndex(VALUES);

  it("lists the first brand's models and switches brand on click", async () => {
    render(<PhoneModelPicker index={index} selected={null} onChange={() => {}} />);

    expect(screen.getByRole("button", { name: "15 Pro" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "سامسونج" }));

    expect(screen.getByRole("button", { name: "A54 5G" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "15 Pro" })).not.toBeInTheDocument();
  });

  it("hands back the exact stored value when a model is picked", async () => {
    const onChange = vi.fn();
    render(<PhoneModelPicker index={index} selected={null} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "15 Pro" }));

    expect(onChange).toHaveBeenCalledWith("iPhone 15 Pro");
  });

  it("clears the choice when the selected model is clicked again", async () => {
    const onChange = vi.fn();
    render(<PhoneModelPicker index={index} selected="iPhone 15 Pro" onChange={onChange} />);

    expect(screen.getByText(/بتدور على: iPhone 15 Pro/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "15 Pro" }));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});
