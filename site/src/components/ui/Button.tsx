import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type Common = { variant?: 'primary' | 'ghost'; children?: ReactNode };
type Props =
  | (Common & { href: string } & AnchorHTMLAttributes<HTMLAnchorElement>)
  | (Common & { href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>);

/** A link when it has `href`, otherwise a button. One primary button per screen. */
export default function Button({ variant = 'primary', className = '', ...rest }: Props) {
  const cls = `btn btn-${variant} ${className}`.trim();
  return rest.href !== undefined ? <a {...rest} className={cls} /> : <button type="button" {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)} className={cls} />;
}
