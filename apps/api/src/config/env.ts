import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('3000').transform(Number),
  SUPABASE_URL: z.string().url({
    message: 'SUPABASE_URL must be a valid URL'
  }),
  SUPABASE_SERVICE_KEY: z.string().min(1, {
    message: 'SUPABASE_SERVICE_KEY is required'
  }),
  ALLOWED_ORIGINS: z.string().default('*').transform((val) => {
    if (val === '*') return ['*'];
    return val.split(',').map(origin => origin.trim());
  }),
  PAYMENT_WEBHOOK_SECRET: z.string().min(1, {
    message: 'PAYMENT_WEBHOOK_SECRET is required'
  }),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development')
});

// Validate environment variables
const parseResult = envSchema.safeParse(process.env);

if (!parseResult.success) {
  console.error('❌ Environment variable validation failed:');
  parseResult.error.issues.forEach((err) => {
    console.error(`  - ${err.path.join('.')}: ${err.message}`);
  });
  process.exit(1);
}

export const config = parseResult.data;

export type Config = z.infer<typeof envSchema>;
