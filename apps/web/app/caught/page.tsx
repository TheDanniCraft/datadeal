import Link from "next/link";
import { buttonVariants } from "@heroui/styles";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata({
  path: "/caught",
  title: "That could have been malware",
  description:
    "You followed the instructions of our harmless fake captcha. Nothing happened to your computer.",
  index: false,
});

/**
 * Where the fake captcha from the articles leads somebody who really follows
 * its instructions: it put a link to this page on their clipboard.
 */
export default function CaughtPage() {
  return (
    <div className="mx-auto grid max-w-2xl gap-8 py-16 md:py-24">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-16">
        <path
          d="M12 2.5 23 21.5H1Z"
          strokeLinejoin="round"
          strokeWidth={1.5}
          className="fill-warning stroke-warning"
        />
        <path
          d="M12 9v6m0 3v.01"
          strokeLinecap="round"
          strokeWidth={2}
          className="fill-none stroke-black"
        />
      </svg>
      <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance md:text-5xl">
        You could have been hacked just now
      </h1>
      <div className="grid gap-4 text-lg leading-relaxed">
        <p>
          <strong>Nothing happened to your computer.</strong> Our fake captcha
          put a link to this page on your clipboard, and you opened it.
        </p>
        <p>
          A criminal would have put a command there instead. You would have
          started it in exactly the same way, without seeing what it was, and it
          could now be collecting your passwords.
        </p>
        <p>
          So remember one thing: a real captcha never asks you to press key
          combinations, open a program or paste something. If a website does,
          close it.
        </p>
      </div>
      <Link
        className={buttonVariants({ className: "justify-self-start" })}
        href="/articles/fake-captchas-that-install-malware"
      >
        Read how the trick works
      </Link>
    </div>
  );
}
