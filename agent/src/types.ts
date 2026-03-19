export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AgentResponse {
  message: string;
  decision: "TOAST" | "REJECT" | "ERROR";
  raw: string;
}

export interface AgentConfig {
  baseUrl: string;
  model: string;
  promptPath: string;
  temperature: number;
  timeout: number;
}
