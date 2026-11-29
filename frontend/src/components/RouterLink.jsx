'use client';
import NextLink from 'next/link';
export default function Link({to, href, children, ...props}) {
  return <NextLink href={href ?? to ?? '/'} {...props}>{children}</NextLink>;
}
