// Practice-only content. Do not reuse this client-visible answer key for a prize round.
export type PracticeQuestion = {
  id: string;
  universe: "Star Trek" | "Star Wars";
  prompt: string;
  options: readonly string[];
  answer: number;
  explanation: string;
};

export const practiceQuestions: readonly PracticeQuestion[] = [
  { id: "enterprise", universe: "Star Trek", prompt: "What is the registry of Captain Kirk's original USS Enterprise?", options: ["NCC-1701", "NCC-74656", "NX-01", "NCC-1701-D"], answer: 0, explanation: "NCC-1701 is the registry of Kirk's original Constitution-class Enterprise." },
  { id: "tatooine", universe: "Star Wars", prompt: "On which planet did Luke Skywalker grow up?", options: ["Naboo", "Tatooine", "Hoth", "Alderaan"], answer: 1, explanation: "Luke was raised by Owen and Beru Lars on the desert planet Tatooine." },
  { id: "vulcan", universe: "Star Trek", prompt: "In the 2009 Star Trek film's alternate timeline, which planet is destroyed?", options: ["Earth", "Romulus", "Andoria", "Vulcan"], answer: 3, explanation: "Nero destroys Vulcan in the alternate timeline established in the 2009 film." },
  { id: "falcon", universe: "Star Wars", prompt: "Which ship is famous for making the Kessel Run in less than twelve parsecs?", options: ["Slave I", "Tantive IV", "Millennium Falcon", "Ghost"], answer: 2, explanation: "Han Solo boasts about the Millennium Falcon's Kessel Run in A New Hope." },
  { id: "class", universe: "Star Trek", prompt: "What class of starship is the original USS Enterprise NCC-1701?", options: ["Galaxy", "Constitution", "Intrepid", "Excelsior"], answer: 1, explanation: "The original Enterprise is a Constitution-class starship." },
];

export function scorePractice(answers: readonly number[]) {
  return practiceQuestions.reduce((score, question, index) => score + Number(answers[index] === question.answer), 0);
}
