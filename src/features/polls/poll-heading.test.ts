import { pollHeading } from "./poll-model";

describe("pollHeading", () => {
  it("avec titre : titre, puis question en secondaire", () => {
    expect(pollHeading({ title: "Tournoi de Noël", question: "Qui vient ?" })).toEqual({ heading: "Tournoi de Noël", sub: "Qui vient ?" });
  });
  it("sans titre : la question seule, sans doublon", () => {
    expect(pollHeading({ title: null, question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
    expect(pollHeading({ question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
  });
  it("titre vide après nettoyage : comme sans titre", () => {
    expect(pollHeading({ title: "   ", question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
  });
  it("titre identique à la question : pas de doublon", () => {
    expect(pollHeading({ title: "Qui vient ?", question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
  });
  it("question inconnue : titre seul ; rien du tout : « Sondage »", () => {
    expect(pollHeading({ title: "Tournoi", question: undefined })).toEqual({ heading: "Tournoi", sub: null });
    expect(pollHeading({ title: null, question: undefined })).toEqual({ heading: "Sondage", sub: null });
  });
});
