"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/** Every link on the site. Next normally fetches each page behind a link on screen: 91 of the 139 requests on the home
 * page, and on phones the whole of My applications and Today. Here the page only loads early once the mouse is on the
 * link or a finger touches it, so visitors and search engines don't fetch pages nobody opens. */
export default function Link({ prefetch, onMouseEnter, onTouchStart, ...rest }: ComponentProps<typeof NextLink>) {
  const [near, setNear] = useState(false);
  return (
    <NextLink
      {...rest}
      prefetch={prefetch ?? (near ? null : false)}
      onMouseEnter={(e) => {
        setNear(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setNear(true);
        onTouchStart?.(e);
      }}
    />
  );
}
