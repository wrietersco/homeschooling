import { callable } from "@/lib/callable";

const _askCurriculum = callable("askCurriculum");

// history: Gemini-format array [{role:"user"|"model", parts:[{text:string}]}]
// Accumulated by the caller across turns for multi-turn context.
export async function askCurriculum(message, history = []) {
  const res = await _askCurriculum({ message, history });
  return res.data;
}
