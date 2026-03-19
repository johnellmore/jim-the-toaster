import { invoke } from "./agent.ts";
import { Conversation } from "./conversation.ts";

console.log("Jim the Toaster v0.1");
console.log('Type your request to Jim. Type "quit" to exit.\n');

const conversation = new Conversation();

while (true) {
  const input = prompt("You:");
  if (input === null || input.trim() === "" || /^(quit|exit)$/i.test(input.trim())) {
    console.log("Jim says nothing. The toaster sits in silence.");
    break;
  }

  try {
    const response = await invoke(input, conversation.getHistory());
    console.log(`\nJim: ${response.message}`);
    console.log(`[${response.decision}]\n`);

    conversation.addTurn(input, response.raw);

    if (response.decision === "TOAST") {
      console.log("The heating element engages. Your bread is toasting.\n");
      conversation.reset();
    }
  } catch (err) {
    console.error(`\nError: ${err instanceof Error ? err.message : err}\n`);
  }
}
