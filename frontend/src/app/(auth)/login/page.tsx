import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Logo } from '@/components/brand';
import { LoginForm } from '@/features/auth/components/login-form';
import { LoginShowcase } from '@/features/auth/components/login-showcase';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <LoginShowcase />
      <div className="relative flex flex-col items-center justify-center px-6 py-12">
        <div className="mb-10 lg:hidden">
          <Logo />
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
