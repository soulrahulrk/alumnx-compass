export type Mood = "Happy" | "Neutral" | "Not happy";
export type Stage = {
  name: string;
  model?: string;
  limited?: boolean;
  recovery?: "timeout" | "format" | "provider";
  input: number;
  output: number;
  ms: number;
  cost?: number;
};
export type Profile = {
  skills: string[];
  education: string;
  experience: string;
  role: string;
};
export type Job = {
  experience?: string;
  mode?: string;
  reason?: string;
  title: string;
  company: string;
  url: string;
  location: string;
  match: string[];
  missing: string[];
  score: number | null;
  points?: {
    coverage: number;
    skills: number;
    title: number;
    experience: number;
  };
};
export type Issue =
  | "emi"
  | "refund"
  | "scholarship"
  | "stipend"
  | "unknown"
  | "offline"
  | "portal"
  | "partial"
  | "empty";
export type Metric = {
  id: string;
  chat: string;
  time: number;
  category: string;
  mood: Mood | null;
  feedback?: Mood;
  stages: Stage[];
  cost: number | null;
  ms: number;
  gap: boolean;
  issue?: Issue;
  count: number;
  mode: string;
};
export type Reply = Metric & {
  cloudSave?: "saved" | "unconfirmed" | "skipped";
  answer: string;
  searchSummary?: string;
  sources: { page: number; text: string }[];
  profile?: Profile;
  jobs?: Job[];
  query?: string;
  filters?: string[];
};
export type Turn = Reply & { question: string };
export type Thread = { id: string; turns: Turn[] };
