import { render, screen } from "@testing-library/react-native";
import { TeamChip } from "./parts";

describe("TeamChip", () => {
  it("affiche le nom de l'équipe", async () => {
    await render(<TeamChip label="U15F" />);
    expect(screen.getByText("U15F")).toBeTruthy();
  });
});
