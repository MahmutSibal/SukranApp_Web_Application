import { Link, NavLink } from 'react-router-dom';

import { isSafeLink } from './safeUrl.js';

function scrollToAnchor(event, hash) {
  const target = document.getElementById(hash.slice(1));
  if (target) {
    event.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * Site içi yol → React Router bağlantısı, #çapa → sayfa içi kaydırma,
 * dış adres → yeni sekme (noopener). Güvensiz bağlantı düz metin olarak çizilir.
 */
export default function SmartLink({ link, className, children, nav = false, onClick, ...rest }) {
  if (!isSafeLink(link)) {
    return (
      <span className={className} {...rest}>
        {children}
      </span>
    );
  }

  if (link.startsWith('#')) {
    return (
      <a
        href={link}
        className={typeof className === 'function' ? className({ isActive: false }) : className}
        onClick={(event) => {
          scrollToAnchor(event, link);
          onClick?.(event);
        }}
        {...rest}
      >
        {children}
      </a>
    );
  }

  if (link.startsWith('/')) {
    const Component = nav ? NavLink : Link;
    return (
      <Component to={link} className={className} onClick={onClick} end={nav ? link === '/' : undefined} {...rest}>
        {children}
      </Component>
    );
  }

  const external = /^https:/i.test(link);
  return (
    <a
      href={link}
      className={typeof className === 'function' ? className({ isActive: false }) : className}
      onClick={onClick}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      {...rest}
    >
      {children}
    </a>
  );
}
