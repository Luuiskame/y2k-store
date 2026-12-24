/**
 * What the data API answered a moment ago. An agent asks for the same thing
 * several times while it works, and each of those would be a dozen queries on
 * a database that charges for being awake. Kept by this process and gone with
 * it.
 */

export const REUSED_FOR_MS = 5 * 60_000

/** Room for a few of the largest answers: this is memory the server pays for. */
const MAX_LENGTH = 20 * 1024 * 1024

export type Answer = { body: string; headers: Record<string, string> }

export const createAnswers = (maxLength = MAX_LENGTH) => {
  const answers = new Map<string, { answer: Promise<Answer>; at: number; length: number }>()

  return {
    /** The answer kept under `key`, or a new one; two at once share it. */
    get(key: string, make: () => Promise<Answer>, now = Date.now()): Promise<Answer> {
      for (const [old, { at }] of answers) {
        if (now - at > REUSED_FOR_MS) {
          answers.delete(old)
        }
      }
      const kept = answers.get(key)
      if (kept) {
        return kept.answer
      }

      const entry = { answer: make(), at: now, length: 0 }
      answers.set(key, entry)
      entry.answer.then(
        ({ body }) => {
          entry.length = body.length
          // Oldest first, which is the order a Map keeps.
          let total = [...answers.values()].reduce((sum, { length }) => sum + length, 0)
          for (const [old, { length }] of answers) {
            if (total <= maxLength) {
              break
            }
            answers.delete(old)
            total -= length
          }
        },
        // One that failed is asked for again.
        () => answers.delete(key)
      )
      return entry.answer
    },
  }
}

let shared: ReturnType<typeof createAnswers> | null = null

export const sharedAnswers = () => (shared ??= createAnswers())
