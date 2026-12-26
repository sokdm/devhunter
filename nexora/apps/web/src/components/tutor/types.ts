import type { AileBlock, ClientBlock, ClientLesson, PublicQuiz, QuizGrade } from "@nexora/shared";

export type Block<T extends AileBlock["type"]> = Extract<AileBlock, { type: T }>;
export type ClientBlockOf<T extends ClientBlock["type"]> = Extract<ClientBlock, { type: T }>;

export interface BlockInteraction {
  /** Marks a block as explored for lesson progress. */
  onComplete?: (index: number) => void;
  index?: number;
}

export type { ClientBlock, ClientLesson, PublicQuiz, QuizGrade };
