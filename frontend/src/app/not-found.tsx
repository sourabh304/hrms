import { LogoMark } from '@/components/brand';
import { LinkButton } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-5 overflow-hidden px-6 text-center">
      <LogoMark className="relative w-28" />
      <div className="relative">
        <h1 className="text-7xl font-semibold tracking-tight text-primary">404</h1>
      </div>
      <div className="relative">
        <p className="text-lg font-semibold tracking-tight">This page drifted out of the org chart</p>
        <p className="mt-1 text-sm text-muted-foreground">We couldn&apos;t find the page you were looking for.</p>
      </div>
      <LinkButton href="/dashboard" className="relative">Back to dashboard</LinkButton>
    </div>
  );
}
