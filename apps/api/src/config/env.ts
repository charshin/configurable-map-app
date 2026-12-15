import { z } from 'zod';

/** Environment the API needs. Validated at startup so a bad value fails fast. */
export const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /**
     * Secret the web app sends in X-Api-Key. When set, every route except
     * /health requires it. Leave it unset locally: the API is on localhost.
     */
    API_SHARED_SECRET: z.string().min(32, 'Use at least 32 characters').optional(),
    /** Set to "1" by Vercel at build and run time. */
    VERCEL: z.string().optional(),
  })
  .refine((env) => env.VERCEL !== '1' || env.API_SHARED_SECRET !== undefined, {
    message: 'API_SHARED_SECRET is required when deployed on Vercel: the API has a public URL there',
    path: ['API_SHARED_SECRET'],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
