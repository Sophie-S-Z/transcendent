// The phone alert. It sends one short text to a ntfy topic. Only the help text or the test text leaves the device.
const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567'

/** A new random topic name. It has 100 random bits, so nobody can guess it. */
export function newTopic(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  return `transcendent-${Array.from(bytes, (b) => BASE32[b & 31]).join('')}`
}

export const topicUrl = (topic: string) => `https://ntfy.sh/${topic}`

/** Sends the text to the phone. It never throws. It gives true when ntfy accepts the alert. */
export async function sendAlert(topic: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(topicUrl(topic), {
      method: 'POST',
      headers: { Title: 'Transcendent', Priority: 'urgent', Tags: 'rotating_light' },
      body: text,
    })
    return res.ok
  } catch {
    return false
  }
}
