export type Mood = "Happy" | "Neutral" | "Not happy";
export type Stage = {
  name: string;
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
};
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
  count: number;
  mode: string;
};
export type Reply = Metric & {
  answer: string;
  saved?: boolean;
  sources: { page: number; text: string }[];
  profile?: Profile;
  jobs?: Job[];
  query?: string;
  filters?: string[];
};
export type Turn = Reply & { question: string };
export type Thread = { id: string; turns: Turn[] };
