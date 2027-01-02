import type { Profile } from "./types";

export function validateEdits(
  input: Profile,
): { error: string } | { profile: Profile } {
  const role = input.role.trim();
  const skills = [
    ...new Map(
      input.skills.map((s) => [s.trim().toLowerCase(), s.trim()]),
    ).values(),
  ].filter(Boolean);
  if (!role || role.length > 65)
    return { error: "Enter a target role of up to 65 characters." };
  if (skills.length > 35 || skills.some((s) => s.length > 50))
    return { error: "Use up to 35 skills, each 50 characters or fewer." };
  const profile = {
    role,
    skills,
    education: input.education.trim(),
    experience: input.experience.trim(),
  };
  if (
    /@|https?:\/\/|api\.alumnx\.com\/mcp|(?:sk-|AIza|AQ\.)[\w-]{16,}|nvapi-|(?:\+?\d[\d ()-]{8,}\d)/i.test(
      [role, profile.education, profile.experience, ...skills].join("\n"),
    )
  )
    return {
      error: "Remove contact details, links and keys before refreshing.",
    };
  return { profile };
}
