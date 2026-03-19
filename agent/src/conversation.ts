import type { Message } from "./types.ts";

export class Conversation {
  private messages: Message[] = [];

  addTurn(userMessage: string, assistantMessage: string): void {
    this.messages.push({ role: "user", content: userMessage });
    this.messages.push({ role: "assistant", content: assistantMessage });
  }

  getHistory(): Message[] {
    return [...this.messages];
  }

  reset(): void {
    this.messages = [];
  }
}
