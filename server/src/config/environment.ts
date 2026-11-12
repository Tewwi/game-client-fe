import { z } from 'zod';

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    INSTANCE_ID: z
      .string()
      .min(1)
      .default(() => `local-${process.pid}`),
    MONGODB_URI: z.string().min(1).optional(),
    MONGODB_DATABASE: z.string().min(1).default('test'),
    REDIS_URL: z.string().min(1).optional(),
    CREDENTIAL_ENCRYPTION_KEY: z.string().min(32).optional(),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    GIPHY_API_KEY: z.string().optional(),
    ADMIN_TOKEN_SECRET: z.string().min(1).optional(),
    OBSERVE_APP_KEY: z.string().optional(),
    OBSERVE_APP_SECRET: z.string().optional(),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV !== 'production') return;
    for (const key of [
      'MONGODB_URI',
      'REDIS_URL',
      'CREDENTIAL_ENCRYPTION_KEY',
    ] as const) {
      if (!value[key]) {
        context.addIssue({
          code: 'custom',
          message: `${key} is required in production`,
          path: [key],
        });
      }
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

let cachedEnvironment: Environment | undefined;

export function environment(): Environment {
  cachedEnvironment ??= environmentSchema.parse(process.env);
  return cachedEnvironment;
}

export function resetEnvironmentForTests(): void {
  cachedEnvironment = undefined;
}
