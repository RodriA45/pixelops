import { NextResponse } from 'next/server';
import type { ProviderEnvStatus } from '@/lib/types';

export async function GET(): Promise<Response> {
  const status: ProviderEnvStatus = {
    google: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()),
    openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
  };
  return NextResponse.json(status, { status: 200 });
}
