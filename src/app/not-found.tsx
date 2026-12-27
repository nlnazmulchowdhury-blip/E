import Link from "next/link";

export const metadata = { title: "404 Not Found" };

export default function NotFound() {
  return (
    <section className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-4 text-center">
      <h1 className="text-8xl font-bold tracking-tight text-foreground sm:text-9xl">
        404
      </h1>
      <p className="text-base text-muted-foreground">Page not found</p>
      <Link
        href="/"
        className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Go home
      </Link>
    </section>
  );
}