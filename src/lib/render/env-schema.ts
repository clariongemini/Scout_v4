import { z } from 'zod'

export const RenderEnvironmentSchema = z.strictObject({
  RENDER_INTERNAL_ORIGIN: z
    .string()
    .url()
    .refine((value) => {
      const url = new URL(value)
      const isHttps = url.protocol === 'https:'
      const isLocalDev =
        process.env.NODE_ENV !== 'production' &&
        url.origin === 'http://127.0.0.1:3000'
      return isHttps || isLocalDev
    }, 'RENDER_INTERNAL_ORIGIN must be HTTPS (or http://127.0.0.1:3000 in development)'),
})

export type RenderEnvironment = z.infer<typeof RenderEnvironmentSchema>

export function validateRenderOrigin(origin: string): string {
  const result = RenderEnvironmentSchema.safeParse({ RENDER_INTERNAL_ORIGIN: origin })
  if (!result.success) {
    throw new Error(
      `Invalid RENDER_INTERNAL_ORIGIN: ${result.error.issues.map(i => i.message).join('; ')}`,
    )
  }
  return result.data.RENDER_INTERNAL_ORIGIN
}
